"""Owners (and admins) add and manage their own properties.

An owner can only see and change their own properties. Asking for someone else's property
gives "not found", the same as a property that does not exist.
"""
import re

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session, selectinload

from app.db import get_db
from app.models import Booking, RoomType, RoomUnit, Stay, User
from app.schemas import PropertyCreate, PropertyUpdate, RoomTypeIn, RoomTypeUpdate
from app.security import RateLimit, require_role

router = APIRouter(prefix="/owner/properties", tags=["owner properties"])
write_limit = RateLimit(limit=30, window=60)
MAX_UNITS_PER_PROPERTY = 300

# The card background shown while a photo loads (or when there is no photo).
BACKGROUNDS = {
    "Hotel": "linear-gradient(135deg,#d4b87e,#7c5d2f)",
    "Resort": "linear-gradient(135deg,#7fb6c4,#2d6577)",
    "Farmhouse": "linear-gradient(135deg,#e09a66,#9a4a35)",
    "Villa": "linear-gradient(135deg,#7fb685,#2f5d3a)",
    "Palace": "linear-gradient(135deg,#d9a066,#7a3e2b)",
    "Homestay": "linear-gradient(135deg,#d890a0,#7c3c52)",
}


def make_slug(name: str, db: Session) -> str:
    base = re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-")[:100] or "property"
    slug, n = base, 2
    while db.scalar(select(Stay.id).where(Stay.slug == slug)) is not None:
        slug = f"{base}-{n}"
        n += 1
    return slug


def _has_bookings(db: Session, *, stay_id: int | None = None, room_id: int | None = None) -> bool:
    stmt = select(Booking.id).join(RoomUnit, Booking.unit_id == RoomUnit.id).join(RoomType, RoomUnit.room_type_id == RoomType.id)
    stmt = stmt.where(RoomType.stay_id == stay_id) if stay_id else stmt.where(RoomType.id == room_id)
    return db.scalar(stmt.limit(1)) is not None


def property_out(stay: Stay, db: Session) -> dict:
    booked = {
        row[0]: row[1]
        for row in db.execute(
            select(RoomUnit.room_type_id, func.count(func.distinct(RoomUnit.id)))
            .join(Booking, Booking.unit_id == RoomUnit.id)
            .where(RoomUnit.room_type_id.in_([r.id for r in stay.rooms] or [0]))
            .group_by(RoomUnit.room_type_id)
        )
    }
    return {
        "id": stay.id,
        "slug": stay.slug,
        "name": stay.name,
        "place": stay.place,
        "category": stay.category,
        "currency": stay.currency,
        "image": stay.image,
        "description": stay.description,
        "amenities": stay.amenities,
        "is_active": stay.is_active,
        "rating": str(stay.rating),
        "reviews": stay.review_count,
        "rooms": [
            {
                "id": r.id,
                "name": r.name,
                "beds": r.beds,
                "price": r.price,
                "units": len(r.units),
                "units_with_bookings": booked.get(r.id, 0),
            }
            for r in stay.rooms
        ],
    }


def get_owned_stay(stay_id: int, user: User, db: Session) -> Stay:
    stay = db.scalar(
        select(Stay).options(selectinload(Stay.rooms).selectinload(RoomType.units)).where(Stay.id == stay_id)
    )
    if stay is None or (user.role != "admin" and stay.owner_id != user.id):
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Property not found.")
    return stay


def get_owned_room(stay: Stay, room_id: int) -> RoomType:
    room = next((r for r in stay.rooms if r.id == room_id), None)
    if room is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Room not found.")
    return room


def _add_units(room: RoomType, how_many: int) -> None:
    start = len(room.units)
    for n in range(start + 1, start + how_many + 1):
        room.units.append(RoomUnit(label=f"{room.name} {n}"))


def _total_units(stay: Stay) -> int:
    return sum(len(r.units) for r in stay.rooms)


@router.get("")
def list_properties(user: User = Depends(require_role("owner", "admin")), db: Session = Depends(get_db)):
    stmt = select(Stay).options(selectinload(Stay.rooms).selectinload(RoomType.units)).order_by(Stay.id.desc())
    if user.role != "admin":
        stmt = stmt.where(Stay.owner_id == user.id)
    return [property_out(s, db) for s in db.scalars(stmt).all()]


@router.post("", status_code=201, dependencies=[Depends(write_limit)])
def create_property(
    data: PropertyCreate, user: User = Depends(require_role("owner", "admin")), db: Session = Depends(get_db)
):
    if sum(r.units for r in data.rooms) > MAX_UNITS_PER_PROPERTY:
        raise HTTPException(422, f"A property can have at most {MAX_UNITS_PER_PROPERTY} rooms in total.")
    stay = Stay(
        slug=make_slug(data.name, db), name=data.name, place=data.place, category=data.category,
        currency=data.currency, rating=0, review_count=0, image=data.image, bg=BACKGROUNDS[data.category],
        description=data.description, amenities=data.amenities, owner_id=user.id,
    )
    for r in data.rooms:
        room = RoomType(name=r.name, beds=r.beds, price=r.price)
        _add_units(room, r.units)
        stay.rooms.append(room)
    db.add(stay)
    db.commit()
    return property_out(get_owned_stay(stay.id, user, db), db)


