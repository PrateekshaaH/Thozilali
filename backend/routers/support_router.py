import os
import re
import time
import uuid
import logging
from typing import Dict, List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session
from sqlalchemy import func

from database import get_db
from models import User, SupportTicket
from schemas import (
    SupportChatRequest,
    SupportChatResponse,
    TicketCreate,
    TicketResponse,
    AdminTicketItem,
    AdminTicketListResponse,
    AdminTicketUpdate,
)
from auth import get_current_user, require_admin
from support_faq import SUPPORT_FAQS

logger = logging.getLogger(__name__)

router = APIRouter(tags=["Support"])

# In-memory rate limiting: user_id -> list of timestamps
user_chat_timestamps: Dict[str, List[float]] = {}
MAX_CHAT_PER_HOUR = 20
WINDOW_SECONDS = 3600

# Format FAQ text for the Anthropic system prompt
FAQ_SYSTEM_PROMPT_TEXT = "\n\n".join(
    f"Q: {item['question']}\nA: {item['answer']}" for item in SUPPORT_FAQS
)

SYSTEM_PROMPT = f"""You are the Thozhilali help assistant.
Answer ONLY using the FAQ provided below.
Keep replies under 80 words.
Be friendly.
Never ask for or share phone numbers, passwords or OTPs.
If the question is outside the FAQ or the user is upset or reports a safety issue, tell them to tap "Talk to a human".

FAQ Knowledge Base:
{FAQ_SYSTEM_PROMPT_TEXT}"""

# Keywords indicative of safety emergencies, distress, or requesting human assistance
SAFETY_AND_UPSET_KEYWORDS = {
    "safety", "danger", "dangerous", "scam", "fraud", "police", "harass", "harassment",
    "threat", "threaten", "emergency", "stole", "steal", "theft", "cheat", "cheated",
    "abusive", "abuse", "assault", "urgent", "angry", "terrible", "horrible",
    "awful", "sue", "court", "lawyer", "human", "agent", "representative", "complaint"
}

# Stop words to filter during keyword extraction
STOP_WORDS = {
    "is", "the", "how", "do", "i", "a", "an", "to", "in", "for", "can", "what",
    "of", "and", "my", "on", "with", "are", "you", "it", "at", "me", "this", "that"
}


def check_chat_rate_limit(user_id: str):
    """Enforces a rate limit of max 20 chat messages per user per hour."""
    now = time.time()
    timestamps = user_chat_timestamps.get(user_id, [])
    valid_timestamps = [t for t in timestamps if now - t < WINDOW_SECONDS]

    if len(valid_timestamps) >= MAX_CHAT_PER_HOUR:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="You have reached the chat limit of 20 messages per hour. Please try again later or submit a support ticket.",
        )

    valid_timestamps.append(now)
    user_chat_timestamps[user_id] = valid_timestamps


def fallback_faq_search(user_text: str) -> SupportChatResponse:
    """Fallback keyword matching against FAQs if Anthropic API is unavailable or fails."""
    lower_text = user_text.lower()
    words = set(re.findall(r"\b\w+\b", lower_text))

    # Check for safety, distress, or human escalation triggers
    if any(k in words or k in lower_text for k in SAFETY_AND_UPSET_KEYWORDS):
        return SupportChatResponse(
            reply="Your safety and experience are very important to us. Please tap 'Talk to a human' to submit a support ticket so our team can resolve this for you immediately.",
            suggest_human=True,
        )

    clean_words = words - STOP_WORDS
    if not clean_words:
        return SupportChatResponse(
            reply="Hello! How can I help you with Thozhilali today? You can ask about bookings, cancellations, payments, or tap 'Talk to a human' for help.",
            suggest_human=False,
        )

    best_faq = None
    best_score = 0

    for faq in SUPPORT_FAQS:
        q_words = set(re.findall(r"\b\w+\b", faq["question"].lower())) - STOP_WORDS
        a_words = set(re.findall(r"\b\w+\b", faq["answer"].lower())) - STOP_WORDS

        # Weighted score: matching question words = 2, matching answer words = 1
        score = (len(clean_words & q_words) * 2) + len(clean_words & a_words)
        if score > best_score:
            best_score = score
            best_faq = faq

    # If reasonable match found (at least 2 points)
    if best_faq and best_score >= 2:
        return SupportChatResponse(
            reply=best_faq["answer"],
            suggest_human=False,
        )

    return SupportChatResponse(
        reply="I'm sorry, I couldn't find an exact answer to your question in our FAQs. Please tap 'Talk to a human' to connect with our support team.",
        suggest_human=True,
    )


