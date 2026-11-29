from decimal import Decimal

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.db import get_db
from app.models import Booking, Review, RoomType, RoomUnit, Stay, User
from app.schemas import ReviewIn
from app.security import RateLimit, get_current_user
from app.services import can_review

router = APIRouter(tags=["reviews"])
review_limit = RateLimit(limit=10, window=60)


def _public_name(full_name: str) -> str:
    """Show 'Priya N.' instead of the full name."""
    parts = full_name.split()
    return parts[0] if len(parts) == 1 else f"{parts[0]} {parts[-1][0]}."


@router.get("/stays/{slug}/reviews")
def stay_reviews(slug: str, db: Session = Depends(get_db)):
    stay = db.scalar(select(Stay).where(Stay.slug == slug))
    if stay is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Stay not found.")
    rows = db.scalars(
        select(Review).where(Review.stay_id == stay.id).order_by(Review.created_at.desc()).limit(50)
    ).all()
    return [
        {"id": r.id, "author": _public_name(r.author_name), "rating": r.rating,
         "comment": r.comment, "created_at": r.created_at.isoformat()}
        for r in rows
    ]


@router.post("/reviews", status_code=201, dependencies=[Depends(review_limit)])
def create_review(data: ReviewIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    booking = db.get(Booking, data.booking_id)
    if booking is None or booking.user_id != user.id:  # same answer for "missing" and "not yours"
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Booking not found.")
    if not can_review(db, booking):
        raise HTTPException(status.HTTP_409_CONFLICT, "You can review a paid stay once it has started, one review per booking.")

    unit = db.get(RoomUnit, booking.unit_id)
    stay = db.scalar(select(Stay).join(RoomType, RoomType.stay_id == Stay.id).where(RoomType.id == unit.room_type_id)
                     .with_for_update(of=Stay))  # lock the stay so two reviews cannot overwrite each other's average
    review = Review(stay_id=stay.id, user_id=user.id, booking_id=booking.id, author_name=user.name,
                    rating=data.rating, comment=data.comment.strip())
    db.add(review)
    # Running average: (old average x old count + new rating) / (old count + 1)
    total = Decimal(stay.rating) * stay.review_count + data.rating
    stay.review_count += 1
    stay.rating = (total / stay.review_count).quantize(Decimal("0.1"))
    db.commit()
    return {"id": review.id, "stay_rating": str(stay.rating), "stay_reviews": stay.review_count}
