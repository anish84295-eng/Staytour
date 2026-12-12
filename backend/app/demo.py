"""Keeps the demo bookings fresh.

Demo bookings are made relative to the day the seed ran, so after a few days they look old.
refresh_demo_dates() moves all of them forward by the same number of days. Because every demo
booking moves together, no two of them can start to overlap.
"""
from datetime import date

from sqlalchemy import func, select, text
from sqlalchemy.orm import Session

from app.models import AppMeta, Booking, User

ANCHOR_KEY = "demo_anchor_date"

# Visitors may edit name and phone on a demo account; the daily job puts these back.
DEMO_PROFILES = {
    "guest@staytour.demo": ("Demo Guest", "+919800000001"),
    "owner@staytour.demo": ("Demo Owner", "+919800000002"),
    "owner2@staytour.demo": ("Second Owner", "+919800000003"),
    "admin@staytour.demo": ("Demo Admin", "+919800000004"),
}


def reset_demo_profiles(db: Session) -> int:
    changed = 0
    for email, (name, phone) in DEMO_PROFILES.items():
        user = db.scalar(select(User).where(User.email == email))
        if user and (user.name != name or user.phone != phone):
            user.name, user.phone = name, phone
            changed += 1
    db.commit()
    return changed


def remember_seed_day(db: Session, day: date) -> None:
    row = db.get(AppMeta, ANCHOR_KEY)
    if row:
        row.value = day.isoformat()
    else:
        db.add(AppMeta(key=ANCHOR_KEY, value=day.isoformat()))


def refresh_demo_dates(db: Session, today: date | None = None) -> dict:
    today = today or date.today()
    row = db.get(AppMeta, ANCHOR_KEY)
    if row:
        anchor = date.fromisoformat(row.value)
    else:
        # Data seeded before this feature: the oldest demo stay started 21 days before the seed day.
        oldest = db.scalar(select(func.min(Booking.check_in)).where(Booking.is_seed.is_(True)))
        if oldest is None:
            return {"moved_days": 0, "bookings": 0}
        anchor = date.fromordinal(oldest.toordinal() + 21)
    delta = (today - anchor).days
    if delta <= 0:
        return {"moved_days": 0, "bookings": 0}

    # Two steps (far away first) so that rows never collide with each other while moving.
    far = 100_000
    for days in (far, delta - far):
        db.execute(
            text(
                "UPDATE bookings SET check_in = check_in + :d, check_out = check_out + :d, "
                "created_at = created_at + make_interval(days => :d), "
                "paid_at = paid_at + make_interval(days => :d) WHERE is_seed"
            ),
            {"d": days},
        )
    remember_seed_day(db, today)
    db.commit()
    count = db.scalar(select(func.count(Booking.id)).where(Booking.is_seed.is_(True)))
    return {"moved_days": delta, "bookings": count}
