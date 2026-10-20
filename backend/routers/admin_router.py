import uuid
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session, aliased
from sqlalchemy import func, or_

from database import get_db
from models import User, Booking, Profile, Category, Review
from schemas import (
    UserListResponse,
    UserDetail,
    AdminBookingItem,
    AdminBookingListResponse,
    BookingSummaryResponse,
    AdminProviderItem,
    AdminProviderListResponse,
    ProfileResponse,
)
from auth import require_admin, normalize_phone

router = APIRouter(prefix="/admin", tags=["Admin Management"])



@router.get("/users", response_model=UserListResponse)
def get_all_users(
    skip: int = Query(0, ge=0, description="Number of records to skip"),
    limit: int = Query(50, ge=1, le=100, description="Maximum number of records to return (max 100)"),
    user_type: Optional[str] = Query(None, description="Filter by user_type: customer, provider, admin"),
    search: Optional[str] = Query(None, description="Search by name, phone number, or email"),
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

    if search and search.strip():
        raw = search.strip()
        term = f"%{raw}%"
        conditions = [
            User.full_name.ilike(term),
            User.phone_number.ilike(term),
            User.email.ilike(term),
        ]
        # If search looks like a phone, also match canonical bare / +91 stored forms
        try:
            canonical = normalize_phone(raw)
            conditions.append(User.phone_number == canonical)
            conditions.append(User.phone_number == f"+91{canonical}")
        except HTTPException:
            pass
        query = query.filter(or_(*conditions))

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


@router.get("/bookings/summary", response_model=BookingSummaryResponse)
def get_bookings_summary(
    db: Session = Depends(get_db),
    admin_user: dict = Depends(require_admin),
):
    """
    Retrieve aggregate statistics for admin dashboard metrics.
    Includes total bookings, breakdown by status, total revenue, and user counts.
    """
    # Total bookings
    total_bookings = db.query(func.count(Booking.booking_id)).scalar() or 0

    # Bookings by status
    status_counts = (
        db.query(Booking.status, func.count(Booking.booking_id))
        .group_by(Booking.status)
        .all()
    )
    bookings_by_status = {st: count for st, count in status_counts}

    # Total revenue (paid bookings)
    total_revenue = (
        db.query(func.sum(Booking.agreed_price))
        .filter(Booking.status == "paid")
        .scalar()
        or 0.0
    )

    # Users by type
    user_counts = (
        db.query(User.user_type, func.count(User.user_id))
        .group_by(User.user_type)
        .all()
    )
    total_users_by_type = {ut: count for ut, count in user_counts}

    return BookingSummaryResponse(
        total_bookings=total_bookings,
        bookings_by_status=bookings_by_status,
        total_revenue=float(total_revenue),
        total_users_by_type=total_users_by_type,
    )


@router.get("/bookings", response_model=AdminBookingListResponse)
def get_all_bookings(
    skip: int = Query(0, ge=0, description="Number of records to skip"),
    limit: int = Query(50, ge=1, le=100, description="Maximum number of records to return (max 100)"),
    status: Optional[str] = Query(
        None,
        description="Filter by booking status: pending, accepted, rejected, in_progress, completed, paid, cancelled",
    ),
    db: Session = Depends(get_db),
    admin_user: dict = Depends(require_admin),
):
    """
    Retrieve a paginated list of all bookings across the platform with joined client, provider, and profile details.
    Only accessible by users with user_type == 'admin'.
    """
    ClientUser = aliased(User, name="client_user")
    ProviderUser = aliased(User, name="provider_user")

    query = (
        db.query(
            Booking.booking_id,
            Booking.status,
            Booking.agreed_price,
            Booking.scheduled_time,
            Booking.completed_at,
            ClientUser.full_name.label("client_name"),
            ClientUser.phone_number.label("client_phone"),
            ProviderUser.full_name.label("provider_name"),
            ProviderUser.phone_number.label("provider_phone"),
            Profile.title.label("profile_title"),
        )
        .join(ClientUser, Booking.client_id == ClientUser.user_id)
        .join(ProviderUser, Booking.provider_id == ProviderUser.user_id)
        .join(Profile, Booking.profile_id == Profile.profile_id)
    )

    if status:
        query = query.filter(Booking.status == status.lower())

    total = query.count()
    results = query.order_by(Booking.scheduled_time.desc()).offset(skip).limit(limit).all()

    # Convert query results to list of dicts for Pydantic parsing
    bookings_list = [
        AdminBookingItem(
            booking_id=r.booking_id,
            status=r.status,
            agreed_price=r.agreed_price,
            scheduled_time=r.scheduled_time,
            completed_at=r.completed_at,
            client_name=r.client_name,
            client_phone=r.client_phone,
            provider_name=r.provider_name,
            provider_phone=r.provider_phone,
            profile_title=r.profile_title,
        )
        for r in results
    ]

    return AdminBookingListResponse(total=total, bookings=bookings_list)


@router.get("/providers", response_model=AdminProviderListResponse)
def get_all_providers(
    skip: int = Query(0, ge=0, description="Number of records to skip"),
    limit: int = Query(50, ge=1, le=100, description="Maximum number of records to return (max 100)"),
    category_id: Optional[uuid.UUID] = Query(None, description="Optional filter by category ID"),
    is_active: Optional[bool] = Query(None, description="Optional filter by profile active status"),
    sort_by: Optional[str] = Query("name", description="Sort order: 'name', 'rating_asc', or 'rating_desc'"),
    db: Session = Depends(get_db),
    admin_user: dict = Depends(require_admin),
):
    """
    Retrieve a paginated list of all provider profiles with joined user, category, and review rating details.
    Only accessible by users with user_type == 'admin'.
    """
    # Aggregated subquery for ratings per provider (matching on Review.reviewee_id == Profile.user_id)
    rating_subquery = (
        db.query(
            Review.reviewee_id.label("reviewee_id"),
            func.avg(Review.rating_stars).label("avg_rating"),
            func.count(Review.review_id).label("total_reviews"),
        )
        .group_by(Review.reviewee_id)
        .subquery()
    )

    avg_rating_col = func.coalesce(rating_subquery.c.avg_rating, 0.0)
    total_reviews_col = func.coalesce(rating_subquery.c.total_reviews, 0)

    query = (
        db.query(
            Profile.profile_id,
            Profile.user_id.label("provider_id"),
            User.full_name.label("provider_name"),
            User.phone_number.label("provider_phone"),
            Category.category_name,
            Profile.title,
            Profile.description,
            Profile.hourly_rate,
            Profile.fixed_rate,
            Profile.experience_years,
            Profile.is_active,
            avg_rating_col.label("average_rating"),
            total_reviews_col.label("total_reviews"),
        )
        .join(User, Profile.user_id == User.user_id)
        .join(Category, Profile.category_id == Category.category_id)
        .outerjoin(rating_subquery, Profile.user_id == rating_subquery.c.reviewee_id)
    )

    if category_id:
        query = query.filter(Profile.category_id == category_id)
    if is_active is not None:
        query = query.filter(Profile.is_active == is_active)

    total = query.count()

    if sort_by == "rating_desc":
        query = query.order_by(avg_rating_col.desc(), User.full_name.asc())
    elif sort_by == "rating_asc":
        query = query.order_by(avg_rating_col.asc(), User.full_name.asc())
    else:
        query = query.order_by(User.full_name.asc())

    results = query.offset(skip).limit(limit).all()

    providers_list = [
        AdminProviderItem(
            profile_id=r.profile_id,
            provider_id=r.provider_id,
            provider_name=r.provider_name,
            provider_phone=r.provider_phone,
            category_name=r.category_name,
            title=r.title,
            description=r.description,
            hourly_rate=r.hourly_rate,
            fixed_rate=r.fixed_rate,
            experience_years=r.experience_years,
            is_active=r.is_active,
            average_rating=round(float(r.average_rating), 1),
            total_reviews=int(r.total_reviews),
        )
        for r in results
    ]

    return AdminProviderListResponse(total=total, providers=providers_list)



@router.patch("/providers/{profile_id}/toggle-active", response_model=ProfileResponse)
def toggle_provider_active_status(
    profile_id: uuid.UUID,
    db: Session = Depends(get_db),
    admin_user: dict = Depends(require_admin),
):
    """
    Toggle the active status of a provider profile (activate / suspend listing).
    Only accessible by users with user_type == 'admin'.
    """
    profile = db.query(Profile).filter(Profile.profile_id == profile_id).first()
    if not profile:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Provider profile not found",
        )

    profile.is_active = not profile.is_active
    db.commit()
    db.refresh(profile)

    return profile