def handle_chat_with_anthropic(messages: List[Dict[str, str]]) -> SupportChatResponse:
    """Calls Anthropic Messages API or falls back to keyword matching without logging message content."""
    import anthropic

    api_key = os.getenv("ANTHROPIC_API_KEY")
    if not api_key:
        latest_user_text = next(
            (m["content"] for m in reversed(messages) if m["role"] == "user"), ""
        )
        return fallback_faq_search(latest_user_text)

    try:
        client = anthropic.Anthropic(api_key=api_key)

        # Anthropic Messages API expects alternating roles starting with 'user'
        api_messages = []
        for m in messages:
            if m["role"] in ("user", "assistant"):
                api_messages.append({"role": m["role"], "content": m["content"]})

        while api_messages and api_messages[0]["role"] != "user":
            api_messages.pop(0)

        if not api_messages:
            return SupportChatResponse(
                reply="How can I assist you with Thozhilali today?",
                suggest_human=False,
            )

        response = client.messages.create(
            model="claude-haiku-5-5",
            max_tokens=400,
            system=SYSTEM_PROMPT,
            messages=api_messages,
        )

        reply_content = ""
        for block in response.content:
            if hasattr(block, "text"):
                reply_content += block.text

        reply_lower = reply_content.lower()
        suggest_human = "talk to a human" in reply_lower

        return SupportChatResponse(
            reply=reply_content.strip(),
            suggest_human=suggest_human,
        )

    except Exception as e:
        # Never log message contents or env variables
        logger.warning(
            "Anthropic chat API call encountered an error (%s); falling back to FAQ search.",
            type(e).__name__,
        )
        latest_user_text = next(
            (m["content"] for m in reversed(messages) if m["role"] == "user"), ""
        )
        return fallback_faq_search(latest_user_text)


# -------------------------------------------------------------
# Endpoints
# -------------------------------------------------------------

@router.post("/support/chat", response_model=SupportChatResponse)
def support_chat(
    payload: SupportChatRequest,
    current_user: dict = Depends(get_current_user),
):
    """
    Customer support AI chat assistant endpoint.
    Maintains rate limiting of 20 messages/hour per user.
    Uses Anthropic Messages API if ANTHROPIC_API_KEY is configured,
    or falls back seamlessly to FAQ keyword search.
    """
    user_id = str(current_user["user_id"])
    check_chat_rate_limit(user_id)

    # Keep last 10 messages
    recent_messages = [
        {"role": m.role, "content": m.content} for m in payload.messages[-10:]
    ]
    return handle_chat_with_anthropic(recent_messages)


@router.post("/support/tickets", response_model=TicketResponse, status_code=status.HTTP_201_CREATED)
def create_support_ticket(
    payload: TicketCreate,
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user),
):
    """Creates a new support ticket submitted by the authenticated user."""
    user_uuid = uuid.UUID(current_user["user_id"])
    ticket = SupportTicket(
        user_id=user_uuid,
        subject=payload.subject.strip(),
        message=payload.message.strip(),
        status="open",
    )
    db.add(ticket)
    db.commit()
    db.refresh(ticket)
    return ticket


@router.get("/support/tickets/mine", response_model=List[TicketResponse])
def get_my_support_tickets(
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user),
):
    """Retrieves all support tickets filed by the authenticated user, newest first."""
    user_uuid = uuid.UUID(current_user["user_id"])
    tickets = (
        db.query(SupportTicket)
        .filter(SupportTicket.user_id == user_uuid)
        .order_by(SupportTicket.created_at.desc())
        .all()
    )
    return tickets


@router.get("/admin/support/tickets", response_model=AdminTicketListResponse)
def get_admin_support_tickets(
    page: int = Query(1, ge=1, description="Page number (starting from 1)"),
    page_size: int = Query(20, ge=1, le=100, description="Records per page (max 100)"),
    status: Optional[str] = Query(None, description="Filter by status: 'open' or 'resolved'"),
    db: Session = Depends(get_db),
    admin_user: dict = Depends(require_admin),
):
    """
    Admin endpoint to list all support tickets (paginated, with user details).
    Phone numbers are strictly excluded from the response for privacy.
    """
    query = (
        db.query(
            SupportTicket.id,
            SupportTicket.user_id,
            User.full_name.label("user_name"),
            User.user_type,
            SupportTicket.subject,
            SupportTicket.message,
            SupportTicket.status,
            SupportTicket.admin_reply,
            SupportTicket.created_at,
            SupportTicket.updated_at,
        )
        .join(User, SupportTicket.user_id == User.user_id)
    )

    if status:
        query = query.filter(SupportTicket.status == status.strip().lower())

    total = query.count()
    skip = (page - 1) * page_size
    results = (
        query.order_by(SupportTicket.created_at.desc())
        .offset(skip)
        .limit(page_size)
        .all()
    )

    ticket_items = [
        AdminTicketItem(
            id=r.id,
            user_id=r.user_id,
            user_name=r.user_name,
            user_type=r.user_type,
            subject=r.subject,
            message=r.message,
            status=r.status,
            admin_reply=r.admin_reply,
            created_at=r.created_at,
            updated_at=r.updated_at,
        )
        for r in results
    ]

    return AdminTicketListResponse(
        total=total,
        page=page,
        page_size=page_size,
        tickets=ticket_items,
    )


@router.patch("/admin/support/tickets/{ticket_id}", response_model=TicketResponse)
def update_admin_support_ticket(
    ticket_id: uuid.UUID,
    payload: AdminTicketUpdate,
    db: Session = Depends(get_db),
    admin_user: dict = Depends(require_admin),
):
    """Admin endpoint to reply to a support ticket and/or update its status ('open' or 'resolved')."""
    ticket = db.query(SupportTicket).filter(SupportTicket.id == ticket_id).first()
    if not ticket:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Support ticket not found",
        )

    if payload.status is not None:
        norm_status = payload.status.strip().lower()
        if norm_status not in ("open", "resolved"):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Status must be 'open' or 'resolved'",
            )
        ticket.status = norm_status

    if payload.admin_reply is not None:
        ticket.admin_reply = payload.admin_reply.strip()

    ticket.updated_at = func.now()
    db.commit()
    db.refresh(ticket)
    return ticket
