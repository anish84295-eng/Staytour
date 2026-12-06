# Staytour

A stay-booking website (hotels, resorts, farmhouses, villas, palaces, homestays) with three kinds of users: **guest**, **owner** and **admin**.
Built as a full-stack portfolio project: React + TypeScript frontend, FastAPI + PostgreSQL backend.

**Live demo:** _add your Vercel link here_  ·  **API docs:** _your Render link_/docs

## Try it (demo logins, password `Demo@12345`)

| Role | Email | What to look at |
|---|---|---|
| Guest | `guest@staytour.demo` | Search, book, pay with a test card, review, waitlist, notifications |
| Owner | `owner@staytour.demo` | Live dashboard, add / edit / hide properties and rooms |
| Admin | `admin@staytour.demo` | Everything across all properties |

Test cards (no real money is used): `4242 4242 4242 4242` succeeds · `4000 0000 0000 0002` is declined · `4000 0000 0000 9995` has insufficient funds. Any future expiry and any CVV.

## Features

- Search by place, category and dates; real availability per room
- Booking with a 15-minute payment hold; unpaid bookings expire and free the room
- Test-mode payments behind a provider interface (a real gateway can be added without touching the booking code); refunds on cancel
- Waitlist for sold-out rooms, with notifications when a room frees up
- Reviews only from guests who really stayed (one per booking); ratings update live
- Owner dashboard with real revenue, occupancy and guest contact details; owners add and manage their own properties, rooms, photos
- Multi-currency prices, destination guides, airport/station pickup info
- Works on phone and desktop

## How it is built (and why)

- **No double bookings, even under load.** PostgreSQL itself refuses overlapping bookings for the same room (an exclusion constraint). A test fires 50 simultaneous requests for the last room: exactly one wins.
- **Security basics:** bcrypt password hashes, JWT login tokens, role checks on every protected route, rate limits on login / payment / review / property writes, the same error for a wrong email and a wrong password, other people's data answers "not found", CORS restricted to the site's own address, secrets only in environment variables.
- **Demo data is protected** (demo bookings cannot be cancelled) and a daily job moves its dates forward so the demo never looks stale.
- **28 automated tests** (`pytest`) cover booking, payments, reviews, waitlist, notifications, owner management and permissions.

## Run it on your computer

Needs Python 3.12+, Node 20+ and a PostgreSQL database (a free [Neon](https://neon.tech) one works).

```bash
# backend
cd backend
python -m venv .venv && .venv/Scripts/activate        # Windows PowerShell: .venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env                                   # then fill in DATABASE_URL and JWT_SECRET
python -m alembic upgrade head
python -m app.seed                                     # demo data
python -m uvicorn app.main:app --reload                # http://127.0.0.1:8000/docs

# frontend (second terminal)
cd frontend
npm install
npm run dev                                            # http://localhost:5173
```

Run the tests: `cd backend && pytest -q`

Optional frontend settings in `frontend/.env`: `VITE_API_URL` (backend address, for the live site) and `VITE_CLOUDINARY_CLOUD` + `VITE_CLOUDINARY_PRESET` (turns on photo upload for owners).

## Tech

React 19, TypeScript, Vite, Tailwind CSS · FastAPI, SQLAlchemy 2, Alembic, PostgreSQL (Neon) · pytest · Vercel + Render + GitHub Actions.

## Honest notes

Payments run in **test mode** only. The payment code is built so a real gateway (for example Razorpay) can be plugged in.
