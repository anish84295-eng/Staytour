from datetime import date, datetime, timedelta, timezone

from fastapi import HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.models import Booking, Review, RoomType, RoomUnit, Stay, User

MAX_NIGHTS = 30
HOLD_MINUTES = 15  # an unpaid booking keeps the room for this long

# Fixed demo exchange rates, only used to show revenue as one number on the dashboard.
USD_RATES = {"USD": 1.0, "INR": 0.012, "GBP": 1.27, "AED": 0.272, "JPY": 0.0067, "EUR": 1.08}


def to_usd(amount: int, currency: str) -> float:
    return amount * USD_RATES.get(currency, 1.0)


def expire_pending(db: Session) -> None:
    """Cancel unpaid bookings whose payment time is over, so their rooms become free again."""
    from app.notify import release_booking  # imported here to avoid a circular import

    expired = db.scalars(
        select(Booking).where(
            Booking.status == "pending", Booking.expires_at.is_not(None), Booking.expires_at < datetime.now(timezone.utc)
        )
    ).all()
    for b in expired:
        b.status = "cancelled"
    db.flush()
    for b in expired:
        release_booking(db, b, reason="expired")
    db.commit()


def availability(db: Session, room_type_ids: list[int], start: date, end: date) -> dict[int, tuple[int, int]]:
    """For each room type return (total rooms, rooms free for the whole stay start..end)."""
    if not room_type_ids:
        return {}
    expire_pending(db)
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

    expire_pending(db)
    room = db.get(RoomType, room_type_id)
    if room is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Room not found.")
    stay = db.get(Stay, room.stay_id)
    if not stay.is_active:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Room not found.")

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
            status="pending",  # becomes "confirmed" once the payment succeeds
            payment_status="unpaid",
            expires_at=datetime.now(timezone.utc) + timedelta(minutes=HOLD_MINUTES),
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


def can_review(db: Session, b: Booking) -> bool:
    """A paid booking can be reviewed once the stay has started, one review per booking."""
    if b.user_id is None or b.payment_status != "paid" or b.status not in ("confirmed", "checked_in", "completed"):
        return False
    if b.check_in > date.today():
        return False
    return db.scalar(select(func.count(Review.id)).where(Review.booking_id == b.id)) == 0


def booking_out(b: Booking, room: RoomType, stay: Stay, reviewable: bool = False) -> dict:
    return {
        "can_review": reviewable,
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
        "payment_status": b.payment_status,
        "expires_at": b.expires_at.isoformat() if b.expires_at else None,
        "created_at": b.created_at.isoformat(),
    }


def default_range() -> tuple[date, date]:
    today = date.today()
    return today, today + timedelta(days=1)