@router.put("/{stay_id}", dependencies=[Depends(write_limit)])
def update_property(
    stay_id: int, data: PropertyUpdate, user: User = Depends(require_role("owner", "admin")), db: Session = Depends(get_db)
):
    stay = get_owned_stay(stay_id, user, db)
    changes = data.model_dump(exclude_unset=True)
    for required in ("name", "place", "category", "currency", "description", "amenities", "is_active"):
        if required in changes and changes[required] is None:
            raise HTTPException(422, f"{required} cannot be empty.")
    if "currency" in changes and changes["currency"] != stay.currency and _has_bookings(db, stay_id=stay.id):
        raise HTTPException(409, "The currency cannot change after the first booking. Hide this property instead.")
    if "image" in changes and changes["image"] is None:
        changes["image"] = ""
    for key, value in changes.items():
        setattr(stay, key, value)
    if "category" in changes:
        stay.bg = BACKGROUNDS[stay.category]
    db.commit()
    return property_out(get_owned_stay(stay_id, user, db), db)


@router.delete("/{stay_id}", dependencies=[Depends(write_limit)])
def delete_property(stay_id: int, user: User = Depends(require_role("owner", "admin")), db: Session = Depends(get_db)):
    stay = get_owned_stay(stay_id, user, db)
    if _has_bookings(db, stay_id=stay.id):
        raise HTTPException(409, "This property has bookings, so it cannot be deleted. Hide it instead.")
    db.delete(stay)
    db.commit()
    return {"ok": True}


# ---------- rooms of one property ----------
@router.post("/{stay_id}/rooms", status_code=201, dependencies=[Depends(write_limit)])
def add_room(
    stay_id: int, data: RoomTypeIn, user: User = Depends(require_role("owner", "admin")), db: Session = Depends(get_db)
):
    stay = get_owned_stay(stay_id, user, db)
    if len(stay.rooms) >= 10 or _total_units(stay) + data.units > MAX_UNITS_PER_PROPERTY:
        raise HTTPException(422, "This property has reached its room limit.")
    room = RoomType(name=data.name, beds=data.beds, price=data.price)
    _add_units(room, data.units)
    stay.rooms.append(room)
    db.commit()
    return property_out(get_owned_stay(stay_id, user, db), db)


@router.put("/{stay_id}/rooms/{room_id}", dependencies=[Depends(write_limit)])
def update_room(
    stay_id: int, room_id: int, data: RoomTypeUpdate,
    user: User = Depends(require_role("owner", "admin")), db: Session = Depends(get_db),
):
    stay = get_owned_stay(stay_id, user, db)
    room = get_owned_room(stay, room_id)
    changes = data.model_dump(exclude_unset=True)
    for key in ("name", "beds", "price"):
        if key in changes and changes[key] is not None:
            setattr(room, key, changes[key])  # old bookings keep the price they were made with

    wanted = changes.get("units")
    if wanted is not None:
        current = len(room.units)
        if wanted > current:
            if _total_units(stay) - current + wanted > MAX_UNITS_PER_PROPERTY:
                raise HTTPException(422, "This property has reached its room limit.")
            _add_units(room, wanted - current)
        elif wanted < current:
            # Only rooms that never had a booking can be removed.
            used = {
                u for (u,) in db.execute(select(Booking.unit_id).where(Booking.unit_id.in_([x.id for x in room.units])))
            }
            removable = [u for u in reversed(room.units) if u.id not in used]
            need = current - wanted
            if len(removable) < need:
                raise HTTPException(
                    409, f"Only {len(removable)} room(s) of this type have no bookings, so it cannot go below {current - len(removable)}."
                )
            for u in removable[:need]:
                room.units.remove(u)
    db.commit()
    return property_out(get_owned_stay(stay_id, user, db), db)


@router.delete("/{stay_id}/rooms/{room_id}", dependencies=[Depends(write_limit)])
def delete_room(
    stay_id: int, room_id: int, user: User = Depends(require_role("owner", "admin")), db: Session = Depends(get_db)
):
    stay = get_owned_stay(stay_id, user, db)
    room = get_owned_room(stay, room_id)
    if len(stay.rooms) == 1:
        raise HTTPException(409, "A property needs at least one room type. Hide the property instead.")
    if _has_bookings(db, room_id=room.id):
        raise HTTPException(409, "This room type has bookings, so it cannot be deleted.")
    db.delete(room)
    db.commit()
    return property_out(get_owned_stay(stay_id, user, db), db)
