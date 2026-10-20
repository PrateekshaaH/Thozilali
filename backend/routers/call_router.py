import os
import logging
from uuid import UUID, uuid4
from datetime import datetime, timezone
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Request, Response, status, Query
from sqlalchemy.orm import Session
from sqlalchemy import func

from database import get_db
from models import User, Booking, CallLog
from schemas import (
    CallStartRequest,
    CallStartResponse,
    CallConfigResponse,
    CallLogListResponse,
    CallLogItem,
    TwilioVerifiedNumberItem,
    TwilioVerifiedNumberListResponse,
    TwilioVerifyRequest,
    TwilioVerifyResponse,
    TwilioStatusResponse,
)
from auth import get_current_user
from services.call_service import (
    normalize_phone_e164,
    mask_phone,
    mask_phone_display,
    validate_twilio_signature,
    check_call_rate_limit,
    record_call_start,
    initiate_twilio_call,
    check_verification_rate_limit,
    record_verification_start,
    list_twilio_verified_caller_ids,
    check_twilio_number_verified,
    request_twilio_caller_id_validation,
    CallBridgeError,
)

logger = logging.getLogger("thozilali.calls")

router = APIRouter(tags=["Calls"])


@router.get("/calls/config", response_model=CallConfigResponse)
def get_call_config(current_user: dict = Depends(get_current_user)):
    """
    Returns feature flag configuration for in-app calls.
    Allows clients to dynamically show/hide the Call button.
    """
    calls_enabled = os.getenv("CALLS_ENABLED", "false").strip().lower() == "true"
    return CallConfigResponse(enabled=calls_enabled)


@router.post("/calls/start", response_model=CallStartResponse)
def start_call(
    payload: CallStartRequest,
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user),
):
    """
    Initiate a masked call bridge for an active booking.
    Calls the requester's phone first; when answered, Twilio bridges to the other party.
    Neither real phone number is ever exposed to the client.
    """
    # 1. Feature flag check
    calls_enabled = os.getenv("CALLS_ENABLED", "false").strip().lower() == "true"
    if not calls_enabled:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Calling is not available right now.",
        )

    # 2. Twilio configuration check
    account_sid = os.getenv("TWILIO_ACCOUNT_SID", "").strip()
    auth_token = os.getenv("TWILIO_AUTH_TOKEN", "").strip()
    twilio_phone = os.getenv("TWILIO_PHONE_NUMBER", "").strip()
    public_url = os.getenv("PUBLIC_BACKEND_URL", "https://thozilali.onrender.com").strip().rstrip("/")

    if not account_sid or not auth_token or not twilio_phone:
        logger.error("Twilio call requested but credentials (ACCOUNT_SID, AUTH_TOKEN, or PHONE_NUMBER) are missing.")
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Calling is currently unavailable.",
        )

    # 3. Booking lookup
    booking = db.query(Booking).filter(Booking.booking_id == payload.booking_id).first()
    if not booking:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Booking not found.",
        )

    # 4. Status check: must be active (accepted or in_progress)
    active_statuses = ["accepted", "in_progress"]
    if booking.status not in active_statuses:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Calls are only available for active bookings (accepted or in progress). Current status: {booking.status}.",
        )

    # 5. Caller authorization check
    user_id = UUID(str(current_user["user_id"]))
    if user_id != booking.client_id and user_id != booking.provider_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You are not authorized to start a call for this booking.",
        )

    # 6. Rate limit check: max 5 calls per hour
    if not check_call_rate_limit(str(user_id)):
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Too many call attempts. Please try again later.",
        )

    # 7. Identify caller vs callee
    if user_id == booking.client_id:
        caller_id = booking.client_id
        receiver_id = booking.provider_id
    else:
        caller_id = booking.provider_id
        receiver_id = booking.client_id

    caller_user = db.query(User).filter(User.user_id == caller_id).first()
    receiver_user = db.query(User).filter(User.user_id == receiver_id).first()

    if not caller_user or not caller_user.phone_number:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Your phone number is not available to initiate the call.",
        )
    if not receiver_user or not receiver_user.phone_number:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="The other party does not have a phone number on file.",
        )

    caller_e164 = normalize_phone_e164(caller_user.phone_number)
    twilio_phone_e164 = normalize_phone_e164(twilio_phone)

    # 8. Create CallLog entry in database
    call_id = UUID(str(call_log_id if 'call_log_id' in locals() else uuid4()))
    call_log = CallLog(
        id=call_id,
        booking_id=booking.booking_id,
        caller_user_id=caller_id,
        receiver_user_id=receiver_id,
        status="initiated",
    )
    db.add(call_log)
    db.commit()
    db.refresh(call_log)

    # 9. Trigger Twilio REST API to place initial leg to caller
    try:
        twilio_res = initiate_twilio_call(
            caller_phone=caller_e164,
            call_id=str(call_log.id),
            account_sid=account_sid,
            auth_token=auth_token,
            twilio_phone=twilio_phone_e164,
            public_backend_url=public_url,
        )
        call_log.twilio_call_sid = twilio_res.get("sid")
        db.commit()
        record_call_start(str(user_id))

        return CallStartResponse(
            call_id=call_log.id,
            status="calling",
            message="Calling your phone now. Pick up to be connected.",
        )
    except CallBridgeError as e:
        call_log.status = "failed"
        call_log.ended_at = datetime.now(timezone.utc)
        db.commit()
        if getattr(e, "twilio_code", None) in (21608, 21214, 21219) or "unverified" in str(e).lower() or "not verified" in str(e).lower():
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="This number isn't verified for calling yet. Please contact support.",
            )
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Failed to initiate call. Please try again shortly.",
        )


