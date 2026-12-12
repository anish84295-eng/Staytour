"""Endpoints for scheduled jobs (not for the website). Switched off unless JOB_KEY is set."""
import hmac

from fastapi import APIRouter, Depends, Header, HTTPException
from sqlalchemy.orm import Session

from app.config import settings
from app.db import get_db
from app.demo import refresh_demo_dates, reset_demo_profiles

router = APIRouter(prefix="/internal", tags=["internal"], include_in_schema=False)


@router.post("/refresh-demo")
def refresh_demo(x_job_key: str = Header(default=""), db: Session = Depends(get_db)):
    if len(settings.job_key) < 16:
        raise HTTPException(404, "Not found.")
    if not hmac.compare_digest(x_job_key.encode(), settings.job_key.encode()):
        raise HTTPException(403, "Wrong key.")
    result = refresh_demo_dates(db)
    result["profiles_reset"] = reset_demo_profiles(db)
    return result
