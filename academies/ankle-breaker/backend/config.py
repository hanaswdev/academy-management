import os

from dotenv import load_dotenv

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
load_dotenv(os.path.join(BASE_DIR, ".env"))

ACADEMY_SCHEMA = "ankle_breaker"
STAFF_ROLES = ("owner", "developer", "branch_manager", "manager", "coach", "staff")
# 원장(학원 관리 시스템이 정한 한 명)과 개발자는 모든 지점・모든 메뉴에 접근한다
SUPER_ROLES = ("owner", "developer")
BRANCH_ROLES = ("branch_manager", "manager", "coach", "staff")


def _int(name, default):
    return int(os.getenv(name) or default)


def _list(name):
    return [v.strip() for v in os.getenv(name, "").split(",") if v.strip()]


class Config:
    ENV = os.getenv("FLASK_ENV", "production")

    JWT_SECRET_KEY = os.getenv("JWT_SECRET_KEY", "")
    JWT_ALGORITHM = os.getenv("JWT_ALGORITHM", "HS256")
    JWT_ACCESS_TOKEN_EXPIRES = _int("JWT_ACCESS_TOKEN_EXPIRES", 900)
    JWT_REFRESH_TOKEN_EXPIRES = _int("JWT_REFRESH_TOKEN_EXPIRES", 604800)
    # Flask-JWT-Extended (academy-management admin과 같은 방식). 토큰은 localStorage에 두고 헤더·본문으로 받는다.
    JWT_TOKEN_LOCATION = ["headers", "json"]
    JWT_REFRESH_JSON_KEY = "refresh_token"
    JWT_ENCODE_AUDIENCE = os.getenv("ACADEMY_SLUG", "ankle-breaker")
    JWT_DECODE_AUDIENCE = JWT_ENCODE_AUDIENCE

    DB_HOST = os.getenv("DB_HOST", "127.0.0.1")
    DB_PORT = _int("DB_PORT", 5432)
    DB_USER = os.getenv("DB_USER", "")
    DB_PASSWORD = os.getenv("DB_PASSWORD", "")
    DB_ACADEMY_NAME = os.getenv("DB_ACADEMY_NAME", "academy")
    DB_ADMIN_SCHEMA = os.getenv("DB_ADMIN_SCHEMA", "admin")
    DB_POOL_MAX = _int("DB_POOL_MAX", 10)

    ACADEMY_SLUG = os.getenv("ACADEMY_SLUG", "ankle-breaker")
    BASE_URL = os.getenv("BASE_URL", "")
    FRONTEND_URL_PATTERN = os.getenv("FRONTEND_URL_PATTERN", "")
    CORS_ORIGINS = _list("CORS_ORIGINS")

    # admin(academy-management) 서비스 API. 같은 서버면 127.0.0.1:5001을 직접 부른다 (SYSTEM.md).
    ADMIN_API_URL = os.getenv("ADMIN_API_URL", "http://127.0.0.1:5001").rstrip("/")
    ADMIN_API_KEY = os.getenv("ADMIN_API_KEY", "")
    ADMIN_API_TIMEOUT = _int("ADMIN_API_TIMEOUT", 10)

    SMTP_HOST =os.getenv("SMTP_HOST", "smtp.gmail.com")
    SMTP_PORT = _int("SMTP_PORT", 465)
    SMTP_USER = os.getenv("SMTP_USER", "")
    SMTP_PASSWORD = os.getenv("SMTP_PASSWORD", "")

    SOLAPI_API_KEY = os.getenv("SOLAPI_API_KEY", "")
    SOLAPI_API_SECRET = os.getenv("SOLAPI_API_SECRET", "")

    # 공휴일: 공공데이터포털 한국천문연구원 특일 정보(getRestDeInfo) 서비스 키(Decoding 키). 없으면 holidays 라이브러리로 계산한다.
    HOLIDAY_API_KEY = os.getenv("HOLIDAY_API_KEY", "")

    UPLOAD_DIR = os.path.join(BASE_DIR, "uploads")
    # 개인정보 파일(보험 증명서 등, 00_COMMON.md §5) — nginx가 내려주지 않는 폴더. GET /api/files/{id}로만 준다.
    PRIVATE_UPLOAD_DIR = os.path.join(BASE_DIR, "private_uploads")
    MAX_CONTENT_LENGTH = 10 * 1024 * 1024
