import uuid
from sqlalchemy import (
    Column,
    String,
    Text,
    Float,
    Integer,
    Boolean,
    DateTime,
    ForeignKey,
    text,
    func,
)
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import relationship
from geoalchemy2 import Geography

from database import Base


class User(Base):
    __tablename__ = "users"

    user_id = Column(
        UUID(as_uuid=True),
        primary_key=True,
        server_default=text("gen_random_uuid()"),
    )
    full_name = Column(String, nullable=False)
    phone_number = Column(String, unique=True, nullable=False)
    email = Column(String, nullable=True)
    user_type = Column(String, nullable=False)  # 'customer', 'provider', 'admin'
    gps_location = Column(Geography("POINT", srid=4326), nullable=True)
    created_at = Column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )
    terms_accepted_at = Column(DateTime(timezone=True), nullable=True)
    terms_version = Column(String(20), nullable=True)

    # Relationships
    profiles = relationship("Profile", back_populates="user", cascade="all, delete-orphan")
    client_bookings = relationship(
        "Booking", foreign_keys="[Booking.client_id]", back_populates="client"
    )
    provider_bookings = relationship(
        "Booking", foreign_keys="[Booking.provider_id]", back_populates="provider"
    )
    sent_messages = relationship(
        "ChatMessage", foreign_keys="[ChatMessage.sender_id]", back_populates="sender"
    )
    received_messages = relationship(
        "ChatMessage", foreign_keys="[ChatMessage.receiver_id]", back_populates="receiver"
    )
    reviews_given = relationship(
        "Review", foreign_keys="[Review.reviewer_id]", back_populates="reviewer"
    )
    reviews_received = relationship(
        "Review", foreign_keys="[Review.reviewee_id]", back_populates="reviewee"
    )
    support_tickets = relationship(
        "SupportTicket", back_populates="user", cascade="all, delete-orphan"
    )


class Category(Base):
    __tablename__ = "categories"

    category_id = Column(
        UUID(as_uuid=True),
        primary_key=True,
        server_default=text("gen_random_uuid()"),
    )
    category_name = Column(String, nullable=False)
    category_type = Column(String, nullable=False)

    # Relationships
    profiles = relationship("Profile", back_populates="category")


class Profile(Base):
    __tablename__ = "profiles"

    profile_id = Column(
        UUID(as_uuid=True),
        primary_key=True,
        server_default=text("gen_random_uuid()"),
    )
    user_id = Column(
        UUID(as_uuid=True), ForeignKey("users.user_id", ondelete="CASCADE"), nullable=False
    )
    category_id = Column(
        UUID(as_uuid=True), ForeignKey("categories.category_id"), nullable=False
    )
    title = Column(String, nullable=False)
    description = Column(Text, nullable=False)
    hourly_rate = Column(Float, nullable=True)
    fixed_rate = Column(Float, nullable=True)
    experience_years = Column(Integer, nullable=False, default=0)
    is_active = Column(Boolean, nullable=False, default=True)

    # Relationships
    user = relationship("User", back_populates="profiles")
    category = relationship("Category", back_populates="profiles")
    bookings = relationship("Booking", back_populates="profile")


class Booking(Base):
    __tablename__ = "bookings"

    booking_id = Column(
        UUID(as_uuid=True),
        primary_key=True,
        server_default=text("gen_random_uuid()"),
    )
    client_id = Column(
        UUID(as_uuid=True), ForeignKey("users.user_id"), nullable=False
    )
    provider_id = Column(
        UUID(as_uuid=True), ForeignKey("users.user_id"), nullable=False
    )
    profile_id = Column(
        UUID(as_uuid=True), ForeignKey("profiles.profile_id"), nullable=False
    )
    status = Column(
        String, nullable=False, default="pending"
    )  # pending/accepted/in_progress/completed/paid
    agreed_price = Column(Float, nullable=False)
    scheduled_time = Column(DateTime(timezone=True), nullable=False)
    completed_at = Column(DateTime(timezone=True), nullable=True)
    description = Column(Text, nullable=True)
    address = Column(Text, nullable=True)
    notes = Column(Text, nullable=True)

    # Relationships
    client = relationship("User", foreign_keys=[client_id], back_populates="client_bookings")
    provider = relationship("User", foreign_keys=[provider_id], back_populates="provider_bookings")
    profile = relationship("Profile", back_populates="bookings")
    messages = relationship("ChatMessage", back_populates="booking", cascade="all, delete-orphan")
    reviews = relationship("Review", back_populates="booking", cascade="all, delete-orphan")


