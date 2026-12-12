"""Tests for the Staytour API.

They run against the database in DATABASE_URL, so run them on a database that was seeded
(python -m app.seed). They clean up everything they create.
"""
import uuid
from concurrent.futures import ThreadPoolExecutor
from datetime import date, datetime, timedelta, timezone

import pytest
from fastapi import HTTPException
from fastapi.testclient import TestClient
from sqlalchemy import delete, func, select, text

from app.db import SessionLocal
from app.main import app
from app.routers import auth as auth_router
from app.routers import owner as owner_router
from app.routers import payments as pay_router
from app.routers import reviews as review_router
from app.routers import waitlist as waitlist_router
from app.models import AppMeta, Booking, Notification, Review, WaitlistEntry, RoomType, RoomUnit, Stay, User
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
    auth_router.settings_limit.hits.clear()
    for limiter in (pay_router.pay_limit, review_router.review_limit, waitlist_router.join_limit, owner_router.write_limit):
        limiter.hits.clear()
    yield
    with SessionLocal() as db:
        db.execute(delete(Notification))
        db.execute(delete(WaitlistEntry))
        db.execute(delete(Booking).where(Booking.is_seed.is_(False)))
        db.execute(delete(Stay).where(Stay.name.like("Test Stay%")))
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
    body = {"name": "Test User", "email": email, "password": "StrongPass1", "phone": "+91 98765 43210", "role": "customer"}
    assert client.post("/auth/register", json=body).status_code == 201
    assert client.post("/auth/register", json=body).status_code == 409


def test_phone_is_required_cleaned_and_validated():
    email = f"test-{uuid.uuid4().hex[:8]}@example.com"
    body = {"name": "Phone Test", "email": email, "password": "StrongPass1", "role": "customer"}
    assert client.post("/auth/register", json=body).status_code == 422  # missing
    assert client.post("/auth/register", json={**body, "phone": "98765 43210"}).status_code == 422  # no country code
    assert client.post("/auth/register", json={**body, "phone": "+91 abc"}).status_code == 422
    r = client.post("/auth/register", json={**body, "phone": "+91 (98765) 43-210"})
    assert r.status_code == 201 and r.json()["user"]["phone"] == "+919876543210"


def test_cannot_register_as_admin():
    body = {"name": "Evil", "email": "test-evil@example.com", "password": "StrongPass1", "phone": "+919876543210", "role": "admin"}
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

    assert booking["status"] == "pending"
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


def _book_cedar(h, days=60, nights=2):
    room = client.get("/stays/cedar-lane-villa").json()["rooms"][1]
    cin = date.today() + timedelta(days=days)
    r = client.post("/bookings", headers=h, json={"room_id": room["id"], "check_in": cin.isoformat(),
                                                   "check_out": (cin + timedelta(days=nights)).isoformat(), "guests": 2})
    assert r.status_code == 201, r.text
    return r.json()


def test_payment_flow_pending_declined_paid_refunded():
    h = login("guest@staytour.demo")
    b = _book_cedar(h)
    assert b["status"] == "pending" and b["payment_status"] == "unpaid" and b["expires_at"]
    pay = f"/payments/{b['id']}/pay"
    assert client.post(pay, headers=h, json={"card_number": "4000 0000 0000 0002"}).status_code == 402
    assert client.post(pay, headers=h, json={"card_number": "1234 5678 1234 5678"}).status_code == 402
    ok = client.post(pay, headers=h, json={"card_number": "4242 4242 4242 4242"})
    assert ok.status_code == 200 and ok.json()["status"] == "confirmed" and ok.json()["payment_status"] == "paid"
    assert client.post(pay, headers=h, json={"card_number": "4242424242424242"}).status_code == 409  # no double payment
    cancelled = client.post(f"/bookings/{b['id']}/cancel", headers=h).json()
    assert cancelled["status"] == "cancelled" and cancelled["payment_status"] == "refunded"


def test_cannot_pay_for_someone_elses_booking():
    b = _book_cedar(login("guest@staytour.demo"))
    owner = login("owner@staytour.demo")
    assert client.post(f"/payments/{b['id']}/pay", headers=owner, json={"card_number": "4242424242424242"}).status_code == 404
    assert client.post(f"/payments/{b['id']}/pay", json={"card_number": "4242424242424242"}).status_code == 401


