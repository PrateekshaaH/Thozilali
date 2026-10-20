import uuid
from typing import List
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session
from sqlalchemy import func

from database import get_db
from models import Booking, Profile, Review, User
from schemas import (
    ReviewCreate,
    ReviewResponse,
    ProviderReviewListResponse,
    MyReviewItem,
    MyReviewsResponse,
)
from auth import get_current_user

router = APIRouter(tags=["Reviews & Ratings"])


def _first_name(full_name: str | None) -> str:
    if not full_name or not str(full_name).strip():
        return "Client"
    return str(full_name).strip().split()[0]


@router.post("/bookings/{booking_id}/review", response_model=ReviewResponse, status_code=status.HTTP_201_CREATED)
def submit_review(
    booking_id: uuid.UUID,
    payload: ReviewCreate,
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user),
):
    """
    Submit a review for a completed and paid booking.
    Only accessible by the client who initiated the booking.
    """
    client_uuid = uuid.UUID(current_user["user_id"])

    # Fetch booking
    booking = db.query(Booking).filter(Booking.booking_id == booking_id).first()
    if not booking:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Booking not found",
        )

    # Validate client permission
    if client_uuid != booking.client_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only the client on this booking can submit a review",
        )

    # Validate booking status == 'paid'
    if booking.status.lower() != "paid":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Reviews can only be submitted after the booking has been completed and paid",
        )

    # Check for duplicate review
    existing_review = db.query(Review).filter(Review.booking_id == booking_id).first()
    if existing_review:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="You have already reviewed this booking",
        )

    # Create new review
    new_review = Review(
        booking_id=booking_id,
        reviewer_id=booking.client_id,
        reviewee_id=booking.provider_id,
        rating_stars=payload.rating_stars,
        comment_text=payload.comment_text,
    )
    db.add(new_review)
    db.commit()
    db.refresh(new_review)

    # Get reviewer name
    reviewer_user = db.query(User).filter(User.user_id == booking.client_id).first()
    reviewer_name = reviewer_user.full_name if reviewer_user else "Client"

    return ReviewResponse(
        review_id=new_review.review_id,
        booking_id=new_review.booking_id,
        reviewer_id=new_review.reviewer_id,
        reviewee_id=new_review.reviewee_id,
        rating_stars=new_review.rating_stars,
        comment_text=new_review.comment_text,
        created_at=new_review.created_at,
        reviewer_name=reviewer_name,
    )


@router.get("/providers/{profile_id}/reviews", response_model=ProviderReviewListResponse)
def get_provider_reviews(
    profile_id: uuid.UUID,
    skip: int = Query(0, ge=0, description="Number of records to skip"),
    limit: int = Query(50, ge=1, le=100, description="Maximum number of records to return (max 100)"),
    db: Session = Depends(get_db),
):
    """
    Retrieve all reviews for a provider's profile along with the average star rating.
    Public endpoint (accessible by all users without authentication).
    """
    # Fetch provider profile
    profile = db.query(Profile).filter(Profile.profile_id == profile_id).first()
    if not profile:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Provider profile not found",
        )

    provider_id = profile.user_id

    # Query reviews for this provider
    query = (
        db.query(
            Review.review_id,
            Review.booking_id,
            Review.reviewer_id,
            Review.reviewee_id,
            Review.rating_stars,
            Review.comment_text,
            Review.created_at,
            User.full_name.label("reviewer_name"),
        )
        .join(User, Review.reviewer_id == User.user_id)
        .filter(Review.reviewee_id == provider_id)
    )

    total = query.count()

    # Calculate average rating
    avg_rating_val = (
        db.query(func.avg(Review.rating_stars))
        .filter(Review.reviewee_id == provider_id)
        .scalar()
    )
    average_rating = round(float(avg_rating_val), 1) if avg_rating_val is not None else 0.0

    results = query.order_by(Review.created_at.desc()).offset(skip).limit(limit).all()

    reviews_list = [
        ReviewResponse(
            review_id=r.review_id,
            booking_id=r.booking_id,
            reviewer_id=r.reviewer_id,
            reviewee_id=r.reviewee_id,
            rating_stars=r.rating_stars,
            comment_text=r.comment_text,
            created_at=r.created_at,
            reviewer_name=r.reviewer_name,
        )
        for r in results
    ]

    return ProviderReviewListResponse(
        total=total,
        average_rating=average_rating,
        reviews=reviews_list,
    )


@router.get("/reviews/mine", response_model=MyReviewsResponse)
def get_my_reviews(
    skip: int = Query(0, ge=0, description="Number of records to skip"),
    limit: int = Query(50, ge=1, le=100, description="Maximum number of records to return (max 100)"),
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user),
):
    """
    Reviews received by the logged-in provider across all of their service profiles.
    Providers only — never returns another provider's reviews or reviewer contact details.
    """
    if current_user.get("user_type") != "provider":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only service providers can view their ratings",
        )

    provider_uuid = uuid.UUID(current_user["user_id"])

    query = (
        db.query(
            Review.review_id,
            Review.rating_stars,
            Review.comment_text,
            Review.created_at,
            User.full_name.label("reviewer_full_name"),
            Profile.title.label("service_title"),
        )
        .join(User, Review.reviewer_id == User.user_id)
        .join(Booking, Review.booking_id == Booking.booking_id)
        .outerjoin(Profile, Booking.profile_id == Profile.profile_id)
        .filter(Review.reviewee_id == provider_uuid)
    )

    total = query.count()

    avg_rating_val = (
        db.query(func.avg(Review.rating_stars))
        .filter(Review.reviewee_id == provider_uuid)
        .scalar()
    )
    average_rating = round(float(avg_rating_val), 1) if avg_rating_val is not None else 0.0

    results = query.order_by(Review.created_at.desc()).offset(skip).limit(limit).all()

    reviews_list = [
        MyReviewItem(
            review_id=r.review_id,
            rating_stars=r.rating_stars,
            comment_text=r.comment_text,
            created_at=r.created_at,
            reviewer_first_name=_first_name(r.reviewer_full_name),
            service_title=r.service_title,
        )
        for r in results
    ]

    return MyReviewsResponse(
        total=total,
        average_rating=average_rating,
        reviews=reviews_list,
    )
