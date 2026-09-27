import uuid
from typing import List
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from database import get_db
from models import Category, Profile
from schemas import CategoryCreate, CategoryUpdate, CategoryResponse
from auth import require_admin

router = APIRouter(prefix="/categories", tags=["Categories Management"])


@router.get("", response_model=List[CategoryResponse])
def get_categories(db: Session = Depends(get_db)):
    """
    Retrieve all service categories.
    Public endpoint (accessible by all users without authentication).
    """
    categories = db.query(Category).order_by(Category.category_name.asc()).all()
    return categories


@router.post("", response_model=CategoryResponse, status_code=status.HTTP_201_CREATED)
def create_category(
    payload: CategoryCreate,
    db: Session = Depends(get_db),
    admin_user: dict = Depends(require_admin),
):
    """
    Create a new service category.
    Only accessible by users with user_type == 'admin'.
    """
    # Check if category with same name already exists
    existing = (
        db.query(Category)
        .filter(Category.category_name.ilike(payload.category_name.strip()))
        .first()
    )
    if existing:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Category '{payload.category_name}' already exists",
        )

    new_category = Category(
        category_name=payload.category_name.strip(),
        category_type=payload.category_type.strip(),
    )
    db.add(new_category)
    db.commit()
    db.refresh(new_category)

    return new_category


@router.put("/{category_id}", response_model=CategoryResponse)
def update_category(
    category_id: uuid.UUID,
    payload: CategoryUpdate,
    db: Session = Depends(get_db),
    admin_user: dict = Depends(require_admin),
):
    """
    Update an existing service category.
    Only accessible by users with user_type == 'admin'.
    """
    category = db.query(Category).filter(Category.category_id == category_id).first()
    if not category:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Category not found",
        )

    if payload.category_name is not None:
        category.category_name = payload.category_name.strip()
    if payload.category_type is not None:
        category.category_type = payload.category_type.strip()

    db.commit()
    db.refresh(category)

    return category


@router.delete("/{category_id}", status_code=status.HTTP_200_OK)
def delete_category(
    category_id: uuid.UUID,
    db: Session = Depends(get_db),
    admin_user: dict = Depends(require_admin),
):
    """
    Delete a service category.
    Prevents deletion if any provider profile references this category.
    Only accessible by users with user_type == 'admin'.
    """
    category = db.query(Category).filter(Category.category_id == category_id).first()
    if not category:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Category not found",
        )

    # Check if category is in use by provider profiles
    profile_count = db.query(Profile).filter(Profile.category_id == category_id).count()
    if profile_count > 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Cannot delete category: it is currently referenced by {profile_count} provider profile(s)",
        )

    db.delete(category)
    db.commit()

    return {"message": "Category deleted successfully", "category_id": category_id}