@router.post("/calls/twiml/{call_id}")
async def twilio_twiml_endpoint(
    call_id: UUID,
    request: Request,
    db: Session = Depends(get_db),
):
    """
    Twilio voice webhook: returns TwiML instructions when the caller answers.
    Instructs Twilio to bridge the call to the callee, displaying only the Twilio number.
    Validates Twilio request signature (X-Twilio-Signature).
    """
    from urllib.parse import parse_qs

    auth_token = os.getenv("TWILIO_AUTH_TOKEN", "").strip()
    public_url = os.getenv("PUBLIC_BACKEND_URL", "https://thozilali.onrender.com").strip().rstrip("/")
    expected_url = f"{public_url}/calls/twiml/{call_id}"

    signature = request.headers.get("X-Twilio-Signature")
    body_bytes = await request.body()
    params = {}
    if body_bytes:
        try:
            parsed = parse_qs(body_bytes.decode("utf-8"))
            params = {k: v[0] for k, v in parsed.items()}
        except Exception:
            params = {}

    # Signature verification
    if not validate_twilio_signature(expected_url, params, signature, auth_token):
        logger.warning("Twilio signature validation failed for TwiML endpoint: %s", expected_url)
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Invalid Twilio signature.",
        )

    call_log = db.query(CallLog).filter(CallLog.id == call_id).first()
    if not call_log:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Call record not found.",
        )

    receiver_user = db.query(User).filter(User.user_id == call_log.receiver_user_id).first()
    if not receiver_user or not receiver_user.phone_number:
        twiml_error = (
            '<?xml version="1.0" encoding="UTF-8"?>\n'
            "<Response>\n"
            "    <Say>The other party is unavailable. Please try again later.</Say>\n"
            "</Response>"
        )
        return Response(content=twiml_error, media_type="application/xml")

    receiver_e164 = normalize_phone_e164(receiver_user.phone_number)
    twilio_phone = normalize_phone_e164(os.getenv("TWILIO_PHONE_NUMBER", ""))

    twiml = (
        '<?xml version="1.0" encoding="UTF-8"?>\n'
        "<Response>\n"
        "    <Say>Connecting you to your Thozhilali party. Please hold.</Say>\n"
        f'    <Dial callerId="{twilio_phone}" timeout="25">\n'
        f"        <Number>{receiver_e164}</Number>\n"
        "    </Dial>\n"
        "</Response>"
    )

    return Response(content=twiml, media_type="application/xml")


