from datetime import date, timedelta

from fastapi import HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.models import Booking, RoomType, RoomUnit, Stay, User

MAX_NIGHTS = 30

# Fixed demo exchange rates, only used to show revenue as one number on the dashboard.
USD_RATES = {"USD": 1.0, "INR": 0.012, "GBP": 1.27, "AED": 0.272, "JPY": 0.0067, "EUR": 1.08}


def to_usd(amount: int, currency: str) -> float:
    return amount * USD_RATES.get(currency, 1.0)


def availability(db: Session, room_type_ids: list[int], start: date, end: date) -> dict[int, tuple[int, int]]:
    """For each room type return (total rooms, rooms free for the whole stay start..end)."""
    if not room_type_ids:
        return {}
    busy = select(Booking.unit_id).where(
        Booking.status != "cancelled",
        Booking.check_in < end,
        Booking.check_out > start,
    )
    rows = db.execute(
        select(
            RoomUnit.room_type_id,
            func.count(RoomUnit.id),
            func.count(RoomUnit.id).filter(RoomUnit.id.not_in(busy)),
        )
        .where(RoomUnit.room_type_id.in_(room_type_ids))
        .group_by(RoomUnit.room_type_id)
    ).all()
    return {rt: (total, free) for rt, total, free in rows}


def book_room(db: Session, user: User, room_type_id: int, check_in: date, check_out: date, guests: int) -> Booking:
    """Create a booking for the first free room of this type.

    Safe when many people book at the same time: the database refuses overlapping bookings
    for one room (exclusion constraint), and we simply try the next free room.
    """
    today = date.today()
    if check_in < today:
        raise HTTPException(422, "Check-in cannot be in the past.")
    nights = (check_out - check_in).days
    if nights < 1:
        raise HTTPException(422, "Check-out must be after check-in.")
    if nights > MAX_NIGHTS:
        raise HTTPException(422, f"You can book at most {MAX_NIGHTS} nights.")

    room = db.get(RoomType, room_type_id)
    if room is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Room not found.")
    stay = db.get(Stay, room.stay_id)

    busy = select(Booking.unit_id).where(
        Booking.status != "cancelled",
        Booking.check_in < check_out,
        Booking.check_out > check_in,
    )
    free_units = db.scalars(
        select(RoomUnit.id)
        .where(RoomUnit.room_type_id == room_type_id, RoomUnit.id.not_in(busy))
        .order_by(RoomUnit.id)
    ).all()

    for unit_id in free_units:
        booking = Booking(
            user_id=user.id,
            unit_id=unit_id,
            guest_name=user.name,
            check_in=check_in,
            check_out=check_out,
            guests=guests,
            status="confirmed",
            total_amount=room.price * nights,
            currency=stay.currency,
            is_seed=False,
        )
        try:
            with db.begin_nested():  # savepoint: a clash only undoes this one insert
                db.add(booking)
                db.flush()
        except IntegrityError:
            continue  # someone else just took this room, try the next one
        db.commit()
        return booking

    raise HTTPException(status.HTTP_409_CONFLICT, "Sorry, no rooms of this type are free on these dates.")


def booking_out(b: Booking, room: RoomType, stay: Stay) -> dict:
    return {
        "id": b.id,
        "code": b.code,
        "stay_id": stay.slug,
        "stay_name": stay.name,
        "room_name": room.name,
        "guest_name": b.guest_name,
        "check_in": b.check_in.isoformat(),
        "check_out": b.check_out.isoformat(),
        "nights": (b.check_out - b.check_in).days,
        "guests": b.guests,
        "total_amount": b.total_amount,
        "currency": b.currency,
        "status": b.status,
        "is_seed": b.is_seed,
        "created_at": b.created_at.isoformat(),
    }


def default_range() -> tuple[date, date]:
    today = date.today()
    return today, today + timedelta(days=1)