def test_unpaid_booking_expires_and_frees_the_room():
    h = login("guest@staytour.demo")
    b = _book_cedar(h, days=70)
    params = {"check_in": b["check_in"], "check_out": b["check_out"]}
    held = client.get("/stays/cedar-lane-villa", params=params).json()["rooms"][1]["available"]
    with SessionLocal() as db:
        row = db.get(Booking, b["id"])
        row.expires_at = datetime.now(timezone.utc) - timedelta(minutes=1)
        db.commit()
    freed = client.get("/stays/cedar-lane-villa", params=params).json()["rooms"][1]["available"]
    assert freed == held + 1
    assert client.post(f"/payments/{b['id']}/pay", headers=h, json={"card_number": "4242424242424242"}).status_code == 409


def test_only_paid_bookings_count_as_revenue():
    h = login("guest@staytour.demo")
    admin = login("admin@staytour.demo")
    before = client.get("/dashboard/summary", headers=admin).json()["revenue_7d_usd"]
    b = _book_cedar(h, days=80)
    assert client.get("/dashboard/summary", headers=admin).json()["revenue_7d_usd"] == before  # unpaid: not counted
    client.post(f"/payments/{b['id']}/pay", headers=h, json={"card_number": "4242424242424242"})
    assert client.get("/dashboard/summary", headers=admin).json()["revenue_7d_usd"] > before


def test_reviews_only_for_finished_paid_stays_once_and_rating_updates():
    guest = login("guest@staytour.demo")
    mine = client.get("/bookings/me", headers=guest).json()
    past = next(b for b in mine if b["status"] == "completed")
    assert past["can_review"] is True
    with SessionLocal() as db:
        stay = db.scalar(select(Stay).where(Stay.slug == past["stay_id"]))
        old_rating, old_count = stay.rating, stay.review_count

    try:
        # not signed in, not your booking, and a booking that has not started yet
        assert client.post("/reviews", json={"booking_id": past["id"], "rating": 5}).status_code == 401
        assert client.post("/reviews", headers=login("owner@staytour.demo"),
                           json={"booking_id": past["id"], "rating": 5}).status_code == 404
        future = _book_cedar(guest, days=100)
        client.post(f"/payments/{future['id']}/pay", headers=guest, json={"card_number": "4242424242424242"})
        assert client.post("/reviews", headers=guest, json={"booking_id": future["id"], "rating": 5}).status_code == 409
        # bad rating
        assert client.post("/reviews", headers=guest, json={"booking_id": past["id"], "rating": 6}).status_code == 422

        r = client.post("/reviews", headers=guest, json={"booking_id": past["id"], "rating": 3, "comment": "Nice <b>stay</b>"})
        assert r.status_code == 201, r.text
        assert r.json()["stay_reviews"] == old_count + 1
        expected = round((float(old_rating) * old_count + 3) / (old_count + 1), 1)
        assert abs(float(r.json()["stay_rating"]) - expected) < 0.11
        assert client.post("/reviews", headers=guest, json={"booking_id": past["id"], "rating": 5}).status_code == 409  # only one

        listed = client.get(f"/stays/{past['stay_id']}/reviews").json()
        assert listed[0]["comment"] == "Nice <b>stay</b>" and listed[0]["author"] == "Demo G."  # text kept as plain text, name shortened
        assert client.get(f"/stays/{past['stay_id']}").json()["reviews"] == old_count + 1
        owner_view = client.get("/dashboard/summary", headers=login("owner@staytour.demo")).json()
        assert "recent_reviews" in owner_view
    finally:
        with SessionLocal() as db:
            db.execute(delete(Review).where(Review.booking_id.is_not(None)))
            stay = db.scalar(select(Stay).where(Stay.slug == past["stay_id"]))
            stay.rating, stay.review_count = old_rating, old_count
            db.commit()


