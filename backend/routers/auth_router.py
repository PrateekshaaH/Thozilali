import os
from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from sqlalchemy import func

from database import get_db
from models import User
from schemas import UserSignup, OTPRequest, OTPVerify, Token, OTPResponse
from auth import (
    generate_otp,
    verify_otp,
    create_access_token,
    check_otp_send_limit,
    rollback_otp_send_limit,
    get_pending_signup,
    otp_store,
    normalize_phone,
)
from services.email_service import send_otp_email, mask_email

router = APIRouter(prefix="/auth", tags=["Authentication"])


@router.post("/signup", response_model=OTPResponse, status_code=status.HTTP_201_CREATED)
async def signup(payload: UserSignup, db: Session = Depends(get_db)):
    """
    Validate signup payload (including email and phone uniqueness).
    Generates a 6-digit OTP stored with pending user data.
    Delivers OTP via email if OTP_DELIVERY=email, or returns dev OTP if DEV_OTP=true.
    Does NOT write to the database until OTP verification.
    """
    # Canonicalize phone number to bare 10-digit Indian number
    canonical_phone = normalize_phone(payload.phone_number)

    # Check if email is already registered (case-insensitive)
    existing_email = db.query(User).filter(func.lower(User.email) == payload.email.lower()).first()
    if existing_email:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Email is already registered",
        )

    # Check if user already exists with this phone number (matching both bare 10-digit and +91 forms)
    existing_user = db.query(User).filter(
        (User.phone_number == canonical_phone) | (User.phone_number == f"+91{canonical_phone}")
    ).first()
    if existing_user:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Phone number is already registered",
        )

    # Validate Terms of Service and Privacy Policy acceptance
    if not payload.accepted_terms:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="You must accept the Terms of Service and Privacy Policy.",
        )

    # Check send rate limit (max 3 sends per 10 mins combined) using canonical phone
    check_otp_send_limit(canonical_phone)

    # Store pending signup data together with the OTP in the OTP store
    pending_data = {
        "full_name": payload.full_name,
        "phone_number": canonical_phone,
        "email": payload.email,
        "user_type": payload.user_type,
        "terms_accepted_at": datetime.now(timezone.utc),
        "terms_version": "1.0",
    }
    otp_code = generate_otp(canonical_phone, pending_signup=pending_data)

    otp_delivery = os.getenv("OTP_DELIVERY", "dev").strip().lower()
    dev_otp = os.getenv("DEV_OTP", "true").lower() == "true"

    if otp_delivery == "email" and payload.email:
        try:
            await send_otp_email(payload.email, otp_code)
            return OTPResponse(
                message="Verification code sent.",
                phone_number=canonical_phone,
                otp_code=None,
                delivery="email",
                masked_email=mask_email(payload.email),
            )
        except Exception:
            # Clear stored OTP and release send limit slot on failure
            otp_store.pop(canonical_phone, None)
            rollback_otp_send_limit(canonical_phone)
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail="We couldn't send the code right now. Please try again.",
            )
    elif dev_otp:
        return OTPResponse(
            message="Verification code sent.",
            phone_number=canonical_phone,
            otp_code=otp_code,
            delivery="dev",
            masked_email=None,
        )
    else:
        otp_store.pop(canonical_phone, None)
        rollback_otp_send_limit(canonical_phone)
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="We couldn't send the code right now. Please try again.",
        )


@router.post("/login", response_model=OTPResponse)
async def login(payload: OTPRequest, db: Session = Depends(get_db)):
    """
    Request an OTP for an existing registered user (or resend for pending signup) to log in.
    Accepts either bare 10-digit number or +91 prefixed number.
    Delivers OTP via email if user has email and OTP_DELIVERY=email, or fallback to dev OTP.
    """
    canonical_phone = normalize_phone(payload.phone_number)
    user = db.query(User).filter(
        (User.phone_number == canonical_phone) | (User.phone_number == f"+91{canonical_phone}")
    ).first()
    existing_pending = get_pending_signup(canonical_phone)

    if not user and not existing_pending:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="User not found with this phone number",
        )

    # Check send rate limit (max 3 sends per 10 mins combined) using canonical phone
    check_otp_send_limit(canonical_phone)

    # Generate OTP (preserving pending signup data if resending for signup)
    otp_code = generate_otp(canonical_phone, pending_signup=existing_pending)

    user_email = user.email if user else (existing_pending.get("email") if existing_pending else None)

    otp_delivery = os.getenv("OTP_DELIVERY", "dev").strip().lower()
    dev_otp = os.getenv("DEV_OTP", "true").lower() == "true"

    if otp_delivery == "email" and user_email:
        try:
            await send_otp_email(user_email, otp_code)
            return OTPResponse(
                message="OTP sent successfully.",
                phone_number=canonical_phone,
                otp_code=None,
                delivery="email",
                masked_email=mask_email(user_email),
            )
        except Exception:
            # Clear stored OTP and release send limit slot on failure
            otp_store.pop(canonical_phone, None)
            rollback_otp_send_limit(canonical_phone)
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail="We couldn't send the code right now. Please try again.",
            )
    elif dev_otp:
        return OTPResponse(
            message="OTP sent successfully.",
            phone_number=canonical_phone,
            otp_code=otp_code,
            delivery="dev",
            masked_email=None,
        )
    else:
        otp_store.pop(canonical_phone, None)
        rollback_otp_send_limit(canonical_phone)
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No email on file for this account. Please contact support.",
        )


@router.post("/verify-otp", response_model=Token)
def verify_otp_and_login(payload: OTPVerify, db: Session = Depends(get_db)):
    """
    Verify the 6-digit OTP. Upon successful verification:
    - If user already exists in DB, issue JWT directly.
    - If pending signup, create User row in DB with canonical 10-digit phone, email, and accepted terms, then issue JWT.
    """
    canonical_phone = normalize_phone(payload.phone_number)
    is_valid, pending_signup = verify_otp(canonical_phone, payload.otp_code)
    if not is_valid:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid or expired OTP",
        )

    user = db.query(User).filter(
        (User.phone_number == canonical_phone) | (User.phone_number == f"+91{canonical_phone}")
    ).first()
    if not user:
        if pending_signup:
            user = User(
                full_name=pending_signup["full_name"],
                phone_number=canonical_phone,
                email=pending_signup.get("email"),
                user_type=pending_signup["user_type"],
                terms_accepted_at=pending_signup.get("terms_accepted_at"),
                terms_version=pending_signup.get("terms_version"),
            )
            db.add(user)
            db.commit()
            db.refresh(user)
        else:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="User record not found",
            )

    # Create JWT Access Token with user_id and user_type claims
    access_token = create_access_token(
        data={"user_id": str(user.user_id), "user_type": user.user_type}
    )

    return Token(
        access_token=access_token,
        token_type="bearer",
        user_id=user.user_id,
        user_type=user.user_type,
        full_name=user.full_name,
    )
