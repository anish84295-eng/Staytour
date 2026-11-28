# Staytour API (FastAPI + PostgreSQL)

## First time setup (Windows PowerShell, inside the `backend` folder)

```powershell
.venv\Scripts\Activate.ps1
pip install -r requirements.txt
copy .env.example .env        # then open .env and fill in DATABASE_URL and JWT_SECRET
alembic upgrade head          # creates the tables
python -m app.seed            # adds demo stays, rooms, users and bookings
uvicorn app.main:app --reload # API on http://127.0.0.1:8000  (docs: /docs)
```

Demo logins (password for all: `Demo@12345`):
guest@staytour.demo, owner@staytour.demo, owner2@staytour.demo, admin@staytour.demo

## Tests
```powershell
pytest
```
Includes a test where 50 people book the last room at the same time and only one wins.

## Main endpoints
- POST /auth/register, POST /auth/login, GET /auth/me
- GET /stays?q=&category=&check_in=&check_out=, GET /stays/{slug}
- POST /bookings, GET /bookings/me, POST /bookings/{id}/cancel
- GET /dashboard/summary (owner and admin)
- GET /health (for UptimeRobot, does not touch the database)