def test_payment_and_cancel_create_notifications_for_guest_and_owner():
    guest, owner = login("guest@staytour.demo"), login("owner@staytour.demo")
    b = _book_cedar(guest, days=110)
    client.post(f"/payments/{b['id']}/pay", headers=guest, json={"card_number": "4242424242424242"})
    g = client.get("/notifications", headers=guest).json()
    assert g["unread"] >= 1 and g["items"][0]["title"] == "Booking confirmed"
    o = client.get("/notifications", headers=owner).json()
    assert o["items"][0]["title"] == "New booking"
    client.post(f"/bookings/{b['id']}/cancel", headers=guest)
    assert client.get("/notifications", headers=guest).json()["items"][0]["title"] == "Booking cancelled"
    assert client.get("/notifications", headers=owner).json()["items"][0]["title"] == "Booking cancelled"
    # only your own notifications
    first = g["items"][0]["id"]
    assert client.post(f"/notifications/{first}/read", headers=owner).status_code == 404
    assert client.post("/notifications/read-all", headers=guest).status_code == 200
    assert client.get("/notifications", headers=guest).json()["unread"] == 0
    assert client.get("/notifications").status_code == 401


def test_waitlist_is_notified_when_a_booking_is_cancelled():
    # Cedar Lane Villa's cheapest room has few units, so fill every unit for one date range.
    guest, waiting = login("guest@staytour.demo"), login("owner2@staytour.demo")
    room = client.get("/stays/cedar-lane-villa").json()["rooms"][1]
    cin = date.today() + timedelta(days=120)
    cout = cin + timedelta(days=2)
    body = {"room_id": room["id"], "check_in": cin.isoformat(), "check_out": cout.isoformat()}

    # rooms are free: no waitlist needed
    assert client.post("/waitlist", headers=waiting, json=body).status_code == 409

    booked = []
    for _ in range(room["total"]):
        r = client.post("/bookings", headers=guest, json={**body, "guests": 2})
        assert r.status_code == 201, r.text
        booked.append(r.json())
    assert client.post("/bookings", headers=guest, json={**body, "guests": 2}).status_code == 409  # sold out

    joined = client.post("/waitlist", headers=waiting, json=body)
    assert joined.status_code == 201
    assert client.post("/waitlist", headers=waiting, json=body).status_code == 409  # not twice
    assert len(client.get("/waitlist/me", headers=waiting).json()) == 1

    client.post(f"/bookings/{booked[0]['id']}/cancel", headers=guest)
    note = client.get("/notifications", headers=waiting).json()["items"][0]
    assert note["title"] == "A room is free!" and note["link"].startswith("/stays/cedar-lane-villa")
    assert client.get("/waitlist/me", headers=waiting).json()[0]["status"] == "notified"

    # only the owner of the entry can leave it
    assert client.post(f"/waitlist/{joined.json()['id']}/leave", headers=guest).status_code == 404
    assert client.post(f"/waitlist/{joined.json()['id']}/leave", headers=waiting).status_code == 200
    assert client.get("/waitlist/me", headers=waiting).json() == []


def test_expired_unpaid_booking_wakes_the_waitlist():
    guest, waiting = login("guest@staytour.demo"), login("owner2@staytour.demo")
    room = client.get("/stays/cedar-lane-villa").json()["rooms"][1]
    cin = date.today() + timedelta(days=130)
    body = {"room_id": room["id"], "check_in": cin.isoformat(), "check_out": (cin + timedelta(days=1)).isoformat()}
    booked = [client.post("/bookings", headers=guest, json={**body, "guests": 2}).json() for _ in range(room["total"])]
    assert client.post("/waitlist", headers=waiting, json=body).status_code == 201
    with SessionLocal() as db:
        row = db.get(Booking, booked[0]["id"])
        row.expires_at = datetime.now(timezone.utc) - timedelta(minutes=1)
        db.commit()
    client.get("/stays/cedar-lane-villa")  # any availability check releases expired holds
    assert client.get("/notifications", headers=waiting).json()["items"][0]["title"] == "A room is free!"
    assert client.get("/notifications", headers=guest).json()["items"][0]["title"] == "Payment time ran out"


def _stay_body(**over):
    body = {"name": f"Test Stay {uuid.uuid4().hex[:6]}", "place": "Goa, India", "category": "Villa", "currency": "INR",
            "description": "A test villa.", "amenities": ["Pool", "pool", "Wi-Fi"], "image": "/images/stay-1.jpg",
            "rooms": [{"name": "Garden Room", "beds": "1 queen bed", "price": 5000, "units": 3}]}
    body.update(over)
    return body


