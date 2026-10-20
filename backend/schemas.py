import re
from uuid import UUID
from datetime import datetime
from typing import Optional, List, Dict
from pydantic import BaseModel, Field, ConfigDict, field_validator


class UserSignup(BaseModel):
    full_name: str = Field(..., min_length=1, description="Full name of the user")
    phone_number: str = Field(..., description="Phone number of the user")
    email: str = Field(..., description="Email address of the user")
    user_type: str = Field(..., description="User role: customer, provider, or admin")
    accepted_terms: Optional[bool] = Field(None, description="Terms of Service and Privacy Policy acceptance")

    @field_validator("email")
    @classmethod
    def validate_email(cls, v: str) -> str:
        if not v or not isinstance(v, str):
            raise ValueError("Email is required")
        v = v.strip().lower()
        if not re.match(r"^[^@\s]+@[^@\s]+\.[^@\s]+$", v):
            raise ValueError("Invalid email format")
        return v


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
    full_name: Optional[str] = None


class OTPResponse(BaseModel):
    message: str
    phone_number: str
    otp_code: Optional[str] = None  # Included for development/testing
    delivery: str = "dev"  # "email" or "dev"
    masked_email: Optional[str] = None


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
    address: Optional[str] = None
    notes: Optional[str] = None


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

    # Enriched booking details
    provider_name: Optional[str] = None
    customer_name: Optional[str] = None
    client_name: Optional[str] = None
    category_name: Optional[str] = None
    profile_title: Optional[str] = None
    service_title: Optional[str] = None
    description: Optional[str] = None
    notes: Optional[str] = None
    address: Optional[str] = None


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


class MyReviewItem(BaseModel):
    """Provider-facing review row — no reviewer contact identifiers."""

    review_id: UUID
    rating_stars: int
    comment_text: Optional[str] = None
    created_at: datetime
    reviewer_first_name: str
    service_title: Optional[str] = None


class MyReviewsResponse(BaseModel):
    total: int
    average_rating: float
    reviews: List[MyReviewItem]


class ProviderRatingSummary(BaseModel):
    profile_id: UUID
    average_rating: float
    total_reviews: int


# Public & Provider Profile Schemas
class CategorySimple(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    category_id: UUID
    category_name: str


class PublicProviderItem(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    profile_id: UUID
    provider_id: UUID
    user_name: str
    category: CategorySimple
    title: str
    bio: Optional[str] = None
    hourly_rate: Optional[float] = None
    fixed_rate: Optional[float] = None
    experience_years: int = 0
    is_active: bool
    avg_rating: float = 0.0
    review_count: int = 0


class PublicProviderListResponse(BaseModel):
    total: int
    page: int
    page_size: int
    providers: List[PublicProviderItem]


class ProfileCreate(BaseModel):
    category_id: UUID
    title: str = Field(..., min_length=1, description="Profile title")
    bio: Optional[str] = Field(None, description="Profile description / bio")
    description: Optional[str] = Field(None, description="Alternative field name for description")
    hourly_rate: Optional[float] = Field(None, ge=0)
    fixed_rate: Optional[float] = Field(None, ge=0)
    experience_years: int = Field(0, ge=0)
    is_active: Optional[bool] = True


class ProfileUpdate(BaseModel):
    category_id: Optional[UUID] = None
    title: Optional[str] = Field(None, min_length=1)
    bio: Optional[str] = None
    description: Optional[str] = None
    hourly_rate: Optional[float] = Field(None, ge=0)
    fixed_rate: Optional[float] = Field(None, ge=0)
    experience_years: Optional[int] = Field(None, ge=0)
    is_active: Optional[bool] = None


# Support Schemas
class SupportChatMessage(BaseModel):
    role: str = Field(..., description="Role: 'user' or 'assistant'")
    content: str = Field(..., min_length=1, max_length=1000, description="Message text (max 1000 chars)")


class SupportChatRequest(BaseModel):
    messages: List[SupportChatMessage] = Field(..., min_length=1, description="Conversation messages")


class SupportChatResponse(BaseModel):
    reply: str
    suggest_human: bool


class TicketCreate(BaseModel):
    subject: str = Field(..., min_length=1, max_length=200, description="Ticket subject (max 200 chars)")
    message: str = Field(..., min_length=1, max_length=1000, description="Ticket description (max 1000 chars)")


class TicketResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    user_id: UUID
    subject: str
    message: str
    status: str
    admin_reply: Optional[str] = None
    created_at: datetime
    updated_at: datetime


class AdminTicketItem(BaseModel):
    id: UUID
    user_id: UUID
    user_name: str
    user_type: str
    subject: str
    message: str
    status: str
    admin_reply: Optional[str] = None
    created_at: datetime
    updated_at: datetime


class AdminTicketListResponse(BaseModel):
    total: int
    page: int
    page_size: int
    tickets: List[AdminTicketItem]


class AdminTicketUpdate(BaseModel):
    admin_reply: Optional[str] = Field(None, max_length=2000, description="Admin reply to ticket")
    status: Optional[str] = Field(None, description="Status: 'open' or 'resolved'")


# Call Schemas
class CallStartRequest(BaseModel):
    booking_id: UUID


class CallStartResponse(BaseModel):
    call_id: UUID
    status: str
    message: str


class CallConfigResponse(BaseModel):
    enabled: bool


class CallLogItem(BaseModel):
    id: UUID
    booking_id: UUID
    caller_id: UUID
    caller_name: Optional[str] = None
    caller_phone: Optional[str] = None
    receiver_id: UUID
    receiver_name: Optional[str] = None
    receiver_phone: Optional[str] = None
    twilio_call_sid: Optional[str] = None
    status: str
    duration_seconds: Optional[int] = None
    created_at: datetime
    ended_at: Optional[datetime] = None


class CallLogListResponse(BaseModel):
    items: List[CallLogItem]
    total: int
    page: int
    limit: int
    pages: int


# Twilio Number Verification Schemas (Trial Accounts)
class TwilioVerifiedNumberItem(BaseModel):
    sid: str
    phone_number: str
    friendly_name: Optional[str] = None
    date_created: Optional[str] = None


class TwilioVerifiedNumberListResponse(BaseModel):
    items: List[TwilioVerifiedNumberItem]
    total: int


class TwilioVerifyRequest(BaseModel):
    phone_number: str = Field(..., min_length=10, max_length=20, description="10-digit or E.164 phone number")


class TwilioVerifyResponse(BaseModel):
    phone_number: str
    status: str
    message: str
    validation_code: Optional[str] = None


class TwilioStatusResponse(BaseModel):
    phone_number: str
    verified: bool


