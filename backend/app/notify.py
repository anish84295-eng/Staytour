"""Notifications and the waitlist.

These helpers only add rows. The caller commits, so a notification is saved together with
the change that caused it.
"""
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models import Booking, Notification, RoomType, RoomUnit, Stay, WaitlistEntry
from app.services_fmt import money, short_range


def notify(db: Session, user_id: int, kind: str, title: str, body: str = "", link: str | None = None) -> None:
    db.add(Notification(user_id=user_id, kind=kind, title=title[:150], body=body[:400], link=link))


def booking_context(db: Session, b: Booking) -> tuple[RoomType, Stay]:
    unit = db.get(RoomUnit, b.unit_id)
    room = db.get(RoomType, unit.room_type_id)
    return room, db.get(Stay, room.stay_id)


def notify_waitlist(db: Session, room_type_id: int) -> None:
    """A room was freed. Tell waiting guests, oldest first, one guest for each free room."""
    from datetime import date

    room = db.get(RoomType, room_type_id)
    stay = db.get(Stay, room.stay_id)
    waiting = db.scalars(
        select(WaitlistEntry)
        .where(WaitlistEntry.room_type_id == room_type_id, WaitlistEntry.status == "waiting",
               WaitlistEntry.check_in >= date.today())
        .order_by(WaitlistEntry.created_at, WaitlistEntry.id)
    ).all()
    promised = 0  # free rooms already promised to an earlier guest in this loop
    for entry in waiting:
        busy = select(Booking.unit_id).where(
            Booking.status != "cancelled", Booking.check_in < entry.check_out, Booking.check_out > entry.check_in
        )
        free = db.scalar(
            select(func.count(RoomUnit.id)).where(RoomUnit.room_type_id == room_type_id, RoomUnit.id.not_in(busy))
        )
        if free - promised <= 0:
            continue
        promised += 1
        entry.status = "notified"
        notify(
            db, entry.user_id, "waitlist", "A room is free!",
            f"{room.name} at {stay.name} is available for {short_range(entry.check_in, entry.check_out)}. "
            "Book it before someone else does.",
            f"/stays/{stay.slug}?checkIn={entry.check_in.isoformat()}&checkOut={entry.check_out.isoformat()}",
        )


def release_booking(db: Session, b: Booking, *, reason: str) -> None:
    """Tell everyone concerned that a booking was cancelled, and wake the waitlist."""
    room, stay = booking_context(db, b)
    if b.user_id:
        if reason == "expired":
            notify(db, b.user_id, "cancelled", "Payment time ran out",
                   f"{b.code} at {stay.name} was released because it was not paid in time.", "/bookings")
        else:
            refund = " Your payment was refunded." if b.payment_status == "refunded" else ""
            notify(db, b.user_id, "cancelled", "Booking cancelled", f"{b.code} at {stay.name} was cancelled.{refund}", "/bookings")
    if reason != "expired" and b.payment_status in ("paid", "refunded"):
        notify(db, stay.owner_id, "owner", "Booking cancelled",
               f"{b.code}, {room.name}, {short_range(b.check_in, b.check_out)} was cancelled by the guest.", "/dashboard")
    db.flush()
    notify_waitlist(db, room.id)


def booking_paid(db: Session, b: Booking) -> None:
    room, stay = booking_context(db, b)
    when = short_range(b.check_in, b.check_out)
    notify(db, b.user_id, "booking", "Booking confirmed",
           f"{b.code}: {room.name} at {stay.name}, {when}. Paid {money(b.total_amount, b.currency)}.", "/bookings")
    notify(db, stay.owner_id, "owner", "New booking",
           f"{b.code}: {room.name}, {when}, {money(b.total_amount, b.currency)} from {b.guest_name}.", "/dashboard")
