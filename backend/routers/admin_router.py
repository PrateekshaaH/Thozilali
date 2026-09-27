import uuid
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from database import get_db
from models import User
from schemas import UserListResponse, UserDetail
from auth import require_admin

router = APIRouter(prefix="/admin", tags=["Admin Management"])


@router.get("/users", response_model=UserListResponse)
def get_all_users(
    skip: int = Query(0, ge=0, description="Number of records to skip"),
    limit: int = Query(50, ge=1, le=100, description="Maximum number of records to return (max 100)"),
    user_type: Optional[str] = Query(None, description="Filter by user_type: customer, provider, admin"),
    db: Session = Depends(get_db),
    admin_user: dict = Depends(require_admin),
):
    """
    Retrieve a paginated list of all users.
    Only accessible by users with user_type == 'admin'.
    """
    query = db.query(User)

    if user_type:
        query = query.filter(User.user_type == user_type.lower())

    total = query.count()
    users = query.order_by(User.created_at.desc()).offset(skip).limit(limit).all()

    return UserListResponse(total=total, users=users)


@router.get("/users/{user_id}", response_model=UserDetail)
def get_user_detail(
    user_id: uuid.UUID,
    db: Session = Depends(get_db),
    admin_user: dict = Depends(require_admin),
):
    """
    Retrieve full user details, including associated profiles if the user is a provider.
    Only accessible by users with user_type == 'admin'.
    """
    user = db.query(User).filter(User.user_id == user_id).first()
    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="User not found",
        )

    return user
