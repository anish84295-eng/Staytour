"""Fill the database with demo data.

    python -m app.seed            (only if the database is empty)
    python -m app.seed --reset    (delete everything and start again)

Demo bookings are marked is_seed=True, so nobody can cancel or change them.
"""
import random
import sys
from datetime import date, datetime, timedelta, timezone

from app.demo import remember_seed_day

from sqlalchemy import func, select, text

from app.db import SessionLocal
from app.models import Booking, Review, RoomType, RoomUnit, Stay, User
from app.security import hash_password

DEMO_PASSWORD = "Demo@12345"

USERS = [
    ("Demo Guest", "guest@staytour.demo", "customer"),
    ("Demo Owner", "owner@staytour.demo", "owner"),
    ("Second Owner", "owner2@staytour.demo", "owner"),
    ("Demo Admin", "admin@staytour.demo", "admin"),
]

# owner: 1 = owner@staytour.demo, 2 = owner2@staytour.demo
# rooms: (name, beds, price, total rooms, rooms sold today)
STAYS = [
    dict(slug="bamboo-pool-retreat", name="Bamboo Pool Retreat", place="Bali, Indonesia", category="Villa",
         currency="USD", rating=4.8, reviews=214, image="/images/stay-1.jpg",
         bg="linear-gradient(135deg,#7fb685,#2f5d3a)", owner=1,
         description="Handcrafted bamboo pavilions around a private pool, surrounded by rice terraces. Slow mornings, tropical breakfasts and quiet evenings.",
         amenities=["Private pool", "Free Wi-Fi", "Breakfast included", "Air conditioning", "Airport pickup", "Garden"],
         rooms=[("Bamboo Pavilion", "1 king bed", 180, 6, 4), ("Pool Villa", "2 queen beds", 290, 4, 1)]),
    dict(slug="marigold-haveli", name="The Marigold Haveli", place="Jaipur, India", category="Palace",
         currency="INR", rating=4.8, reviews=168, image="/images/stay-2.jpg",
         bg="linear-gradient(135deg,#d9a066,#7a3e2b)", owner=1,
         description="A restored royal haveli with sandstone courtyards, carved balconies and a rooftop view of the Pink City. Rajasthani dinners are served in the garden.",
         amenities=["Courtyard garden", "Free Wi-Fi", "Breakfast included", "Air conditioning", "Station pickup", "Spa"],
         rooms=[("Heritage Room", "1 king bed", 9500, 10, 6), ("Royal Suite", "1 king bed + lounge", 16500, 3, 2)]),
    dict(slug="cedar-lane-villa", name="Cedar Lane Villa", place="Lake District, UK", category="Villa",
         currency="GBP", rating=4.9, reviews=97, image="/images/stay-3.jpg",
         bg="linear-gradient(135deg,#9db4c0,#3d5a6c)", owner=1,
         description="A lakeside stone villa with mountain views, log fires and a private jetty. Walk straight out onto the fells or take a boat across the water.",
         amenities=["Lake view", "Free Wi-Fi", "Fireplace", "Free parking", "Kitchen", "Pets welcome"],
         rooms=[("Lakeview Room", "1 king bed", 240, 3, 2), ("Family Suite", "2 double beds", 360, 2, 0)]),
    dict(slug="skyline-suites", name="Skyline Suites", place="Dubai, UAE", category="Hotel",
         currency="AED", rating=4.7, reviews=532, image="/images/stay-4.jpg",
         bg="linear-gradient(135deg,#e3c58f,#8a6a3a)", owner=2,
         description="High-floor suites in the heart of downtown with a rooftop pool, a gym and views of the tallest tower in the world.",
         amenities=["Rooftop pool", "Free Wi-Fi", "Gym", "Air conditioning", "Airport pickup", "Restaurant"],
         rooms=[("City Suite", "1 king bed", 780, 40, 28), ("Skyline Penthouse", "2 king beds", 1900, 5, 5)]),
    dict(slug="maple-garden-stay", name="Maple Garden Stay", place="Kyoto, Japan", category="Homestay",
         currency="JPY", rating=4.8, reviews=143, image="/images/stay-5.jpg",
         bg="linear-gradient(135deg,#d99aa0,#7d3f50)", owner=2,
         description="A traditional wooden house next to a quiet garden. Tatami rooms, tea in the morning and a short walk to the old temples.",
         amenities=["Japanese garden", "Free Wi-Fi", "Tatami rooms", "Tea service", "Station pickup", "Bicycles"],
         rooms=[("Tatami Room", "2 futons", 18000, 4, 1), ("Garden Suite", "3 futons", 27000, 2, 1)]),
    dict(slug="palm-grove-farmhouse", name="Palm Grove Farmhouse", place="Alibaug, India", category="Farmhouse",
         currency="INR", rating=4.6, reviews=121, image="/images/stay-6.jpg",
         bg="linear-gradient(135deg,#e8a56a,#9a4a3a)", owner=2,
         description="A relaxed farmhouse with a pool among coconut palms, a short drive from the beach. Ideal for family weekends and small groups.",
         amenities=["Swimming pool", "Free Wi-Fi", "Home-cooked meals", "Free parking", "Lawn", "Pets welcome"],
         rooms=[("Garden Room", "1 queen bed", 6200, 5, 3), ("Pool-side Suite", "1 king bed", 8900, 3, 0)]),
]

