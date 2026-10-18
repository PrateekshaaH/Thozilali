import uuid
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session
from sqlalchemy import func

from database import get_db
from models import User, Profile, Category, Review
from schemas import (
    PublicProviderItem,
    PublicProviderListResponse,
    CategorySimple,
    ProfileResponse,
    ProfileCreate,
    ProfileUpdate,
)
from auth import get_current_user

router = APIRouter(prefix="/providers", tags=["Providers Management"])


@router.get("", response_model=PublicProviderListResponse)
@router.get("/", response_model=PublicProviderListResponse, include_in_schema=False)
def get_public_providers(
    page: int = Query(1, ge=1, description="Page number (starting from 1)"),
    page_size: int = Query(10, ge=1, le=100, description="Records per page (max 100)"),
    category_id: Optional[uuid.UUID] = Query(None, description="Filter by category ID"),
    q: Optional[str] = Query(None, description="Search term for provider name or title"),
    sort_by: Optional[str] = Query("rating_desc", description="Sort order: 'rating_desc', 'rating_asc', or 'newest'"),
    db: Session = Depends(get_db),
):
    """
    Public endpoint to retrieve a paginated list of active provider profiles.
    Includes aggregated review metrics (avg rating & review count) without N+1 queries.
    """
    # Aggregated subquery for ratings per provider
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
            User.full_name.label("user_name"),
            Category.category_id,
            Category.category_name,
            Profile.title,
            Profile.description.label("bio"),
            Profile.hourly_rate,
            Profile.fixed_rate,
            Profile.experience_years,
            Profile.is_active,
            avg_rating_col.label("avg_rating"),
            total_reviews_col.label("review_count"),
        )
        .join(User, Profile.user_id == User.user_id)
        .join(Category, Profile.category_id == Category.category_id)
        .outerjoin(rating_subquery, Profile.user_id == rating_subquery.c.reviewee_id)
        .filter(Profile.is_active == True)
    )

    if category_id:
        query = query.filter(Profile.category_id == category_id)

    if q:
        search_pattern = f"%{q.strip()}%"
        query = query.filter(
            (User.full_name.ilike(search_pattern)) | (Profile.title.ilike(search_pattern))
        )

    total = query.count()

    if sort_by == "rating_asc":
        query = query.order_by(avg_rating_col.asc(), User.full_name.asc())
    elif sort_by == "newest":
        query = query.order_by(User.created_at.desc())
    else:  # rating_desc
        query = query.order_by(avg_rating_col.desc(), User.full_name.asc())

    skip = (page - 1) * page_size
    results = query.offset(skip).limit(page_size).all()

    providers_list = [
        PublicProviderItem(
            profile_id=r.profile_id,
            provider_id=r.provider_id,
            user_name=r.user_name,
            category=CategorySimple(
                category_id=r.category_id,
                category_name=r.category_name,
            ),
            title=r.title,
            bio=r.bio,
            hourly_rate=r.hourly_rate,
            fixed_rate=r.fixed_rate,
            experience_years=r.experience_years,
            is_active=r.is_active,
            avg_rating=round(float(r.avg_rating), 1),
            review_count=int(r.review_count),
        )
        for r in results
    ]

    return PublicProviderListResponse(
        total=total,
        page=page,
        page_size=page_size,
        providers=providers_list,
    )


# Provider Self Management Static Routes (Declared BEFORE /{profile_id} to avoid route shadowing)
@router.get("/me/profiles", response_model=List[ProfileResponse])
def get_my_profiles(
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user),
):
    """
    List all service profiles belonging to the authenticated provider.
    Accessible only by users with user_type == 'provider'.
    """
    if current_user.get("user_type") != "provider":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only service providers can access their profiles",
        )

    user_uuid = uuid.UUID(current_user["user_id"])
    profiles = db.query(Profile).filter(Profile.user_id == user_uuid).all()
    return profiles


