from datetime import date
from typing import Literal

import re

from pydantic import BaseModel, EmailStr, Field, field_validator

from app.services_fmt import CATEGORIES, CURRENCIES


class RegisterIn(BaseModel):
    name: str = Field(min_length=2, max_length=100)
    email: EmailStr
    password: str = Field(min_length=8, max_length=72)
    phone: str = Field(min_length=8, max_length=25)
    role: Literal["customer", "owner"] = "customer"

    @field_validator("phone")
    @classmethod
    def clean_phone(cls, v: str) -> str:
        """Keep only an international number: + and 8 to 15 digits."""
        v = re.sub(r"[\s\-().]", "", v)
        if not re.fullmatch(r"\+[1-9]\d{7,14}", v):
            raise ValueError("Enter your phone number with country code, for example +91 98765 43210.")
        return v


class ProfileUpdate(BaseModel):
    name: str = Field(min_length=2, max_length=100)
    phone: str = Field(min_length=8, max_length=25)

    @field_validator("name")
    @classmethod
    def clean_name(cls, v: str) -> str:
        return v.strip()

    @field_validator("phone")
    @classmethod
    def clean_phone(cls, v: str) -> str:
        v = re.sub(r"[\s\-().]", "", v)
        if not re.fullmatch(r"\+[1-9]\d{7,14}", v):
            raise ValueError("Enter your phone number with country code, for example +91 98765 43210.")
        return v


class PasswordChange(BaseModel):
    current_password: str = Field(min_length=1, max_length=72)
    new_password: str = Field(min_length=8, max_length=72)


class LoginIn(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1, max_length=72)


class UserOut(BaseModel):
    id: int
    name: str
    email: str
    role: str
    phone: str | None = None

    model_config = {"from_attributes": True}


class TokenOut(BaseModel):
    access_token: str
    user: UserOut


class BookingIn(BaseModel):
    room_id: int
    check_in: date
    check_out: date
    guests: int = Field(default=1, ge=1, le=20)


class ReviewIn(BaseModel):
    booking_id: int
    rating: int = Field(ge=1, le=5)
    comment: str = Field(default="", max_length=1000)


class WaitlistIn(BaseModel):
    room_id: int
    check_in: date
    check_out: date


# ---------- owner: property management ----------
_IMAGE_OK = re.compile(r"^(/images/[A-Za-z0-9_-]{1,60}\.(?:jpg|jpeg|png|webp)|https://[^\s\"'<>]{4,250})$")


def _place(v: str) -> str:
    parts = [p.strip() for p in v.split(",")]
    if len(parts) < 2 or not all(parts):
        raise ValueError("Write the place as City, Country, for example Jaipur, India.")
    return ", ".join(parts)


def _category(v: str) -> str:
    if v not in CATEGORIES:
        raise ValueError(f"Category must be one of: {', '.join(CATEGORIES)}.")
    return v


def _currency(v: str) -> str:
    if v not in CURRENCIES:
        raise ValueError(f"Currency must be one of: {', '.join(CURRENCIES)}.")
    return v


def _image(v: str) -> str:
    v = v.strip()
    if v and not _IMAGE_OK.match(v):
        raise ValueError("Choose one of the photos, or paste an https:// image link.")
    return v


def _amenities(v: list[str]) -> list[str]:
    out: list[str] = []
    for a in v:
        a = a.strip()
        if not a:
            continue
        if len(a) > 40:
            raise ValueError("Each amenity must be 40 characters or fewer.")
        if a.lower() not in [x.lower() for x in out]:
            out.append(a)
    return out


class RoomTypeIn(BaseModel):
    name: str = Field(min_length=2, max_length=60)
    beds: str = Field(min_length=2, max_length=60)
    price: int = Field(ge=1, le=10_000_000)
    units: int = Field(default=1, ge=1, le=100)


class RoomTypeUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=2, max_length=60)
    beds: str | None = Field(default=None, min_length=2, max_length=60)
    price: int | None = Field(default=None, ge=1, le=10_000_000)
    units: int | None = Field(default=None, ge=1, le=100)


class PropertyCreate(BaseModel):
    name: str = Field(min_length=3, max_length=80)
    place: str = Field(min_length=5, max_length=100)
    category: str
    currency: str
    image: str = ""
    description: str = Field(default="", max_length=2000)
    amenities: list[str] = Field(default_factory=list, max_length=25)
    rooms: list[RoomTypeIn] = Field(min_length=1, max_length=10)

    @field_validator("place")
    @classmethod
    def _chk_place(cls, v):
        return _place(v)

    @field_validator("category")
    @classmethod
    def _chk_category(cls, v):
        return _category(v)

    @field_validator("currency")
    @classmethod
    def _chk_currency(cls, v):
        return _currency(v)

    @field_validator("image")
    @classmethod
    def _chk_image(cls, v):
        return _image(v)

    @field_validator("amenities")
    @classmethod
    def _chk_amenities(cls, v):
        return _amenities(v)


class PropertyUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=3, max_length=80)
    place: str | None = Field(default=None, min_length=5, max_length=100)
    category: str | None = None
    currency: str | None = None
    image: str | None = None
    description: str | None = Field(default=None, max_length=2000)
    amenities: list[str] | None = Field(default=None, max_length=25)
    is_active: bool | None = None

    @field_validator("place")
    @classmethod
    def _chk_place(cls, v):
        return v if v is None else _place(v)

    @field_validator("category")
    @classmethod
    def _chk_category(cls, v):
        return v if v is None else _category(v)

    @field_validator("currency")
    @classmethod
    def _chk_currency(cls, v):
        return v if v is None else _currency(v)

    @field_validator("image")
    @classmethod
    def _chk_image(cls, v):
        return v if v is None else _image(v)

    @field_validator("amenities")
    @classmethod
    def _chk_amenities(cls, v):
        return v if v is None else _amenities(v)