@router.post("/calls/status")
async def twilio_status_callback(
    request: Request,
    db: Session = Depends(get_db),
):
    """
    Twilio status callback: updates call_logs with final duration, status, and ended timestamp.
    Validates Twilio request signature (X-Twilio-Signature).
    """
    from urllib.parse import parse_qs

    auth_token = os.getenv("TWILIO_AUTH_TOKEN", "").strip()
    public_url = os.getenv("PUBLIC_BACKEND_URL", "https://thozilali.onrender.com").strip().rstrip("/")
    expected_url = f"{public_url}/calls/status"

    signature = request.headers.get("X-Twilio-Signature")
    body_bytes = await request.body()
    params = {}
    if body_bytes:
        try:
            parsed = parse_qs(body_bytes.decode("utf-8"))
            params = {k: v[0] for k, v in parsed.items()}
        except Exception:
            params = {}

    if not validate_twilio_signature(expected_url, params, signature, auth_token):
        logger.warning("Twilio signature validation failed for status callback: %s", expected_url)
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Invalid Twilio signature.",
        )

    call_sid = params.get("CallSid")
    call_status = params.get("CallStatus", "completed")
    duration_raw = params.get("CallDuration") or params.get("Duration")

    duration = int(duration_raw) if duration_raw and str(duration_raw).isdigit() else None

    if call_sid:
        call_log = db.query(CallLog).filter(CallLog.twilio_call_sid == call_sid).first()
        if call_log:
            call_log.status = call_status
            if duration is not None:
                call_log.duration_seconds = duration
            call_log.ended_at = datetime.now(timezone.utc)
            db.commit()
            logger.info("Updated call log %s: status=%s, duration=%s", call_log.id, call_status, duration)

    return Response(content='<?xml version="1.0" encoding="UTF-8"?><Response/>', media_type="application/xml")


@router.get("/admin/calls", response_model=CallLogListResponse)
def get_admin_call_logs(
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user),
    status_filter: Optional[str] = Query(None, alias="status"),
    start_date: Optional[datetime] = None,
    end_date: Optional[datetime] = None,
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=100),
):
    """
    Admin-only endpoint: list all call bridge logs with masked phone numbers,
    duration, participants, and filtering by status and date range.
    """
    if current_user.get("user_type") != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Admin access required.",
        )

    query = db.query(CallLog)

    if status_filter:
        query = query.filter(CallLog.status == status_filter.strip().lower())
    if start_date:
        query = query.filter(CallLog.created_at >= start_date)
    if end_date:
        query = query.filter(CallLog.created_at <= end_date)

    total = query.count()
    offset = (page - 1) * limit
    call_logs = query.order_by(CallLog.created_at.desc()).offset(offset).limit(limit).all()

    items = []
    for log in call_logs:
        caller = db.query(User).filter(User.user_id == log.caller_user_id).first()
        receiver = db.query(User).filter(User.user_id == log.receiver_user_id).first()

        items.append(
            CallLogItem(
                id=log.id,
                booking_id=log.booking_id,
                caller_id=log.caller_user_id,
                caller_name=caller.full_name if caller else "Unknown Caller",
                caller_phone=mask_phone(caller.phone_number) if caller else None,
                receiver_id=log.receiver_user_id,
                receiver_name=receiver.full_name if receiver else "Unknown Receiver",
                receiver_phone=mask_phone(receiver.phone_number) if receiver else None,
                twilio_call_sid=log.twilio_call_sid,
                status=log.status,
                duration_seconds=log.duration_seconds,
                created_at=log.created_at,
                ended_at=log.ended_at,
            )
        )

    pages = (total + limit - 1) // limit if total > 0 else 1

    return CallLogListResponse(
        items=items,
        total=total,
        page=page,
        limit=limit,
        pages=pages,
    )


