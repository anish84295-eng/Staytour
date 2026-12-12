from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.db import get_db
from app.models import User
from app.schemas import LoginIn, PasswordChange, ProfileUpdate, RegisterIn, TokenOut, UserOut
from app.security import RateLimit, create_token, get_current_user, hash_password, verify_password

router = APIRouter(prefix="/auth", tags=["auth"])

login_limit = RateLimit(limit=10, window=60)
register_limit = RateLimit(limit=5, window=60)
settings_limit = RateLimit(limit=10, window=60)

# A fixed hash so that a wrong email takes as long as a wrong password (no user guessing).
_DUMMY_HASH = hash_password("not-a-real-password")


@router.post("/register", response_model=TokenOut, status_code=201, dependencies=[Depends(register_limit)])
def register(data: RegisterIn, db: Session = Depends(get_db)):
    email = data.email.lower()
    if db.scalar(select(User).where(User.email == email)):
        raise HTTPException(status.HTTP_409_CONFLICT, "An account with this email already exists.")
    user = User(name=data.name.strip(), email=email, password_hash=hash_password(data.password), role=data.role, phone=data.phone)
    db.add(user)
    db.commit()
    return {"access_token": create_token(user), "user": user}


@router.post("/login", response_model=TokenOut, dependencies=[Depends(login_limit)])
def login(data: LoginIn, db: Session = Depends(get_db)):
    user = db.scalar(select(User).where(User.email == data.email.lower()))
    ok = verify_password(data.password, user.password_hash if user else _DUMMY_HASH)
    if not user or not ok:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Wrong email or password.")
    return {"access_token": create_token(user), "user": user}


@router.get("/me", response_model=UserOut)
def me(user: User = Depends(get_current_user)):
    return user


def _not_demo(user: User) -> None:
    """The shared demo password never changes, so every visitor can log in with it."""
    if user.email.endswith("@staytour.demo"):
        raise HTTPException(
            status.HTTP_403_FORBIDDEN,
            "The demo accounts keep their shared password. Create your own account to try changing it.",
        )


@router.put("/me", response_model=UserOut, dependencies=[Depends(settings_limit)])
def update_me(data: ProfileUpdate, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    user.name = data.name
    user.phone = data.phone
    db.commit()
    return user


@router.post("/change-password", dependencies=[Depends(settings_limit)])
def change_password(data: PasswordChange, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    _not_demo(user)
    if not verify_password(data.current_password, user.password_hash):
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Your current password is not correct.")
    if data.new_password == data.current_password:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Choose a password that is different from the current one.")
    user.password_hash = hash_password(data.new_password)
    db.commit()
    return {"ok": True}
