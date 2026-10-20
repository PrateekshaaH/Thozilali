import os
import random
import re
from datetime import datetime, timedelta, timezone
from typing import Optional, Dict
from dotenv import load_dotenv
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from jose import JWTError, jwt

# Load environment variables
load_dotenv()

SECRET_KEY = os.getenv("SECRET_KEY", "default-fallback-secret-key-change-in-production")
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 60 * 24 * 7  # 7 days

# In-memory OTP store: phone_number -> {"otp": "123456", "expires_at": timestamp, "attempts": 0, "pending_signup": {...}}
otp_store: Dict[str, Dict] = {}
OTP_EXPIRY_SECONDS = 300  # 5 minutes

# In-memory send rate limiting: phone_number -> list of timestamps
otp_send_history: Dict[str, list] = {}
SEND_LIMIT_WINDOW_SECONDS = 600  # 10 minutes
MAX_SENDS_PER_WINDOW = 3

# Security scheme for FastAPI docs & header parsing
security = HTTPBearer()


def normalize_phone(raw: Optional[str]) -> str:
    """
    Normalise raw phone input to a canonical bare 10-digit Indian phone number.
    Strips spaces, dashes, dots, and brackets.
    Removes leading +91 or 91 (when total digits is 12) or leading 0 (when total digits is 11).
    Requires exactly 10 digits.
    Raises HTTPException(400) if invalid.
    """
    if not raw:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Phone number is required.",
        )
    cleaned = re.sub(r"[\s\-\(\)\.]", "", str(raw).strip())
    # After separator strip, only an optional leading + and digits are allowed
    if not re.fullmatch(r"\+?\d+", cleaned):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Please enter a valid 10-digit phone number.",
        )

    digits = cleaned[1:] if cleaned.startswith("+") else cleaned

    if cleaned.startswith("+91") and len(digits) == 12 and digits.startswith("91"):
        digits = digits[2:]
    elif len(digits) == 12 and digits.startswith("91"):
        digits = digits[2:]
    elif len(digits) == 13 and digits.startswith("910"):
        digits = digits[3:]
    elif len(digits) == 11 and digits.startswith("0"):
        digits = digits[1:]

    if len(digits) != 10 or not digits.isdigit():
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Please enter a valid 10-digit phone number.",
        )

    return digits


def check_otp_send_limit(phone_number: str) -> None:
    """Allow at most 3 OTP sends per phone number per 10 minutes."""
    canonical = normalize_phone(phone_number)
    now = datetime.now(timezone.utc).timestamp()
    window_start = now - SEND_LIMIT_WINDOW_SECONDS
    timestamps = [t for t in otp_send_history.get(canonical, []) if t > window_start]

    if len(timestamps) >= MAX_SENDS_PER_WINDOW:
        otp_send_history[canonical] = timestamps
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Too many requests. Please try again in a few minutes.",
        )

    timestamps.append(now)
    otp_send_history[canonical] = timestamps


def rollback_otp_send_limit(phone_number: str) -> None:
    """Roll back the last recorded send timestamp if sending failed, so rate limits aren't burned unfairly."""
    canonical = normalize_phone(phone_number)
    timestamps = otp_send_history.get(canonical, [])
    if timestamps:
        timestamps.pop()
        otp_send_history[canonical] = timestamps


def generate_otp(phone_number: str, pending_signup: Optional[dict] = None) -> str:
    """Generate a 6-digit OTP and store it in memory with a 5-minute expiry and attempt counter reset."""
    canonical = normalize_phone(phone_number)
    if pending_signup and "phone_number" in pending_signup:
        pending_signup["phone_number"] = normalize_phone(pending_signup["phone_number"])
    otp_code = f"{random.randint(0, 999999):06d}"
    expires_at = datetime.now(timezone.utc).timestamp() + OTP_EXPIRY_SECONDS
    otp_store[canonical] = {
        "otp": otp_code,
        "expires_at": expires_at,
        "attempts": 0,
        "pending_signup": pending_signup,
    }
    return otp_code


def verify_otp(phone_number: str, otp_code: str) -> tuple[bool, Optional[dict]]:
    """
    Verify if the provided OTP matches and has not expired.
    Tracks failed attempts and locks out (deletes OTP + raises 429) after 5 wrong attempts.
    Returns (is_valid, pending_signup_dict).
    """
    canonical = normalize_phone(phone_number)
    data = otp_store.get(canonical)
    if not data:
        return False, None

    current_time = datetime.now(timezone.utc).timestamp()
    if current_time > data.get("expires_at", 0):
        # Remove expired OTP and pending signup
        otp_store.pop(canonical, None)
        return False, None

    if data["otp"] == otp_code:
        # Clear OTP and return pending signup after successful verification
        pending = data.get("pending_signup")
        otp_store.pop(canonical, None)
        return True, pending

    # Incorrect code: increment failed attempt counter
    data["attempts"] = data.get("attempts", 0) + 1
    if data["attempts"] >= 5:
        # Delete OTP and raise 429
        otp_store.pop(canonical, None)
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Too many incorrect attempts. Please request a new code.",
        )

    return False, None


def get_pending_signup(phone_number: str) -> Optional[dict]:
    """Retrieve active pending signup data for a phone number if not expired."""
    canonical = normalize_phone(phone_number)
    data = otp_store.get(canonical)
    if not data:
        return None
    current_time = datetime.now(timezone.utc).timestamp()
    if current_time > data.get("expires_at", 0):
        otp_store.pop(canonical, None)
        return None
    return data.get("pending_signup")


def create_access_token(data: dict, expires_delta: Optional[timedelta] = None) -> str:
    """Create a signed JWT access token containing claims."""
    to_encode = data.copy()
    if expires_delta:
        expire = datetime.now(timezone.utc) + expires_delta
    else:
        expire = datetime.now(timezone.utc) + timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    to_encode.update({"exp": expire})
    encoded_jwt = jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)
    return encoded_jwt


def decode_access_token(token: str) -> dict:
    """Decode and validate a JWT access token."""
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Could not validate credentials",
        headers={"WWW-Authenticate": "Bearer"},
    )
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        user_id: str = payload.get("user_id")
        user_type: str = payload.get("user_type")
        if user_id is None or user_type is None:
            raise credentials_exception
        return payload
    except JWTError:
        raise credentials_exception


def get_current_user(credentials: HTTPAuthorizationCredentials = Depends(security)) -> dict:
    """FastAPI dependency to extract and verify JWT token from Authorization header."""
    token = credentials.credentials
    return decode_access_token(token)


def require_admin(current_user: dict = Depends(get_current_user)) -> dict:
    """FastAPI dependency to enforce that the authenticated user has user_type == 'admin'."""
    if current_user.get("user_type") != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Admin privileges required",
        )
    return current_user