def _check_twilio_enabled():
    calls_enabled = os.getenv("CALLS_ENABLED", "false").strip().lower() == "true"
    if not calls_enabled:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Calling is not available right now. Enable CALLS_ENABLED in settings.",
        )
    account_sid = os.getenv("TWILIO_ACCOUNT_SID", "").strip()
    auth_token = os.getenv("TWILIO_AUTH_TOKEN", "").strip()
    if not account_sid or not auth_token:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Twilio credentials (TWILIO_ACCOUNT_SID or TWILIO_AUTH_TOKEN) are missing.",
        )
    return account_sid, auth_token


@router.get("/admin/twilio-numbers", response_model=TwilioVerifiedNumberListResponse)
def get_twilio_verified_numbers(
    current_user: dict = Depends(get_current_user),
):
    """
    List verified Outgoing Caller IDs from Twilio (live check; admin only).
    """
    if current_user.get("user_type") != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Admin access required.",
        )
    account_sid, auth_token = _check_twilio_enabled()

    try:
        raw_ids = list_twilio_verified_caller_ids(account_sid, auth_token)
        items = []
        for item in raw_ids:
            raw_phone = item.get("phone_number", "")
            items.append(
                TwilioVerifiedNumberItem(
                    sid=item.get("sid", ""),
                    phone_number=mask_phone_display(raw_phone),
                    friendly_name=item.get("friendly_name"),
                    date_created=item.get("date_created"),
                )
            )
        return TwilioVerifiedNumberListResponse(items=items, total=len(items))
    except CallBridgeError as e:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=str(e),
        )


@router.post("/admin/twilio-numbers", response_model=TwilioVerifyResponse)
def start_twilio_number_verification(
    payload: TwilioVerifyRequest,
    current_user: dict = Depends(get_current_user),
):
    """
    Initiate Twilio caller ID validation request for a phone number.
    Rate limited to 10 starts per admin per hour.
    """
    if current_user.get("user_type") != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Admin access required.",
        )
    account_sid, auth_token = _check_twilio_enabled()

    admin_id = str(current_user.get("user_id"))
    if not check_verification_rate_limit(admin_id):
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Too many verification attempts. Maximum 10 verification starts per hour.",
        )

    phone_e164 = normalize_phone_e164(payload.phone_number)
    if not phone_e164 or len(phone_e164) < 11:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid phone number format. Please provide a valid 10-digit or E.164 phone number.",
        )

    # 1. Check if already verified
    try:
        if check_twilio_number_verified(phone_e164, account_sid, auth_token):
            return TwilioVerifyResponse(
                phone_number=mask_phone_display(phone_e164),
                status="already_verified",
                message="This phone number is already verified in your Twilio account.",
                validation_code=None,
            )
    except CallBridgeError as e:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=f"Failed to check Twilio verification status: {e}",
        )

    # 2. Start validation request
    try:
        res = request_twilio_caller_id_validation(
            phone_e164=phone_e164,
            account_sid=account_sid,
            auth_token=auth_token,
            friendly_name="Thozilali test",
        )
        record_verification_start(admin_id)
        validation_code = str(res.get("validation_code", ""))
        return TwilioVerifyResponse(
            phone_number=mask_phone_display(phone_e164),
            status="pending",
            message="Twilio is calling this number now. Whoever answers must enter this code on the phone keypad.",
            validation_code=validation_code,
        )
    except CallBridgeError as e:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST if getattr(e, 'status_code', 500) == 400 else status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=f"Verification request failed: {e}",
        )


@router.get("/admin/twilio-numbers/status", response_model=TwilioStatusResponse)
def check_twilio_number_status(
    phone_number: str = Query(..., description="Phone number to check verification status for"),
    current_user: dict = Depends(get_current_user),
):
    """
    Check if a specific phone number is now verified in Twilio Outgoing Caller IDs.
    """
    if current_user.get("user_type") != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Admin access required.",
        )
    account_sid, auth_token = _check_twilio_enabled()

    phone_e164 = normalize_phone_e164(phone_number)
    try:
        is_verified = check_twilio_number_verified(phone_e164, account_sid, auth_token)
        return TwilioStatusResponse(
            phone_number=mask_phone_display(phone_e164),
            verified=is_verified,
        )
    except CallBridgeError as e:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=f"Failed to check status: {e}",
        )
