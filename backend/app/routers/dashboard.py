from datetime import date, datetime, timedelta, timezone

from fastapi import APIRouter, Depends
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.db import get_db
from app.models import Booking, Review, RoomType, RoomUnit, Stay, User
from app.security import require_role
from app.services import expire_pending, to_usd

router = APIRouter(prefix="/dashboard", tags=["dashboard"])


@router.get("/summary")
def summary(user: User = Depends(require_role("owner", "admin")), db: Session = Depends(get_db)):
    today = date.today()
    expire_pending(db)

    stay_q = select(Stay).order_by(Stay.id)
    if user.role == "owner":
        stay_q = stay_q.where(Stay.owner_id == user.id)  # an owner only ever sees their own stays
    stays = db.scalars(stay_q).all()
    stay_ids = [s.id for s in stays]

    # Rooms sold today = rooms with an active booking that covers today.
    base = (
        select(Stay.id, func.count(RoomUnit.id).label("total"))
        .join(RoomType, RoomType.stay_id == Stay.id)
        .join(RoomUnit, RoomUnit.room_type_id == RoomType.id)
        .where(Stay.id.in_(stay_ids))
        .group_by(Stay.id)
    )
    totals = {sid: t for sid, t in db.execute(base).all()}
    sold_rows = db.execute(
        select(Stay.id, func.count(func.distinct(Booking.unit_id)))
        .join(RoomType, RoomType.stay_id == Stay.id)
        .join(RoomUnit, RoomUnit.room_type_id == RoomType.id)
        .join(Booking, Booking.unit_id == RoomUnit.id)
        .where(
            Stay.id.in_(stay_ids),
            Booking.status != "cancelled",
            Booking.check_in <= today,
            Booking.check_out > today,
        )
        .group_by(Stay.id)
    ).all()
    sold = {sid: n for sid, n in sold_rows}

    properties = [
        {
            "id": s.slug,
            "name": s.name,
            "total": totals.get(s.id, 0),
            "sold": sold.get(s.id, 0),
            "available": totals.get(s.id, 0) - sold.get(s.id, 0),
        }
        for s in stays
    ]
    rooms_total = sum(p["total"] for p in properties)
    rooms_sold = sum(p["sold"] for p in properties)

    # Revenue of the last 7 days = PAID bookings made on those days (unpaid, cancelled and refunded do not count).
    since = datetime.now(timezone.utc) - timedelta(days=7)
    recent = db.execute(
        select(Booking, Stay)
        .join(RoomUnit, Booking.unit_id == RoomUnit.id)
        .join(RoomType, RoomUnit.room_type_id == RoomType.id)
        .join(Stay, RoomType.stay_id == Stay.id)
        .where(Stay.id.in_(stay_ids), Booking.created_at >= since)
    ).all()
    by_day: dict[date, float] = {today - timedelta(days=i): 0.0 for i in range(6, -1, -1)}
    for b, _stay in recent:
        if b.status == "cancelled" or b.payment_status != "paid":
            continue
        d = b.created_at.astimezone(timezone.utc).date()
        if d in by_day:
            by_day[d] += to_usd(b.total_amount, b.currency)

    latest = db.execute(
        select(Booking, RoomType, Stay, User.phone)
        .outerjoin(User, Booking.user_id == User.id)
        .join(RoomUnit, Booking.unit_id == RoomUnit.id)
        .join(RoomType, RoomUnit.room_type_id == RoomType.id)
        .join(Stay, RoomType.stay_id == Stay.id)
        .where(Stay.id.in_(stay_ids))
        .order_by(Booking.created_at.desc(), Booking.id.desc())
        .limit(8)
    ).all()

    reviews = db.execute(
        select(Review, Stay)
        .join(Stay, Review.stay_id == Stay.id)
        .where(Stay.id.in_(stay_ids))
        .order_by(Review.created_at.desc())
        .limit(6)
    ).all()

    return {
        "role": user.role,
        "recent_reviews": [
            {"stay": s.name, "author": r.author_name, "rating": r.rating, "comment": r.comment,
             "created_at": r.created_at.isoformat()}
            for r, s in reviews
        ],
        "rooms_total": rooms_total,
        "rooms_sold": rooms_sold,
        "rooms_available": rooms_total - rooms_sold,
        "occupancy_pct": round(rooms_sold / rooms_total * 100) if rooms_total else 0,
        "revenue_7d_usd": round(sum(by_day.values())),
        "revenue_by_day": [{"day": d.strftime("%a"), "value": round(v)} for d, v in by_day.items()],
        "properties": properties,
        "total_users": db.scalar(select(func.count(User.id))) if user.role == "admin" else None,
        "recent_bookings": [
            {
                "code": b.code,
                "guest": b.guest_name,
                "guest_phone": phone,  # owners and admins need it for pickups and late check-in
                "stay": s.name,
                "check_in": b.check_in.isoformat(),
                "check_out": b.check_out.isoformat(),
                "amount": b.total_amount,
                "currency": b.currency,
                "status": b.status,
                "is_seed": b.is_seed,
                "payment_status": b.payment_status,
            }
            for b, _rt, s, phone in latest
        ],
    }
