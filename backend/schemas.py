from uuid import UUID
from datetime import datetime
from typing import Optional, List, Dict
from pydantic import BaseModel, Field, ConfigDict


class UserSignup(BaseModel):
    full_name: str = Field(..., min_length=1, description="Full name of the user")
    phone_number: str = Field(..., description="Phone number of the user")
    user_type: str = Field(..., description="User role: customer, provider, or admin")


class OTPRequest(BaseModel):
    phone_number: str = Field(..., description="Phone number of the user")


class OTPVerify(BaseModel):
    phone_number: str = Field(..., description="Phone number of the user")
    otp_code: str = Field(..., min_length=6, max_length=6, description="6-digit OTP code")


class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user_id: UUID
    user_type: str


class OTPResponse(BaseModel):
    message: str
    phone_number: str
    otp_code: Optional[str] = None  # Included for development/testing


# Category Schemas
class CategoryCreate(BaseModel):
    category_name: str = Field(..., min_length=1, description="Category name")
    category_type: str = Field(..., min_length=1, description="Category type/sector")


class CategoryUpdate(BaseModel):
    category_name: Optional[str] = Field(None, min_length=1, description="Category name")
    category_type: Optional[str] = Field(None, min_length=1, description="Category type/sector")


class CategoryResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    category_id: UUID
    category_name: str
    category_type: str


# Booking Schemas
class BookingCreate(BaseModel):
    provider_id: UUID
    profile_id: UUID
    agreed_price: float = Field(..., gt=0, description="Agreed service price")
    scheduled_time: datetime
    description: Optional[str] = None


class BookingStatusUpdate(BaseModel):
    status: str = Field(..., description="Status: accepted, rejected, in_progress, completed, paid, or cancelled")


class BookingResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    booking_id: UUID
    client_id: UUID
    provider_id: UUID
    profile_id: UUID
    status: str
    agreed_price: float
    scheduled_time: datetime
    completed_at: Optional[datetime] = None


# Admin Schemas
class ProfileResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    profile_id: UUID
    user_id: UUID
    category_id: UUID
    title: str
    description: str
    hourly_rate: Optional[float] = None
    fixed_rate: Optional[float] = None
    experience_years: int
    is_active: bool


class UserListItem(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    user_id: UUID
    full_name: str
    phone_number: str
    email: Optional[str] = None
    user_type: str
    created_at: datetime


class UserListResponse(BaseModel):
    total: int
    users: List[UserListItem]


class UserDetail(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    user_id: UUID
    full_name: str
    phone_number: str
    email: Optional[str] = None
    user_type: str
    created_at: datetime
    profiles: List[ProfileResponse] = []


class AdminBookingItem(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    booking_id: UUID
    status: str
    agreed_price: float
    scheduled_time: datetime
    completed_at: Optional[datetime] = None
    client_name: str
    client_phone: str
    provider_name: str
    provider_phone: str
    profile_title: str


class AdminBookingListResponse(BaseModel):
    total: int
    bookings: List[AdminBookingItem]


class BookingSummaryResponse(BaseModel):
    total_bookings: int
    bookings_by_status: Dict[str, int]
    total_revenue: float
    total_users_by_type: Dict[str, int]


class AdminProviderItem(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    profile_id: UUID
    provider_id: UUID
    provider_name: str
    provider_phone: str
    category_name: str
    title: str
    description: str
    hourly_rate: Optional[float] = None
    fixed_rate: Optional[float] = None
    experience_years: int
    is_active: bool
    average_rating: float = 0.0
    total_reviews: int = 0



class AdminProviderListResponse(BaseModel):
    total: int
    providers: List[AdminProviderItem]


# Review Schemas
class ReviewCreate(BaseModel):
    rating_stars: int = Field(..., ge=1, le=5, description="Rating from 1 to 5 stars")
    comment_text: Optional[str] = Field(None, description="Optional review comment")


class ReviewResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    review_id: UUID
    booking_id: UUID
    reviewer_id: UUID
    reviewee_id: UUID
    rating_stars: int
    comment_text: Optional[str] = None
    created_at: datetime
    reviewer_name: str


class ProviderReviewListResponse(BaseModel):
    total: int
    average_rating: float
    reviews: List[ReviewResponse]


class ProviderRatingSummary(BaseModel):
    profile_id: UUID
    average_rating: float
    total_reviews: int
