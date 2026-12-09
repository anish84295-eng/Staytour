from datetime import date

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.db import get_db
from app.models import Booking, RoomType, RoomUnit, Stay, User
from app.schemas import BookingIn
from app.security import get_current_user
from app.notify import release_booking
from app.payments import RazorpayError, razorpay
from app.services import book_room, booking_out, can_review, expire_pending

router = APIRouter(prefix="/bookings", tags=["bookings"])


def _load(db: Session, booking: Booking) -> dict:
    unit = db.get(RoomUnit, booking.unit_id)
    room = db.get(RoomType, unit.room_type_id)
    stay = db.get(Stay, room.stay_id)
    return booking_out(booking, room, stay, can_review(db, booking))


@router.post("", status_code=201)
def create_booking(data: BookingIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    booking = book_room(db, user, data.room_id, data.check_in, data.check_out, data.guests)
    return _load(db, booking)


@router.get("/me")
def my_bookings(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    expire_pending(db)
    rows = db.scalars(
        select(Booking).where(Booking.user_id == user.id).order_by(Booking.created_at.desc())
    ).all()
    return [_load(db, b) for b in rows]


@router.post("/{booking_id}/cancel")
def cancel_booking(booking_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    booking = db.get(Booking, booking_id)
    # Same message for "not found" and "not yours" so ids cannot be guessed.
    if booking is None or (booking.user_id != user.id and user.role != "admin"):
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Booking not found.")
    if booking.is_seed:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Demo bookings cannot be changed.")
    if booking.status == "cancelled":
        raise HTTPException(status.HTTP_409_CONFLICT, "This booking is already cancelled.")
    if booking.status != "pending" and booking.check_in <= date.today():
        raise HTTPException(status.HTTP_409_CONFLICT, "A stay that has started cannot be cancelled.")
    if booking.payment_status == "paid" and (booking.payment_ref or "").startswith("pay_"):
        try:  # a real Razorpay payment: ask Razorpay to give the money back first
            razorpay().refund(booking.payment_ref, booking.total_amount)
        except RazorpayError:
            raise HTTPException(status.HTTP_502_BAD_GATEWAY, "The refund did not go through. Please try again.")
    booking.status = "cancelled"
    if booking.payment_status == "paid":
        booking.payment_status = "refunded"  # the test provider refunds instantly
    release_booking(db, booking, reason="cancelled")
    db.commit()
    return _load(db, booking)
