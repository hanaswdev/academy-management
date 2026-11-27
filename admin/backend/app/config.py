import os
from datetime import timedelta
from pathlib import Path

from dotenv import load_dotenv
from sqlalchemy.engine import URL

BASE_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BASE_DIR / ".env")


def _bool(name, default=False):
    raw = (os.getenv(name) or "").strip().lower()
    return raw in ("1", "true", "yes", "on") if raw else default


def _int(name, default):
    """빈 값(`KEY=`)이면 기본값을 쓴다."""
    raw = (os.getenv(name) or "").strip()
    return int(raw) if raw else default


ADMIN_SCHEMA = os.getenv("DB_ADMIN_SCHEMA", "admin")


def database_url(db_name=None):
    return URL.create(
        "postgresql+psycopg",
        username=os.getenv("DB_USER"),
        password=os.getenv("DB_PASSWORD"),
        host=os.getenv("DB_HOST", "127.0.0.1"),
        port=_int("DB_PORT", 5432),
        database=db_name or os.getenv("DB_NAME", "academy"),
    )


class Config:
    ENV = os.getenv("FLASK_ENV", "production")
    DEBUG = ENV == "development"
    TESTING = False

    FRONTEND_URL = os.getenv("FRONTEND_URL", "http://localhost:5002").rstrip("/")

    SQLALCHEMY_DATABASE_URI = database_url()
    SQLALCHEMY_ENGINE_OPTIONS = {"pool_pre_ping": True}
    ADMIN_SCHEMA = ADMIN_SCHEMA
    DATABASE_DIR = BASE_DIR / "database"

    JWT_SECRET_KEY = os.getenv("JWT_SECRET_KEY")
    JWT_ALGORITHM = "HS256"
    JWT_ACCESS_TOKEN_EXPIRES = timedelta(seconds=_int("JWT_ACCESS_TOKEN_EXPIRES", 900))
    JWT_REFRESH_TOKEN_EXPIRES = timedelta(seconds=_int("JWT_REFRESH_TOKEN_EXPIRES", 604800))
    JWT_TOKEN_LOCATION = ["headers", "cookies"]
    JWT_COOKIE_SECURE = _bool("JWT_COOKIE_SECURE")
    JWT_COOKIE_SAMESITE = "Strict"
    JWT_COOKIE_CSRF_PROTECT = True
    JWT_REFRESH_COOKIE_PATH = "/api/auth"
    JWT_REFRESH_CSRF_COOKIE_PATH = "/"
    JWT_SESSION_COOKIE = False

    ENCRYPTION_KEY = os.getenv("ENCRYPTION_KEY")

    SMTP_HOST = os.getenv("SMTP_HOST", "smtp.gmail.com")
    SMTP_PORT = _int("SMTP_PORT", 465)
    SMTP_USER = os.getenv("SMTP_USER", "")
    SMTP_PASSWORD = os.getenv("SMTP_PASSWORD", "")
    SMTP_FROM = os.getenv("SMTP_FROM") or os.getenv("SMTP_USER", "")

    UPLOAD_DIR = Path(os.getenv("UPLOAD_DIR", "uploads"))
    if not UPLOAD_DIR.is_absolute():
        UPLOAD_DIR = BASE_DIR / UPLOAD_DIR
    MAX_UPLOAD_BYTES = 5 * 1024 * 1024
    MAX_CONTENT_LENGTH = 6 * 1024 * 1024

    LOG_RETENTION_DAYS = _int("LOG_RETENTION_DAYS", 730)
    PASSWORD_RESET_TTL = timedelta(minutes=30)

    SUPERADMIN_EMAIL = os.getenv("SUPERADMIN_EMAIL", "")
    SUPERADMIN_PASSWORD = os.getenv("SUPERADMIN_PASSWORD", "")


class TestConfig(Config):
    TESTING = True
    DEBUG = False
    SQLALCHEMY_DATABASE_URI = database_url(os.getenv("TEST_DB_NAME", "academy_test"))
    JWT_ACCESS_TOKEN_EXPIRES = timedelta(minutes=5)
