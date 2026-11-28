"""Tests for the Staytour API.

They run against the database in DATABASE_URL, so run them on a database that was seeded
(python -m app.seed). They clean up everything they create.
"""
import uuid
from concurrent.futures import ThreadPoolExecutor
from datetime import date, timedelta

import pytest
from fastapi import HTTPException
from fastapi.testclient import TestClient
from sqlalchemy import delete, select

from app.db import SessionLocal
from app.main import app
from app.routers import auth as auth_router
from app.models import Booking, RoomType, RoomUnit, Stay, User
from app.services import book_room

client = TestClient(app)
PASSWORD = "Demo@12345"


def login(email: str, password: str = PASSWORD) -> dict:
    r = client.post("/auth/login", json={"email": email, "password": password})
    assert r.status_code == 200, r.text
    return {"Authorization": f"Bearer {r.json()['access_token']}"}


@pytest.fixture(autouse=True)
def cleanup():
    auth_router.login_limit.hits.clear()  # the tests log in many times
    auth_router.register_limit.hits.clear()
    yield
    with SessionLocal() as db:
        db.execute(delete(Booking).where(Booking.is_seed.is_(False)))
        db.execute(delete(User).where(User.email.like("test-%@example.com")))
        db.commit()


def test_health():
    assert client.get("/health").json()["status"] == "ok"


def test_login_and_me():
    h = login("guest@staytour.demo")
    me = client.get("/auth/me", headers=h).json()
    assert me["role"] == "customer" and "password" not in str(me)


def test_wrong_password_and_unknown_email_look_the_same():
    a = client.post("/auth/login", json={"email": "guest@staytour.demo", "password": "wrong-password"})
    b = client.post("/auth/login", json={"email": "nobody@staytour.demo", "password": "wrong-password"})
    assert a.status_code == b.status_code == 401
    assert a.json() == b.json()


def test_register_and_duplicate():
    email = f"test-{uuid.uuid4().hex[:8]}@example.com"
    body = {"name": "Test User", "email": email, "password": "StrongPass1", "role": "customer"}
    assert client.post("/auth/register", json=body).status_code == 201
    assert client.post("/auth/register", json=body).status_code == 409


def test_cannot_register_as_admin():
    body = {"name": "Evil", "email": "test-evil@example.com", "password": "StrongPass1", "role": "admin"}
    assert client.post("/auth/register", json=body).status_code == 422


def test_search_by_place_and_category():
    r = client.get("/stays", params={"q": "india"}).json()
    assert {s["id"] for s in r} == {"marigold-haveli", "palm-grove-farmhouse"}
    r = client.get("/stays", params={"q": "india", "category": "Palace"}).json()
    assert [s["id"] for s in r] == ["marigold-haveli"]
    assert client.get("/stays", params={"q": "paris"}).json() == []


def test_stay_rooms_show_available_and_total():
    stay = client.get("/stays/marigold-haveli").json()
    heritage = next(r for r in stay["rooms"] if r["name"] == "Heritage Room")
    assert heritage["total"] == 10 and heritage["available"] == 4


def test_booking_flow_updates_availability_and_cancel():
    h = login("guest@staytour.demo")
    stay = client.get("/stays/cedar-lane-villa").json()
    room = stay["rooms"][1]  # Family Suite
    cin, cout = date.today() + timedelta(days=60), date.today() + timedelta(days=63)
    params = {"check_in": cin.isoformat(), "check_out": cout.isoformat()}
    before = client.get("/stays/cedar-lane-villa", params=params).json()["rooms"][1]["available"]

    r = client.post("/bookings", headers=h, json={"room_id": room["id"], "check_in": cin.isoformat(),
                                                   "check_out": cout.isoformat(), "guests": 2})
    assert r.status_code == 201, r.text
    booking = r.json()
    assert booking["nights"] == 3 and booking["total_amount"] == 360 * 3 and booking["currency"] == "GBP"

    after = client.get("/stays/cedar-lane-villa", params=params).json()["rooms"][1]["available"]
    assert after == before - 1

    assert client.get("/bookings/me", headers=h).json()[0]["id"] == booking["id"]
    assert client.post(f"/bookings/{booking['id']}/cancel", headers=h).status_code == 200
    back = client.get("/stays/cedar-lane-villa", params=params).json()["rooms"][1]["available"]
    assert back == before


