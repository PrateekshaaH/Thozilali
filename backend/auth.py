import os
import random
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

# In-memory OTP store: phone_number -> {"otp": "123456", "expires_at": timestamp}
otp_store: Dict[str, Dict] = {}
OTP_EXPIRY_SECONDS = 300  # 5 minutes

# Security scheme for FastAPI docs & header parsing
security = HTTPBearer()


def generate_otp(phone_number: str) -> str:
    """Generate a 6-digit OTP and store it in memory with a 5-minute expiry."""
    otp_code = f"{random.randint(0, 999999):06d}"
    expires_at = datetime.now(timezone.utc).timestamp() + OTP_EXPIRY_SECONDS
    otp_store[phone_number] = {
        "otp": otp_code,
        "expires_at": expires_at
    }
    return otp_code


def verify_otp(phone_number: str, otp_code: str) -> bool:
    """Verify if the provided OTP matches and has not expired."""
    data = otp_store.get(phone_number)
    if not data:
        return False

    current_time = datetime.now(timezone.utc).timestamp()
    if current_time > data["expires_at"]:
        # Remove expired OTP
        otp_store.pop(phone_number, None)
        return False

    if data["otp"] == otp_code:
        # Clear OTP after successful verification
        otp_store.pop(phone_number, None)
        return True

    return False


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
