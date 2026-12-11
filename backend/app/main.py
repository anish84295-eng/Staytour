from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import settings
from app.routers import auth, bookings, dashboard, internal, notifications, owner, payments, reviews, stays, waitlist

app = FastAPI(title="Staytour API", version="0.6.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_methods=["GET", "POST", "PUT", "DELETE"],
    allow_headers=["Authorization", "Content-Type"],
)

app.include_router(auth.router)
app.include_router(stays.router)
app.include_router(bookings.router)
app.include_router(dashboard.router)
app.include_router(payments.router)
app.include_router(reviews.router)
app.include_router(waitlist.router)
app.include_router(notifications.router)
app.include_router(owner.router)
app.include_router(internal.router)


@app.api_route("/health", methods=["GET", "HEAD"], include_in_schema=False)
def health():
    # Used by UptimeRobot. It must NOT touch the database (the free database sleeps).
    return {"status": "ok", "service": "staytour-api", "version": "0.6.0"}
