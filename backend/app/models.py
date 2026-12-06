from datetime import date, datetime, timezone

from sqlalchemy import (
    Boolean,
    Date,
    DateTime,
    ForeignKey,
    Integer,
    Numeric,
    String,
    Text,
    text,
)
from sqlalchemy.dialects.postgresql import ARRAY, ExcludeConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db import Base


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class User(Base):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(100))
    email: Mapped[str] = mapped_column(String(255), unique=True, index=True)
    password_hash: Mapped[str] = mapped_column(String(255))
    role: Mapped[str] = mapped_column(String(20), default="customer")  # customer | owner | admin
    phone: Mapped[str | None] = mapped_column(String(20), nullable=True)  # international format, e.g. +919876543210
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)


class Stay(Base):
    __tablename__ = "stays"

    id: Mapped[int] = mapped_column(primary_key=True)
    slug: Mapped[str] = mapped_column(String(120), unique=True, index=True)
    name: Mapped[str] = mapped_column(String(150))
    place: Mapped[str] = mapped_column(String(150), index=True)
    category: Mapped[str] = mapped_column(String(30), index=True)
    currency: Mapped[str] = mapped_column(String(3))
    rating: Mapped[float] = mapped_column(Numeric(2, 1))
    review_count: Mapped[int] = mapped_column(Integer, default=0)
    image: Mapped[str] = mapped_column(String(255), default="")
    bg: Mapped[str] = mapped_column(String(255), default="")
    description: Mapped[str] = mapped_column(Text, default="")
    amenities: Mapped[list[str]] = mapped_column(ARRAY(Text), default=list)
    owner_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, server_default="true")  # owners can hide a stay

    rooms: Mapped[list["RoomType"]] = relationship(back_populates="stay", order_by="RoomType.id", cascade="all, delete-orphan")


class RoomType(Base):
    __tablename__ = "room_types"

    id: Mapped[int] = mapped_column(primary_key=True)
    stay_id: Mapped[int] = mapped_column(ForeignKey("stays.id", ondelete="CASCADE"), index=True)
    name: Mapped[str] = mapped_column(String(100))
    beds: Mapped[str] = mapped_column(String(100))
    price: Mapped[int] = mapped_column(Integer)  # per night, whole units of the stay's currency

    stay: Mapped[Stay] = relationship(back_populates="rooms")
    units: Mapped[list["RoomUnit"]] = relationship(back_populates="room_type", order_by="RoomUnit.id", cascade="all, delete-orphan")


class RoomUnit(Base):
    """One physical room (for example 'Heritage Room 3'). Bookings are made against a unit."""

    __tablename__ = "room_units"

    id: Mapped[int] = mapped_column(primary_key=True)
    room_type_id: Mapped[int] = mapped_column(ForeignKey("room_types.id", ondelete="CASCADE"), index=True)
    label: Mapped[str] = mapped_column(String(50))

    room_type: Mapped[RoomType] = relationship(back_populates="units")


class Review(Base):
    """A guest review. Real reviews point at the booking that earned them, one review per booking."""

    __tablename__ = "reviews"

    id: Mapped[int] = mapped_column(primary_key=True)
    stay_id: Mapped[int] = mapped_column(ForeignKey("stays.id", ondelete="CASCADE"), index=True)
    user_id: Mapped[int | None] = mapped_column(ForeignKey("users.id"), nullable=True)
    booking_id: Mapped[int | None] = mapped_column(ForeignKey("bookings.id"), unique=True, nullable=True)
    author_name: Mapped[str] = mapped_column(String(100))
    rating: Mapped[int] = mapped_column(Integer)
    comment: Mapped[str] = mapped_column(Text, default="")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, index=True)


class Booking(Base):
    __tablename__ = "bookings"
    __table_args__ = (
        # The database itself refuses two active bookings for the same room on overlapping dates.
        ExcludeConstraint(
            ("unit_id", "="),
            (text("daterange(check_in, check_out, '[)')"), "&&"),
            using="gist",
            where=text("status <> 'cancelled'"),
            name="no_overlapping_bookings",
        ),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int | None] = mapped_column(ForeignKey("users.id"), index=True, nullable=True)
    unit_id: Mapped[int] = mapped_column(ForeignKey("room_units.id"), index=True)
    guest_name: Mapped[str] = mapped_column(String(100))
    check_in: Mapped[date] = mapped_column(Date)
    check_out: Mapped[date] = mapped_column(Date)
    guests: Mapped[int] = mapped_column(Integer, default=1)
    status: Mapped[str] = mapped_column(String(20), default="confirmed")  # confirmed | checked_in | pending | cancelled
    total_amount: Mapped[int] = mapped_column(Integer)
    currency: Mapped[str] = mapped_column(String(3))
    is_seed: Mapped[bool] = mapped_column(Boolean, default=False)  # demo data: cannot be changed
    payment_status: Mapped[str] = mapped_column(String(20), default="unpaid")  # unpaid | paid | refunded
    payment_ref: Mapped[str | None] = mapped_column(String(60), nullable=True)
    paid_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    # An unpaid booking holds the room only until this time.
    expires_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, index=True)

    unit: Mapped[RoomUnit] = relationship()

    @property
    def code(self) -> str:
        return f"ST-{1000 + self.id}"


class Notification(Base):
    """A message shown under the bell icon."""

    __tablename__ = "notifications"

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    kind: Mapped[str] = mapped_column(String(30))  # booking | cancelled | waitlist | owner
    title: Mapped[str] = mapped_column(String(150))
    body: Mapped[str] = mapped_column(String(400), default="")
    link: Mapped[str | None] = mapped_column(String(200), nullable=True)
    is_read: Mapped[bool] = mapped_column(Boolean, default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, index=True)


class WaitlistEntry(Base):
    """A guest waiting for a sold-out room type on some dates."""

    __tablename__ = "waitlist"

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    room_type_id: Mapped[int] = mapped_column(ForeignKey("room_types.id", ondelete="CASCADE"), index=True)
    check_in: Mapped[date] = mapped_column(Date)
    check_out: Mapped[date] = mapped_column(Date)
    status: Mapped[str] = mapped_column(String(20), default="waiting")  # waiting | notified | left
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, index=True)


class AppMeta(Base):
    """Small key/value notes the app keeps for itself (for example the day the demo data was made)."""

    __tablename__ = "app_meta"

    key: Mapped[str] = mapped_column(String(40), primary_key=True)
    value: Mapped[str] = mapped_column(String(100))
