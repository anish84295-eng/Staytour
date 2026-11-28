from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import settings
from app.routers import auth, bookings, dashboard, stays

app = FastAPI(title="Staytour API", version="0.2.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_methods=["GET", "POST"],
    allow_headers=["Authorization", "Content-Type"],
)

app.include_router(auth.router)
app.include_router(stays.router)
app.include_router(bookings.router)
app.include_router(dashboard.router)


@app.get("/health")
def health():
    # Used by UptimeRobot. It must NOT touch the database (the free database sleeps).
    return {"status": "ok", "service": "staytour-api", "version": "0.2.0"}