def _book(headers, room_id, days_ahead=40, nights=2):
    cin = date.today() + timedelta(days=days_ahead)
    return client.post("/bookings", headers=headers, json={"room_id": room_id, "check_in": cin.isoformat(),
                       "check_out": (cin + timedelta(days=nights)).isoformat(), "guests": 2})


def test_owner_creates_edits_and_hides_a_property():
    owner = login("owner@staytour.demo")
    r = client.post("/owner/properties", headers=owner, json=_stay_body())
    assert r.status_code == 201, r.text
    stay = r.json()
    room = stay["rooms"][0]
    assert stay["amenities"] == ["Pool", "Wi-Fi"] and stay["reviews"] == 0 and room["units"] == 3

    # public right away, with 3 free rooms
    pub = client.get(f"/stays/{stay['slug']}").json()
    assert pub["rooms"][0]["total"] == 3 and pub["rooms"][0]["available"] == 3
    assert stay["id"] in [s["id"] for s in client.get("/owner/properties", headers=owner).json()]

    # a guest books it; price edits do not change old bookings
    guest = login("guest@staytour.demo")
    b = _book(guest, room["id"])
    assert b.status_code == 201 and b.json()["total_amount"] == 10000
    e = client.put(f"/owner/properties/{stay['id']}/rooms/{room['id']}", headers=owner, json={"price": 6000, "units": 5})
    assert e.status_code == 200, e.text
    assert e.json()["rooms"][0]["price"] == 6000 and e.json()["rooms"][0]["units"] == 5
    # shrinking removes only unbooked rooms, so the booked one stays; deleting and a currency change are blocked
    small = client.put(f"/owner/properties/{stay['id']}/rooms/{room['id']}", headers=owner, json={"units": 1})
    assert small.status_code == 200 and small.json()["rooms"][0]["units_with_bookings"] == 1
    assert client.delete(f"/owner/properties/{stay['id']}/rooms/{room['id']}", headers=owner).status_code == 409
    assert client.delete(f"/owner/properties/{stay['id']}", headers=owner).status_code == 409
    assert client.put(f"/owner/properties/{stay['id']}", headers=owner, json={"currency": "USD"}).status_code == 409
    # a second room type, then it can be deleted again (no bookings)
    added = client.post(f"/owner/properties/{stay['id']}/rooms", headers=owner,
                        json={"name": "Pool Suite", "beds": "1 king bed", "price": 9000, "units": 2})
    assert added.status_code == 201
    suite = next(x for x in added.json()["rooms"] if x["name"] == "Pool Suite")
    assert client.delete(f"/owner/properties/{stay['id']}/rooms/{suite['id']}", headers=owner).status_code == 200
    # hide: disappears from the public pages and cannot be booked
    h = client.put(f"/owner/properties/{stay['id']}", headers=owner, json={"is_active": False})
    assert h.status_code == 200 and h.json()["is_active"] is False
    assert client.get(f"/stays/{stay['slug']}").status_code == 404
    assert stay["id"] not in [s["id"] for s in client.get("/stays").json()]
    assert _book(guest, room["id"], days_ahead=80).status_code == 404
    client.put(f"/owner/properties/{stay['id']}", headers=owner, json={"is_active": True})
    assert client.get(f"/stays/{stay['slug']}").status_code == 200


def test_owner_can_delete_a_property_without_bookings():
    owner = login("owner@staytour.demo")
    stay = client.post("/owner/properties", headers=owner, json=_stay_body()).json()
    assert client.delete(f"/owner/properties/{stay['id']}", headers=owner).status_code == 200
    assert client.get(f"/stays/{stay['slug']}").status_code == 404


