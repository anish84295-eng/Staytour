from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.db import get_db
from app.models import Booking, User
from app.notify import booking_paid, release_booking
from app.payments import PROVIDERS, RazorpayError, razorpay
from app.routers.bookings import _load
from app.security import RateLimit, get_current_user

router = APIRouter(prefix="/payments", tags=["payments"])
pay_limit = RateLimit(limit=20, window=60)


class PayIn(BaseModel):
    provider: str = "test"
    card_number: str = Field(min_length=12, max_length=23)


class VerifyIn(BaseModel):
    razorpay_order_id: str = Field(max_length=60)
    razorpay_payment_id: str = Field(max_length=60)
    razorpay_signature: str = Field(max_length=200)


@router.get("/config")
def payment_config():
    gw = razorpay()
    return {"razorpay": gw.enabled, "razorpay_key_id": gw.key_id if gw.enabled else "", "razorpay_currency": gw.CURRENCY}


def _payable_booking(booking_id: int, user: User, db: Session) -> Booking:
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
    return booking


@router.post("/{booking_id}/razorpay/order", dependencies=[Depends(pay_limit)])
def razorpay_order(booking_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    gw = razorpay()
    if not gw.enabled:
        raise HTTPException(404, "Razorpay is not switched on.")
    booking = _payable_booking(booking_id, user, db)
    if booking.currency != gw.CURRENCY:
        raise HTTPException(422, f"Razorpay is used for {gw.CURRENCY} bookings only.")
    try:
        order_id = gw.create_order(booking.total_amount, booking.code)  # amount comes from our database
    except RazorpayError as exc:
        raise HTTPException(502, str(exc))
    booking.payment_ref = order_id
    db.commit()
    return {"order_id": order_id, "amount": booking.total_amount * 100, "currency": gw.CURRENCY, "key_id": gw.key_id}


@router.post("/{booking_id}/razorpay/verify", dependencies=[Depends(pay_limit)])
def razorpay_verify(booking_id: int, data: VerifyIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    gw = razorpay()
    if not gw.enabled:
        raise HTTPException(404, "Razorpay is not switched on.")
    booking = _payable_booking(booking_id, user, db)
    if booking.payment_ref != data.razorpay_order_id or not gw.signature_ok(
        data.razorpay_order_id, data.razorpay_payment_id, data.razorpay_signature
    ):
        raise HTTPException(status.HTTP_402_PAYMENT_REQUIRED, "The payment could not be verified.")
    booking.status = "confirmed"
    booking.payment_status = "paid"
    booking.payment_ref = data.razorpay_payment_id
    booking.paid_at = datetime.now(timezone.utc)
    booking_paid(db, booking)
    db.commit()
    return _load(db, booking)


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
