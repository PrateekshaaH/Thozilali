import os
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from database import get_db
from models import User
from schemas import UserSignup, OTPRequest, OTPVerify, Token, OTPResponse
from auth import generate_otp, verify_otp, create_access_token

router = APIRouter(prefix="/auth", tags=["Authentication"])


@router.post("/signup", response_model=OTPResponse, status_code=status.HTTP_201_CREATED)
def signup(payload: UserSignup, db: Session = Depends(get_db)):
    """
    Register a new user in the database and generate a 6-digit OTP.
    For testing purposes, the generated OTP is returned in the response when DEV_OTP is true.
    """
    # Check if user already exists with this phone number
    existing_user = db.query(User).filter(User.phone_number == payload.phone_number).first()
    if existing_user:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Phone number is already registered",
        )

    # Create new user record
    new_user = User(
        full_name=payload.full_name,
        phone_number=payload.phone_number,
        user_type=payload.user_type,
    )
    db.add(new_user)
    db.commit()
    db.refresh(new_user)

    # Generate OTP
    otp_code = generate_otp(payload.phone_number)
    dev_otp = os.getenv("DEV_OTP", "true").lower() == "true"

    return OTPResponse(
        message="User created successfully. OTP generated.",
        phone_number=payload.phone_number,
        otp_code=otp_code if dev_otp else None,
    )


@router.post("/login", response_model=OTPResponse)
def login(payload: OTPRequest, db: Session = Depends(get_db)):
    """
    Request an OTP for an existing registered user to log in.
    """
    user = db.query(User).filter(User.phone_number == payload.phone_number).first()
    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="User not found with this phone number",
        )

    # Generate OTP
    otp_code = generate_otp(payload.phone_number)
    dev_otp = os.getenv("DEV_OTP", "true").lower() == "true"

    return OTPResponse(
        message="OTP sent successfully.",
        phone_number=payload.phone_number,
        otp_code=otp_code if dev_otp else None,
    )


@router.post("/verify-otp", response_model=Token)
def verify_otp_and_login(payload: OTPVerify, db: Session = Depends(get_db)):
    """
    Verify the 6-digit OTP. Upon successful verification, issue a JWT token.
    """
    is_valid = verify_otp(payload.phone_number, payload.otp_code)
    if not is_valid:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid or expired OTP",
        )

    user = db.query(User).filter(User.phone_number == payload.phone_number).first()
    if not user:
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