def test_only_the_owner_can_manage_a_property():
    owner = login("owner@staytour.demo")
    stay = client.post("/owner/properties", headers=owner, json=_stay_body()).json()
    rid = stay["rooms"][0]["id"]
    guest, other, admin = login("guest@staytour.demo"), login("owner2@staytour.demo"), login("admin@staytour.demo")
    assert client.post("/owner/properties", headers=guest, json=_stay_body()).status_code == 403
    assert client.post("/owner/properties", json=_stay_body()).status_code == 401
    base = f"/owner/properties/{stay['id']}"
    assert client.put(base, headers=other, json={"name": "Hacked"}).status_code == 404
    assert client.delete(base, headers=other).status_code == 404
    assert client.put(f"{base}/rooms/{rid}", headers=other, json={"price": 1}).status_code == 404
    assert client.post(f"{base}/rooms", headers=other, json={"name": "X1", "beds": "1 bed", "price": 5, "units": 1}).status_code == 404
    assert stay["id"] in [s["id"] for s in client.get("/owner/properties", headers=admin).json()]
    assert stay["id"] not in [s["id"] for s in client.get("/owner/properties", headers=other).json()]
    # a room id from another property is not found under my own property
    mine = client.post("/owner/properties", headers=other, json=_stay_body()).json()
    assert client.put(f"/owner/properties/{mine['id']}/rooms/{rid}", headers=other, json={"price": 1}).status_code == 404


def test_property_input_is_validated():
    owner = login("owner@staytour.demo")
    room = {"name": "Room", "beds": "1 bed", "price": 100, "units": 1}
    for bad in (
        {"currency": "XXX"}, {"place": "Nowhere"}, {"category": "Castle"}, {"image": "javascript:alert(1)"},
        {"image": "/images/../secret"}, {"name": "ab"}, {"rooms": []},
        {"rooms": [{**room, "price": 0}]}, {"rooms": [{**room, "units": 0}]}, {"rooms": [{**room, "units": 101}]},
    ):
        assert client.post("/owner/properties", headers=owner, json=_stay_body(**bad)).status_code == 422, bad
    stay = client.post("/owner/properties", headers=owner, json=_stay_body()).json()
    names = [p["name"] for p in client.get("/dashboard/summary", headers=owner).json()["properties"]]
    assert stay["name"] in names


def test_demo_refresh_moves_demo_bookings_forward_and_is_protected(monkeypatch):
    from app.config import settings
    from app.demo import refresh_demo_dates
    assert client.post("/internal/refresh-demo").status_code == 404  # off without JOB_KEY
    monkeypatch.setattr(settings, "job_key", "k" * 20)
    assert client.post("/internal/refresh-demo", headers={"X-Job-Key": "wrong"}).status_code == 403
    with SessionLocal() as db:
        original_anchor = db.get(AppMeta, "demo_anchor_date").value
        before = db.scalar(select(func.min(Booking.check_in)).where(Booking.is_seed.is_(True)))
        moved = 0
        try:
            result = refresh_demo_dates(db, today=date.fromisoformat(original_anchor) + timedelta(days=9))
            moved = result["moved_days"]
            assert moved == 9
            after = db.scalar(select(func.min(Booking.check_in)).where(Booking.is_seed.is_(True)))
            assert (after - before).days == 9
            assert refresh_demo_dates(db, today=date.fromisoformat(original_anchor))["moved_days"] == 0  # never goes back
        finally:  # put the demo data back exactly as it was
            if moved:  # two steps (far away first), the same way the real refresh moves rows
                for d in (100_000, -100_000 - moved):
                    db.execute(text("UPDATE bookings SET check_in = check_in + :d, check_out = check_out + :d, "
                                    "created_at = created_at + make_interval(days => :d), "
                                    "paid_at = paid_at + make_interval(days => :d) WHERE is_seed"), {"d": d})
            db.get(AppMeta, "demo_anchor_date").value = original_anchor
            db.commit()



