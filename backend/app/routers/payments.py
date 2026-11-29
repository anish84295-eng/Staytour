from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.db import get_db
from app.models import Booking, User
from app.notify import booking_paid, release_booking
from app.payments import PROVIDERS
from app.routers.bookings import _load
from app.security import RateLimit, get_current_user

router = APIRouter(prefix="/payments", tags=["payments"])
pay_limit = RateLimit(limit=20, window=60)


class PayIn(BaseModel):
    provider: str = "test"
    card_number: str = Field(min_length=12, max_length=23)


@router.post("/{booking_id}/pay", dependencies=[Depends(pay_limit)])
def pay(booking_id: int, data: PayIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    booking = db.get(Booking, booking_id)
    if booking is None or booking.user_id != user.id:  # same answer for "missing" and "not yours"
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Booking not found.")
    if booking.status != "pending" or booking.payment_status != "unpaid":
        raise HTTPException(status.HTTP_409_CONFLICT, "This booking cannot be paid.")
    if booking.expires_at and booking.expires_at < datetime.now(timezone.utc):
        booking.status = "cancelled"
        release_booking(db, booking, reason="expired")
        db.commit()
        raise HTTPException(status.HTTP_410_GONE, "Payment time is over, the room was released. Please book again.")

    provider = PROVIDERS.get(data.provider)
    if provider is None:
        raise HTTPException(422, "Unknown payment method.")
    card = "".join(ch for ch in data.card_number if ch.isdigit())
    # The amount always comes from our database, never from the browser.
    result = provider.charge(card, booking.total_amount, booking.currency)
    if not result.ok:
        raise HTTPException(status.HTTP_402_PAYMENT_REQUIRED, result.message)

    booking.status = "confirmed"
    booking.payment_status = "paid"
    booking.payment_ref = result.ref
    booking.paid_at = datetime.now(timezone.utc)
    booking_paid(db, booking)
    db.commit()
    return _load(db, booking)
