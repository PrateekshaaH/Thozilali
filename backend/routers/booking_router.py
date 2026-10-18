import uuid
from datetime import datetime, timezone
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session, aliased
from sqlalchemy import or_

from database import get_db
from models import Booking, Profile, User, Category
from schemas import BookingCreate, BookingStatusUpdate, BookingResponse
from auth import get_current_user

router = APIRouter(prefix="/bookings", tags=["Booking Management"])


def _extract_address_and_notes(
    description: Optional[str],
    address: Optional[str],
    notes: Optional[str],
    profile_desc: Optional[str] = None,
):
    final_address = address
    final_notes = notes

    if description:
        if not final_address and "Address:" in description:
            lines = description.split("\n")
            for line in lines:
                if line.startswith("Address:"):
                    final_address = line.replace("Address:", "").strip()
                elif line.startswith("Notes:") and not final_notes:
                    final_notes = line.replace("Notes:", "").strip()

    if not final_notes:
        if description and not description.startswith("Address:"):
            final_notes = description
        elif profile_desc:
            final_notes = profile_desc

    final_description = description or (
        f"Address: {final_address}\nNotes: {final_notes}"
        if final_address or final_notes
        else (profile_desc or "")
    )

    return final_address, final_notes, final_description


def _enriched_booking_query(db: Session):
    ClientUser = aliased(User, name="client_user")
    ProviderUser = aliased(User, name="provider_user")

    return (
        db.query(
            Booking.booking_id,
            Booking.client_id,
            Booking.provider_id,
            Booking.profile_id,
            Booking.status,
            Booking.agreed_price,
            Booking.scheduled_time,
            Booking.completed_at,
            Booking.description,
            Booking.address,
            Booking.notes,
            ClientUser.full_name.label("client_name"),
            ProviderUser.full_name.label("provider_name"),
            Profile.title.label("profile_title"),
            Profile.description.label("profile_description"),
            Category.category_name.label("category_name"),
        )
        .join(ClientUser, Booking.client_id == ClientUser.user_id)
        .join(ProviderUser, Booking.provider_id == ProviderUser.user_id)
        .outerjoin(Profile, Booking.profile_id == Profile.profile_id)
        .outerjoin(Category, Profile.category_id == Category.category_id)
    )


def _row_to_booking_response(r) -> BookingResponse:
    addr, notes_val, desc = _extract_address_and_notes(
        description=r.description,
        address=r.address,
        notes=r.notes,
        profile_desc=r.profile_description,
    )
    return BookingResponse(
        booking_id=r.booking_id,
        client_id=r.client_id,
        provider_id=r.provider_id,
        profile_id=r.profile_id,
        status=r.status,
        agreed_price=r.agreed_price,
        scheduled_time=r.scheduled_time,
        completed_at=r.completed_at,
        provider_name=r.provider_name,
        customer_name=r.client_name,
        client_name=r.client_name,
        category_name=r.category_name or "",
        profile_title=r.profile_title or "",
        service_title=r.profile_title or "",
        description=desc,
        notes=notes_val,
        address=addr,
    )


@router.post("", response_model=BookingResponse, status_code=status.HTTP_201_CREATED)
def create_booking(
    payload: BookingCreate,
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user),
):
    """
    Create a new booking.
    The logged-in user is automatically assigned as the client_id.
    """
    client_uuid = uuid.UUID(current_user["user_id"])

    # Prevent user from booking themselves
    if client_uuid == payload.provider_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Clients cannot create bookings with themselves as provider",
        )

    # Validate provider user exists
    provider_user = db.query(User).filter(User.user_id == payload.provider_id).first()
    if not provider_user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Provider user not found",
        )

    # Validate that profile_id exists and belongs to provider_id
    profile = db.query(Profile).filter(Profile.profile_id == payload.profile_id).first()
    if not profile:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Provider profile not found",
        )

    if profile.user_id != payload.provider_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Profile ID does not belong to the specified provider",
        )

    addr, notes_val, desc = _extract_address_and_notes(
        description=payload.description,
        address=payload.address,
        notes=payload.notes,
        profile_desc=profile.description,
    )

    # Create booking record with initial status 'pending'
    new_booking = Booking(
        client_id=client_uuid,
        provider_id=payload.provider_id,
        profile_id=payload.profile_id,
        status="pending",
        agreed_price=payload.agreed_price,
        scheduled_time=payload.scheduled_time,
        description=desc,
        address=addr,
        notes=notes_val,
    )

    db.add(new_booking)
    db.commit()
    db.refresh(new_booking)

    created_row = _enriched_booking_query(db).filter(Booking.booking_id == new_booking.booking_id).first()
    if created_row:
        return _row_to_booking_response(created_row)

    return new_booking