class ChatMessage(Base):
    __tablename__ = "chat_messages"

    message_id = Column(
        UUID(as_uuid=True),
        primary_key=True,
        server_default=text("gen_random_uuid()"),
    )
    booking_id = Column(
        UUID(as_uuid=True), ForeignKey("bookings.booking_id", ondelete="CASCADE"), nullable=False
    )
    sender_id = Column(
        UUID(as_uuid=True), ForeignKey("users.user_id"), nullable=False
    )
    receiver_id = Column(
        UUID(as_uuid=True), ForeignKey("users.user_id"), nullable=False
    )
    message_text = Column(Text, nullable=False)
    sent_at = Column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )

    # Relationships
    booking = relationship("Booking", back_populates="messages")
    sender = relationship("User", foreign_keys=[sender_id], back_populates="sent_messages")
    receiver = relationship("User", foreign_keys=[receiver_id], back_populates="received_messages")


class Review(Base):
    __tablename__ = "reviews"

    review_id = Column(
        UUID(as_uuid=True),
        primary_key=True,
        server_default=text("gen_random_uuid()"),
    )
    booking_id = Column(
        UUID(as_uuid=True), ForeignKey("bookings.booking_id", ondelete="CASCADE"), nullable=False
    )
    reviewer_id = Column(
        UUID(as_uuid=True), ForeignKey("users.user_id"), nullable=False
    )
    reviewee_id = Column(
        UUID(as_uuid=True), ForeignKey("users.user_id"), nullable=False
    )
    rating_stars = Column(Integer, nullable=False)  # 1-5
    comment_text = Column(Text, nullable=True)
    created_at = Column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )

    # Relationships
    booking = relationship("Booking", back_populates="reviews")
    reviewer = relationship("User", foreign_keys=[reviewer_id], back_populates="reviews_given")
    reviewee = relationship("User", foreign_keys=[reviewee_id], back_populates="reviews_received")


class SupportTicket(Base):
    __tablename__ = "support_tickets"

    id = Column(
        UUID(as_uuid=True),
        primary_key=True,
        default=uuid.uuid4,
        server_default=text("gen_random_uuid()"),
    )
    user_id = Column(
        UUID(as_uuid=True), ForeignKey("users.user_id", ondelete="CASCADE"), nullable=False
    )
    subject = Column(String, nullable=False)
    message = Column(Text, nullable=False)
    status = Column(String, nullable=False, default="open")  # 'open' or 'resolved'
    admin_reply = Column(Text, nullable=True)
    created_at = Column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )
    updated_at = Column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now(), nullable=False
    )

    # Relationships
    user = relationship("User", back_populates="support_tickets")


class CallLog(Base):
    __tablename__ = "call_logs"

    id = Column(
        UUID(as_uuid=True),
        primary_key=True,
        default=uuid.uuid4,
        server_default=text("gen_random_uuid()"),
    )
    booking_id = Column(
        UUID(as_uuid=True), ForeignKey("bookings.booking_id", ondelete="CASCADE"), nullable=False
    )
    caller_user_id = Column(
        UUID(as_uuid=True), ForeignKey("users.user_id", ondelete="CASCADE"), nullable=False
    )
    receiver_user_id = Column(
        UUID(as_uuid=True), ForeignKey("users.user_id", ondelete="CASCADE"), nullable=False
    )
    twilio_call_sid = Column(String(64), nullable=True)
    status = Column(String(32), nullable=False, default="initiated")
    duration_seconds = Column(Integer, nullable=True)
    created_at = Column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )
    ended_at = Column(DateTime(timezone=True), nullable=True)

    # Relationships
    booking = relationship("Booking", backref="call_logs")
    caller = relationship("User", foreign_keys=[caller_user_id], backref="calls_made")
    receiver = relationship("User", foreign_keys=[receiver_user_id], backref="calls_received")

