from datetime import date

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import or_, select
from sqlalchemy.orm import Session, selectinload

from app.db import get_db
from app.models import Stay
from app.services import availability, default_range

router = APIRouter(prefix="/stays", tags=["stays"])


def stay_out(stay: Stay, avail: dict[int, tuple[int, int]]) -> dict:
    return {
        "id": stay.slug,
        "name": stay.name,
        "place": stay.place,
        "type": stay.category,
        "currency": stay.currency,
        "rating": str(stay.rating),
        "reviews": stay.review_count,
        "image": stay.image,
        "bg": stay.bg,
        "description": stay.description,
        "amenities": stay.amenities,
        "rooms": [
            {
                "id": r.id,
                "name": r.name,
                "beds": r.beds,
                "price": r.price,
                "total": avail.get(r.id, (0, 0))[0],
                "available": avail.get(r.id, (0, 0))[1],
            }
            for r in stay.rooms
        ],
    }


def _range(check_in: date | None, check_out: date | None) -> tuple[date, date]:
    if check_in and check_out:
        if check_out <= check_in:
            raise HTTPException(422, "Check-out must be after check-in.")
        return check_in, check_out
    return default_range()


@router.get("")
def list_stays(
    q: str = Query("", max_length=100),
    category: str = Query("", max_length=30),
    check_in: date | None = None,
    check_out: date | None = None,
    db: Session = Depends(get_db),
):
    start, end = _range(check_in, check_out)
    stmt = select(Stay).options(selectinload(Stay.rooms)).where(Stay.is_active.is_(True)).order_by(Stay.id)
    if q.strip():
        like = f"%{q.strip()}%"
        stmt = stmt.where(or_(Stay.name.ilike(like), Stay.place.ilike(like)))
    if category and category != "All":
        stmt = stmt.where(Stay.category == category)
    stays = db.scalars(stmt).all()
    avail = availability(db, [r.id for s in stays for r in s.rooms], start, end)
    return [stay_out(s, avail) for s in stays]


@router.get("/{slug}")
def get_stay(
    slug: str,
    check_in: date | None = None,
    check_out: date | None = None,
    db: Session = Depends(get_db),
):
    start, end = _range(check_in, check_out)
    stay = db.scalar(select(Stay).options(selectinload(Stay.rooms)).where(Stay.slug == slug))
    if stay is None or not stay.is_active:
        raise HTTPException(404, "Stay not found.")
    avail = availability(db, [r.id for r in stay.rooms], start, end)
    return stay_out(stay, avail)
