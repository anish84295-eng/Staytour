from datetime import date

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.db import get_db
from app.models import Booking, RoomType, RoomUnit, Stay, User, WaitlistEntry
from app.schemas import WaitlistIn
from app.security import RateLimit, get_current_user
from app.services import MAX_NIGHTS, expire_pending

router = APIRouter(prefix="/waitlist", tags=["waitlist"])
join_limit = RateLimit(limit=10, window=60)


def _out(db: Session, w: WaitlistEntry) -> dict:
    room = db.get(RoomType, w.room_type_id)
    stay = db.get(Stay, room.stay_id)
    return {"id": w.id, "stay_id": stay.slug, "stay_name": stay.name, "room_name": room.name,
            "check_in": w.check_in.isoformat(), "check_out": w.check_out.isoformat(), "status": w.status}


@router.post("", status_code=201, dependencies=[Depends(join_limit)])
def join(data: WaitlistIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    nights = (data.check_out - data.check_in).days
    if data.check_in < date.today():
        raise HTTPException(422, "Check-in cannot be in the past.")
    if nights < 1 or nights > MAX_NIGHTS:
        raise HTTPException(422, f"Choose 1 to {MAX_NIGHTS} nights.")
    room = db.get(RoomType, data.room_id)
    if room is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Room not found.")

    expire_pending(db)
    busy = select(Booking.unit_id).where(
        Booking.status != "cancelled", Booking.check_in < data.check_out, Booking.check_out > data.check_in
    )
    free = db.scalar(select(func.count(RoomUnit.id)).where(RoomUnit.room_type_id == room.id, RoomUnit.id.not_in(busy)))
    if free > 0:
        raise HTTPException(status.HTTP_409_CONFLICT, "Rooms are available for these dates. You can book now.")

    existing = db.scalar(
        select(WaitlistEntry).where(
            WaitlistEntry.user_id == user.id, WaitlistEntry.room_type_id == room.id,
            WaitlistEntry.check_in == data.check_in, WaitlistEntry.check_out == data.check_out,
            WaitlistEntry.status == "waiting",
        )
    )
    if existing:
        raise HTTPException(status.HTTP_409_CONFLICT, "You are already on the waitlist for these dates.")
    entry = WaitlistEntry(user_id=user.id, room_type_id=room.id, check_in=data.check_in, check_out=data.check_out)
    db.add(entry)
    db.commit()
    return _out(db, entry)


@router.get("/me")
def mine(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    rows = db.scalars(
        select(WaitlistEntry)
        .where(WaitlistEntry.user_id == user.id, WaitlistEntry.status != "left", WaitlistEntry.check_in >= date.today())
        .order_by(WaitlistEntry.created_at.desc())
    ).all()
    return [_out(db, w) for w in rows]


@router.post("/{entry_id}/leave")
def leave(entry_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    entry = db.get(WaitlistEntry, entry_id)
    if entry is None or entry.user_id != user.id:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Waitlist entry not found.")
    entry.status = "left"
    db.commit()
    return _out(db, entry)