def test_razorpay_order_verify_and_refund(monkeypatch):
    import hashlib, hmac
    from app.config import settings
    from app import payments
    monkeypatch.setattr(settings, "razorpay_key_id", "rzp_test_abc")
    monkeypatch.setattr(settings, "razorpay_key_secret", "s" * 20)
    calls = []
    monkeypatch.setattr(payments.Razorpay, "_call", lambda self, path, body: calls.append((path, body)) or {"id": "order_TEST1"})
    guest = login("guest@staytour.demo")
    assert client.get("/payments/config").json()["razorpay"] is True
    room = next(r for r in client.get("/stays/marigold-haveli").json()["rooms"] if r["available"] > 0)
    b = _book(guest, room["id"], days_ahead=120)
    assert b.status_code == 201
    bid, amount = b.json()["id"], b.json()["total_amount"]
    cur = b.json()["currency"]
    o = client.post(f"/payments/{bid}/razorpay/order", headers=guest)
    if cur != "INR":
        assert o.status_code == 422
        return
    assert o.status_code == 200 and o.json()["order_id"] == "order_TEST1" and o.json()["amount"] == amount * 100
    assert calls[0][1]["amount"] == amount * 100  # the price comes from our database
    sig = lambda oid, pid: hmac.new(b"s" * 20, f"{oid}|{pid}".encode(), hashlib.sha256).hexdigest()
    bad = {"razorpay_order_id": "order_TEST1", "razorpay_payment_id": "pay_X", "razorpay_signature": "nope"}
    assert client.post(f"/payments/{bid}/razorpay/verify", headers=guest, json=bad).status_code == 402
    wrong_order = {"razorpay_order_id": "order_OTHER", "razorpay_payment_id": "pay_X", "razorpay_signature": sig("order_OTHER", "pay_X")}
    assert client.post(f"/payments/{bid}/razorpay/verify", headers=guest, json=wrong_order).status_code == 402
    good = {"razorpay_order_id": "order_TEST1", "razorpay_payment_id": "pay_X", "razorpay_signature": sig("order_TEST1", "pay_X")}
    done = client.post(f"/payments/{bid}/razorpay/verify", headers=guest, json=good)
    assert done.status_code == 200 and done.json()["payment_status"] == "paid"
    # cancelling asks Razorpay for a refund
    c = client.post(f"/bookings/{bid}/cancel", headers=guest)
    assert c.status_code == 200 and c.json()["payment_status"] == "refunded"
    assert calls[-1][0] == "/payments/pay_X/refund"


def test_settings_update_profile_and_change_password():
    email = f"test-{uuid.uuid4().hex[:8]}@example.com"
    body = {"name": "Test Settings", "email": email, "password": "StrongPass1", "phone": "+919876543210", "role": "customer"}
    token = client.post("/auth/register", json=body).json()["access_token"]
    h = {"Authorization": f"Bearer {token}"}

    r = client.put("/auth/me", headers=h, json={"name": "  New Name ", "phone": "+44 7700 900123"})
    assert r.status_code == 200 and r.json()["name"] == "New Name" and r.json()["phone"] == "+447700900123"
    assert client.put("/auth/me", headers=h, json={"name": "X", "phone": "123"}).status_code == 422

    assert client.post("/auth/change-password", headers=h, json={"current_password": "wrong-pass", "new_password": "BrandNew123"}).status_code == 400
    assert client.post("/auth/change-password", headers=h, json={"current_password": "StrongPass1", "new_password": "StrongPass1"}).status_code == 400
    assert client.post("/auth/change-password", headers=h, json={"current_password": "StrongPass1", "new_password": "short"}).status_code == 422
    assert client.post("/auth/change-password", headers=h, json={"current_password": "StrongPass1", "new_password": "BrandNew123"}).status_code == 200
    assert client.post("/auth/login", json={"email": email, "password": "StrongPass1"}).status_code == 401
    assert client.post("/auth/login", json={"email": email, "password": "BrandNew123"}).status_code == 200


def test_demo_accounts_keep_their_password_but_can_edit_details():
    from app.demo import reset_demo_profiles

    h = login("guest@staytour.demo")
    try:
        r = client.put("/auth/me", headers=h, json={"name": "Visitor Name", "phone": "+919876543210"})
        assert r.status_code == 200 and r.json()["name"] == "Visitor Name"
        r = client.post("/auth/change-password", headers=h, json={"current_password": PASSWORD, "new_password": "Hacked12345"})
        assert r.status_code == 403
        login("guest@staytour.demo")  # the shared password still works
    finally:
        with SessionLocal() as db:
            reset_demo_profiles(db)  # what the daily job does
    assert client.get("/auth/me", headers=h).json()["name"] == "Demo Guest"
