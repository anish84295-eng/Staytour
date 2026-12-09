import os

from dotenv import load_dotenv

load_dotenv()


def _database_url() -> str:
    url = os.environ.get("DATABASE_URL", "")
    if not url:
        raise RuntimeError("DATABASE_URL is missing. Copy .env.example to .env and fill it in.")
    # Neon gives "postgresql://..."; SQLAlchemy needs the psycopg driver name.
    if url.startswith("postgres://"):
        url = url.replace("postgres://", "postgresql+psycopg://", 1)
    elif url.startswith("postgresql://"):
        url = url.replace("postgresql://", "postgresql+psycopg://", 1)
    return url


def _jwt_secret() -> str:
    secret = os.environ.get("JWT_SECRET", "")
    if len(secret) < 16 or secret == "change-me":
        raise RuntimeError("JWT_SECRET is missing or too weak. Set a long random value in .env.")
    return secret


class Settings:
    database_url: str = _database_url()
    jwt_secret: str = _jwt_secret()
    job_key: str = os.environ.get("JOB_KEY", "")
    razorpay_key_id: str = os.environ.get("RAZORPAY_KEY_ID", "")
    razorpay_key_secret: str = os.environ.get("RAZORPAY_KEY_SECRET", "")
    jwt_hours: int = int(os.environ.get("JWT_HOURS", "12"))
    cors_origins: list[str] = [
        o.strip() for o in os.environ.get("CORS_ORIGINS", "http://localhost:5173").split(",") if o.strip()
    ]


settings = Settings()