@router.post("/me/profiles", response_model=ProfileResponse, status_code=status.HTTP_201_CREATED)
def create_my_profile(
    payload: ProfileCreate,
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user),
):
    """
    Create a new service profile for the authenticated provider.
    Accessible only by users with user_type == 'provider'.
    """
    if current_user.get("user_type") != "provider":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only service providers can create profiles",
        )

    category = db.query(Category).filter(Category.category_id == payload.category_id).first()
    if not category:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Category not found",
        )

    user_uuid = uuid.UUID(current_user["user_id"])

    # Prevent duplicate profiles for the same user and category
    existing_profile = (
        db.query(Profile)
        .filter(
            Profile.user_id == user_uuid,
            Profile.category_id == payload.category_id,
        )
        .first()
    )
    if existing_profile:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="A profile for this category already exists for this provider",
        )

    description_text = payload.bio or payload.description or ""

    new_profile = Profile(
        user_id=user_uuid,
        category_id=payload.category_id,
        title=payload.title,
        description=description_text,
        hourly_rate=payload.hourly_rate,
        fixed_rate=payload.fixed_rate,
        experience_years=payload.experience_years,
        is_active=payload.is_active if payload.is_active is not None else True,
    )
    db.add(new_profile)
    db.commit()
    db.refresh(new_profile)

    return new_profile


@router.put("/me/profiles/{profile_id}", response_model=ProfileResponse)
def update_my_profile(
    profile_id: uuid.UUID,
    payload: ProfileUpdate,
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user),
):
    """
    Update an existing service profile owned by the authenticated provider.
    Accessible only by users with user_type == 'provider'.
    """
    if current_user.get("user_type") != "provider":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only service providers can update profiles",
        )

    user_uuid = uuid.UUID(current_user["user_id"])
    profile = db.query(Profile).filter(Profile.profile_id == profile_id).first()

    if not profile:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Profile not found",
        )

    if profile.user_id != user_uuid:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You do not own this profile",
        )

    if payload.category_id is not None:
        category = db.query(Category).filter(Category.category_id == payload.category_id).first()
        if not category:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Category not found",
            )
        profile.category_id = payload.category_id

    if payload.title is not None:
        profile.title = payload.title

    if payload.bio is not None or payload.description is not None:
        profile.description = payload.bio or payload.description or profile.description

    if payload.hourly_rate is not None:
        profile.hourly_rate = payload.hourly_rate

    if payload.fixed_rate is not None:
        profile.fixed_rate = payload.fixed_rate

    if payload.experience_years is not None:
        profile.experience_years = payload.experience_years

    if payload.is_active is not None:
        profile.is_active = payload.is_active

    db.commit()
    db.refresh(profile)

    return profile


# Parameterized Public Route (Declared after /me/ static routes)
@router.get("/{profile_id}", response_model=PublicProviderItem)
def get_public_provider_detail(
    profile_id: uuid.UUID,
    db: Session = Depends(get_db),
):
    """
    Public endpoint to retrieve details for a single active provider profile by ID.
    """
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

    result = (
        db.query(
            Profile.profile_id,
            Profile.user_id.label("provider_id"),
            User.full_name.label("user_name"),
            Category.category_id,
            Category.category_name,
            Profile.title,
            Profile.description.label("bio"),
            Profile.hourly_rate,
            Profile.fixed_rate,
            Profile.experience_years,
            Profile.is_active,
            avg_rating_col.label("avg_rating"),
            total_reviews_col.label("review_count"),
        )
        .join(User, Profile.user_id == User.user_id)
        .join(Category, Profile.category_id == Category.category_id)
        .outerjoin(rating_subquery, Profile.user_id == rating_subquery.c.reviewee_id)
        .filter(Profile.profile_id == profile_id, Profile.is_active == True)
        .first()
    )

    if not result:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Provider profile not found",
        )

    return PublicProviderItem(
        profile_id=result.profile_id,
        provider_id=result.provider_id,
        user_name=result.user_name,
        category=CategorySimple(
            category_id=result.category_id,
            category_name=result.category_name,
        ),
        title=result.title,
        bio=result.bio,
        hourly_rate=result.hourly_rate,
        fixed_rate=result.fixed_rate,
        experience_years=result.experience_years,
        is_active=result.is_active,
        avg_rating=round(float(result.avg_rating), 1),
        review_count=int(result.review_count),
    )