def test_booking_needs_login_and_valid_dates():
    today = date.today()
    body = {"room_id": 1, "check_in": (today + timedelta(days=5)).isoformat(),
            "check_out": (today + timedelta(days=6)).isoformat()}
    assert client.post("/bookings", json=body).status_code == 401
    h = login("guest@staytour.demo")
    past = {**body, "check_in": (today - timedelta(days=1)).isoformat()}
    assert client.post("/bookings", headers=h, json=past).status_code == 422
    backwards = {**body, "check_out": (today + timedelta(days=4)).isoformat()}
    assert client.post("/bookings", headers=h, json=backwards).status_code == 422


def test_sold_out_room_cannot_be_booked():
    h = login("guest@staytour.demo")
    stay = client.get("/stays/skyline-suites").json()
    penthouse = next(r for r in stay["rooms"] if r["name"] == "Skyline Penthouse")
    assert penthouse["available"] == 0
    today = date.today()
    r = client.post("/bookings", headers=h, json={"room_id": penthouse["id"], "check_in": today.isoformat(),
                                                   "check_out": (today + timedelta(days=1)).isoformat()})
    assert r.status_code == 409


def test_demo_bookings_cannot_be_changed_and_others_bookings_are_hidden():
    admin = login("admin@staytour.demo")
    summary = client.get("/dashboard/summary", headers=admin).json()
    assert summary["recent_bookings"][0]["is_seed"] is True
    with SessionLocal() as db:
        seed_id = db.scalar(select(Booking.id).where(Booking.is_seed.is_(True), Booking.status != "cancelled"))
    assert client.post(f"/bookings/{seed_id}/cancel", headers=admin).status_code == 403
    guest = login("guest@staytour.demo")
    assert client.post(f"/bookings/{seed_id}/cancel", headers=guest).status_code == 404  # same as "not found"


def test_dashboard_scopes():
    owner = client.get("/dashboard/summary", headers=login("owner@staytour.demo")).json()
    assert {p["id"] for p in owner["properties"]} == {"bamboo-pool-retreat", "marigold-haveli", "cedar-lane-villa"}
    admin = client.get("/dashboard/summary", headers=login("admin@staytour.demo")).json()
    assert len(admin["properties"]) == 6 and admin["rooms_total"] == 87
    assert admin["rooms_sold"] + admin["rooms_available"] == admin["rooms_total"]
    assert len(admin["revenue_by_day"]) == 7
    assert client.get("/dashboard/summary", headers=login("guest@staytour.demo")).status_code == 403
    assert client.get("/dashboard/summary").status_code == 401


def test_50_people_book_the_last_room_at_the_same_time():
    """Only one of 50 parallel requests may win."""
    with SessionLocal() as db:
        owner = db.scalar(select(User).where(User.email == "owner@staytour.demo"))
        guest = db.scalar(select(User).where(User.email == "guest@staytour.demo"))
        stay = Stay(slug=f"race-{uuid.uuid4().hex[:6]}", name="Race Test", place="Nowhere", category="Hotel",
                    currency="USD", rating=5.0, review_count=0, image="", bg="", description="",
                    amenities=[], owner_id=owner.id)
        db.add(stay)
        db.flush()
        room = RoomType(stay_id=stay.id, name="Last Room", beds="1 bed", price=100)
        db.add(room)
        db.flush()
        db.add(RoomUnit(room_type_id=room.id, label="Last Room 1"))
        db.commit()
        stay_id, room_id = stay.id, room.id

    cin = date.today() + timedelta(days=90)
    cout = cin + timedelta(days=2)

    def attempt(_):
        with SessionLocal() as db:
            user = db.get(User, guest.id)
            try:
                book_room(db, user, room_id, cin, cout, 2)
                return "won"
            except HTTPException as e:
                return e.status_code

    try:
        with ThreadPoolExecutor(max_workers=50) as pool:
            results = list(pool.map(attempt, range(50)))
        assert results.count("won") == 1
        assert results.count(409) == 49
    finally:
        with SessionLocal() as db:
            db.execute(delete(Booking).where(Booking.unit_id.in_(select(RoomUnit.id).where(RoomUnit.room_type_id == room_id))))
            db.execute(delete(RoomUnit).where(RoomUnit.room_type_id == room_id))
            db.execute(delete(RoomType).where(RoomType.id == room_id))
            db.execute(delete(Stay).where(Stay.id == stay_id))
            db.commit()


def test_login_is_rate_limited():
    auth_router.login_limit.hits.clear()
    codes = [
        client.post("/auth/login", json={"email": "guest@staytour.demo", "password": "wrong-password"}).status_code
        for _ in range(12)
    ]
    assert codes[:10] == [401] * 10 and codes[10:] == [429, 429]
