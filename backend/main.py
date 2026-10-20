import os
import uuid
from fastapi import FastAPI, Depends, HTTPException, status
from sqlalchemy.orm import Session
from routers.auth_router import router as auth_router
from routers.booking_router import router as booking_router
from routers.admin_router import router as admin_router
from routers.category_router import router as category_router
from routers.review_router import router as review_router
from routers.provider_router import router as provider_router
from routers.support_router import router as support_router
from routers.call_router import router as call_router
from auth import get_current_user
from database import get_db
from models import User
from fastapi.middleware.cors import CORSMiddleware

app = FastAPI(
    title="Thozhilali API",
    description="Backend API for Thozhilali Platform",
    version="1.0.0",
)

cors_origins_env = os.getenv("CORS_ORIGINS")
allowed_origins = (
    [origin.strip() for origin in cors_origins_env.split(",") if origin.strip()]
    if cors_origins_env
    else [
        "http://localhost:5173",
        "http://localhost:8081",
        "http://127.0.0.1:8081",
    ]
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth_router)
app.include_router(booking_router)
app.include_router(admin_router)
app.include_router(category_router)
app.include_router(review_router)
app.include_router(provider_router)
app.include_router(support_router)
app.include_router(call_router)


@app.get("/")
def read_root():
    return {"message": "Thozhilali backend is running"}


@app.get("/health")
def health_check():
    return {"status": "ok"}


@app.get("/me")
def get_me(
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Return the authenticated user's profile fields (including full_name)."""
    try:
        user_uuid = uuid.UUID(str(current_user["user_id"]))
    except (KeyError, ValueError, TypeError):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Could not validate credentials",
        )

    user = db.query(User).filter(User.user_id == user_uuid).first()
    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Could not validate credentials",
        )

    return {
        "message": "Authenticated user details",
        "user": {
            "user_id": str(user.user_id),
            "user_type": user.user_type,
            "full_name": user.full_name,
            "phone_number": user.phone_number,
        },
    }
