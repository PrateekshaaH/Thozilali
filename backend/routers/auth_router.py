import os
from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from database import get_db
from models import User
from schemas import UserSignup, OTPRequest, OTPVerify, Token, OTPResponse
from auth import (
    generate_otp,
    verify_otp,
    create_access_token,
    check_otp_send_limit,
    get_pending_signup,
)

router = APIRouter(prefix="/auth", tags=["Authentication"])


@router.post("/signup", response_model=OTPResponse, status_code=status.HTTP_201_CREATED)
def signup(payload: UserSignup, db: Session = Depends(get_db)):
    """
    Validate signup payload and generate a 6-digit OTP stored with pending user data.
    Does NOT write to the database until OTP verification.
    """
    # Check if user already exists with this phone number
    existing_user = db.query(User).filter(User.phone_number == payload.phone_number).first()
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

    # Check send rate limit (max 3 sends per 10 mins combined)
    check_otp_send_limit(payload.phone_number)

    # Store pending signup data together with the OTP in the OTP store
    pending_data = {
        "full_name": payload.full_name,
        "phone_number": payload.phone_number,
        "user_type": payload.user_type,
        "terms_accepted_at": datetime.now(timezone.utc),
        "terms_version": "1.0",
    }
    otp_code = generate_otp(payload.phone_number, pending_signup=pending_data)
    dev_otp = os.getenv("DEV_OTP", "true").lower() == "true"

    return OTPResponse(
        message="Verification code sent.",
        phone_number=payload.phone_number,
        otp_code=otp_code if dev_otp else None,
    )


@router.post("/login", response_model=OTPResponse)
def login(payload: OTPRequest, db: Session = Depends(get_db)):
    """
    Request an OTP for an existing registered user (or resend for pending signup) to log in.
    """
    user = db.query(User).filter(User.phone_number == payload.phone_number).first()
    existing_pending = get_pending_signup(payload.phone_number)

    if not user and not existing_pending:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="User not found with this phone number",
        )

    # Check send rate limit (max 3 sends per 10 mins combined)
    check_otp_send_limit(payload.phone_number)

    # Generate OTP (preserving pending signup data if resending for signup)
    otp_code = generate_otp(payload.phone_number, pending_signup=existing_pending)
    dev_otp = os.getenv("DEV_OTP", "true").lower() == "true"

    return OTPResponse(
        message="OTP sent successfully.",
        phone_number=payload.phone_number,
        otp_code=otp_code if dev_otp else None,
    )


@router.post("/verify-otp", response_model=Token)
def verify_otp_and_login(payload: OTPVerify, db: Session = Depends(get_db)):
    """
    Verify the 6-digit OTP. Upon successful verification:
    - If user already exists in DB, issue JWT directly.
    - If pending signup, create User row in DB first, then issue JWT.
    """
    is_valid, pending_signup = verify_otp(payload.phone_number, payload.otp_code)
    if not is_valid:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid or expired OTP",
        )

    user = db.query(User).filter(User.phone_number == payload.phone_number).first()
    if not user:
        if pending_signup:
            user = User(
                full_name=pending_signup["full_name"],
                phone_number=pending_signup["phone_number"],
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
    )