GUESTS = [
    "Aarav Mehta", "Emily Clarke", "Yuki Tanaka", "Omar Hassan", "Sofia Rossi", "Liam Walker",
    "Priya Nair", "Hana Sato", "Noah Brown", "Fatima Khan", "Lucas Martin", "Ananya Rao",
]


REVIEW_TEXTS = [
    (5, "Beautiful place and very kind hosts. The room was spotless and the breakfast was excellent."),
    (5, "Exactly as in the photos. Quiet, comfortable and great value. We would love to come back."),
    (4, "Lovely stay and a great location. Check-in was smooth. Hot water took a minute to warm up."),
    (5, "The staff went out of their way to help with our pickup and local tips. Highly recommended."),
    (4, "Very clean rooms and a peaceful setting. A little hard to find at night, but worth it."),
    (5, "One of the best stays of our trip. The view in the morning was unforgettable."),
]


def reset(db) -> None:
    db.execute(text("TRUNCATE app_meta, notifications, waitlist, reviews, bookings, room_units, room_types, stays, users RESTART IDENTITY CASCADE"))
    db.commit()


def seed(db) -> None:
    rng = random.Random(42)  # same demo data every time
    today = date.today()
    now = datetime.now(timezone.utc)

    users = []
    for name, email, role in USERS:
        u = User(name=name, email=email, password_hash=hash_password(DEMO_PASSWORD), role=role,
              phone=f"+9198000000{len(users) + 1:02d}")
        db.add(u)
        users.append(u)
    db.flush()
    owners = {1: users[1], 2: users[2]}

    n = 0
    for s in STAYS:
        stay = Stay(
            slug=s["slug"], name=s["name"], place=s["place"], category=s["category"], currency=s["currency"],
            rating=s["rating"], review_count=s["reviews"], image=s["image"], bg=s["bg"],
            description=s["description"], amenities=s["amenities"], owner_id=owners[s["owner"]].id,
        )
        db.add(stay)
        db.flush()
        for name, beds, price, total, sold in s["rooms"]:
            room = RoomType(stay_id=stay.id, name=name, beds=beds, price=price)
            db.add(room)
            db.flush()
            units = []
            for i in range(total):
                unit = RoomUnit(room_type_id=room.id, label=f"{name} {i + 1}")
                db.add(unit)
                units.append(unit)
            db.flush()

            def add(unit, check_in, check_out, status, created_days_ago, is_cancelled=False):
                nonlocal n
                n += 1
                nights = (check_out - check_in).days
                db.add(Booking(
                    user_id=None, unit_id=unit.id, guest_name=GUESTS[n % len(GUESTS)],
                    check_in=check_in, check_out=check_out, guests=rng.randint(1, 4),
                    status="cancelled" if is_cancelled else status,
                    total_amount=price * nights, currency=stay.currency, is_seed=True,
                    payment_status="unpaid" if is_cancelled else "paid",
                    created_at=now - timedelta(days=created_days_ago, hours=rng.randint(0, 10)),
                ))

            for i in range(sold):  # rooms that are busy today
                cin = today - timedelta(days=i % 3)
                cout = today + timedelta(days=1 + i % 4)
                add(units[i], cin, cout, "checked_in" if cin < today else "confirmed", rng.randint(0, 6))
            for i, unit in enumerate(units[: max(1, total // 3)]):  # later bookings
                cin = today + timedelta(days=8 + i * 3)
                add(unit, cin, cin + timedelta(days=2 + i % 3), "confirmed", rng.randint(0, 6))
            add(units[-1], today + timedelta(days=3), today + timedelta(days=5), "confirmed", 1, is_cancelled=True)
    db.flush()

    # A finished stay for the demo guest, so a recruiter can try writing a review right away.
    guest = users[0]
    for slug in ("marigold-haveli", "bamboo-pool-retreat"):
        stay = db.scalar(select(Stay).where(Stay.slug == slug))
        room = db.scalar(select(RoomType).where(RoomType.stay_id == stay.id).order_by(RoomType.id))
        unit = db.scalar(select(RoomUnit).where(RoomUnit.room_type_id == room.id).order_by(RoomUnit.id))
        db.add(Booking(
            user_id=guest.id, unit_id=unit.id, guest_name=guest.name,
            check_in=today - timedelta(days=21), check_out=today - timedelta(days=18), guests=2,
            status="completed", payment_status="paid", total_amount=room.price * 3,
            currency=stay.currency, is_seed=True, created_at=now - timedelta(days=30),
        ))

    # A few sample reviews for every stay (they are already part of the stay's rating and count).
    for stay in db.scalars(select(Stay)).all():
        for i in range(3):
            rating, comment = REVIEW_TEXTS[(stay.id + i) % len(REVIEW_TEXTS)]
            db.add(Review(stay_id=stay.id, user_id=None, booking_id=None,
                          author_name=GUESTS[(stay.id * 3 + i) % len(GUESTS)], rating=rating, comment=comment,
                          created_at=now - timedelta(days=5 + i * 9)))
    remember_seed_day(db, today)
    db.commit()


def main() -> None:
    with SessionLocal() as db:
        if "--reset" in sys.argv:
            reset(db)
        elif db.scalar(select(func.count(User.id))):
            print("Database already has data. Use --reset to delete it and seed again.")
            return
        seed(db)
        print("Demo data added. Demo password for all demo users:", DEMO_PASSWORD)


if __name__ == "__main__":
    main()
