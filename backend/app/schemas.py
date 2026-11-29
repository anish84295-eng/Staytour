from datetime import date
from typing import Literal

import re

from pydantic import BaseModel, EmailStr, Field, field_validator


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