@router.get("", response_model=List[BookingResponse])
@router.get("/me", response_model=List[BookingResponse])
def get_my_bookings(
    role: Optional[str] = Query(None, description="Filter by role: 'client' or 'provider'"),
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user),
):
    """
    Retrieve all bookings associated with the current user.
    Can be filtered by role ('client' or 'provider').
    """
    user_uuid = uuid.UUID(current_user["user_id"])
    query = _enriched_booking_query(db)

    if role == "client":
        query = query.filter(Booking.client_id == user_uuid)
    elif role == "provider":
        query = query.filter(Booking.provider_id == user_uuid)
    elif role is None:
        query = query.filter(
            or_(Booking.client_id == user_uuid, Booking.provider_id == user_uuid)
        )
    else:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Role parameter must be 'client' or 'provider'",
        )

    results = query.order_by(Booking.scheduled_time.desc()).all()
    return [_row_to_booking_response(r) for r in results]


@router.get("/{booking_id}", response_model=BookingResponse)
def get_booking_by_id(
    booking_id: uuid.UUID,
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user),
):
    """
    Retrieve details of a single booking.
    Only accessible by the client or provider involved in the booking.
    """
    user_uuid = uuid.UUID(current_user["user_id"])
    result = _enriched_booking_query(db).filter(Booking.booking_id == booking_id).first()

    if not result:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Booking not found",
        )

    if user_uuid != result.client_id and user_uuid != result.provider_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You do not have permission to view this booking",
        )

    return _row_to_booking_response(result)


@router.patch("/{booking_id}/status", response_model=BookingResponse)
def update_booking_status(
    booking_id: uuid.UUID,
    payload: BookingStatusUpdate,
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user),
):
    """
    Update booking status following strict workflow transition rules:
    - pending -> accepted / rejected (Provider only)
    - accepted -> in_progress (Provider only)
    - in_progress -> completed (Provider only, sets completed_at timestamp)
    - completed -> paid (Client only)
    """
    user_uuid = uuid.UUID(current_user["user_id"])
    booking = db.query(Booking).filter(Booking.booking_id == booking_id).first()

    if not booking:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Booking not found",
        )

    is_client = user_uuid == booking.client_id
    is_provider = user_uuid == booking.provider_id

    if not is_client and not is_provider:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You are not authorized to modify this booking",
        )

    target_status = payload.status.lower()
    current_status = booking.status.lower()

    # Define state transition logic and authority requirements
    if target_status in ("accepted", "rejected"):
        if not is_provider:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Only the service provider can change booking status to '{target_status}'",
            )
        if current_status != "pending":
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Cannot transition status from '{current_status}' to '{target_status}'. Booking must be in 'pending' status.",
            )

    elif target_status == "in_progress":
        if not is_provider:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Only the service provider can mark a booking as 'in_progress'",
            )
        if current_status != "accepted":
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Cannot transition status from '{current_status}' to 'in_progress'. Booking must be in 'accepted' status.",
            )

    elif target_status == "completed":
        if not is_provider:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Only the service provider can mark a booking as 'completed'",
            )
        if current_status != "in_progress":
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Cannot transition status from '{current_status}' to 'completed'. Booking must be in 'in_progress' status.",
            )
        # Set completed_at timestamp
        booking.completed_at = datetime.now(timezone.utc)

    elif target_status == "paid":
        if not is_client:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Only the client can mark a booking status as 'paid'",
            )
        if current_status != "completed":
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Cannot transition status from '{current_status}' to 'paid'. Booking must be in 'completed' status.",
            )

    elif target_status == "cancelled":
        if not is_client:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Only the client can cancel a booking",
            )
        if current_status != "pending":
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Cannot transition status from '{current_status}' to 'cancelled'. Booking must be in 'pending' status.",
            )

    else:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Invalid target status '{target_status}'. Valid statuses: accepted, rejected, in_progress, completed, paid, cancelled.",
        )

    # Update status and save
    booking.status = target_status
    db.commit()
    db.refresh(booking)

    result = _enriched_booking_query(db).filter(Booking.booking_id == booking_id).first()
    if result:
        return _row_to_booking_response(result)

    return booking

