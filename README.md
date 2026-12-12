# Staytour

Book hotels, resorts, villas, farmhouses and palaces, or list your own property. A full-stack project with a **FastAPI** backend, **PostgreSQL** database and a **React** frontend.

**Live demo:** https://staytour.vercel.app &nbsp;|&nbsp; **API docs:** https://staytour-06ww.onrender.com/docs

> The free server sleeps when unused, so the very first load can take up to a minute. After that it is fast.

## Try it

Log in with any demo account. Password for all: `Demo@12345`

| Role | Email |
|---|---|
| Guest | `guest@staytour.demo` |
| Owner | `owner@staytour.demo` |
| Admin | `admin@staytour.demo` |

Payments run in **test mode**: pick Netbanking in the Razorpay window and press Success. No real money is used.

## What it does

- **Guests:** search stays, book a room, pay online, write reviews, join a waitlist for sold-out rooms, get notifications
- **Owners:** add and manage properties and rooms, see live bookings and revenue on a dashboard
- **Safe booking:** the database itself blocks double bookings, even when many people book at the same moment
- **Real payments flow:** Razorpay checkout (UPI, cards, net banking) with server-side payment verification
- Works on phone and desktop

## Built with

FastAPI, SQLAlchemy, PostgreSQL, React, TypeScript, Tailwind CSS, Razorpay, pytest (29 tests)

## Run it locally

```bash
# backend
cd backend
python -m venv .venv && .venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env        # add your DATABASE_URL and JWT_SECRET
python -m alembic upgrade head
python -m app.seed
python -m uvicorn app.main:app --reload

# frontend (new terminal)
cd frontend
npm install
npm run dev
```

Open http://localhost:5173. API docs: http://127.0.0.1:8000/docs. Tests: `cd backend && python -m pytest -q`.
