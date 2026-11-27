import hmac
from datetime import datetime, timezone
from functools import wraps

from flask import g, request
from sqlalchemy import select

from app.errors import ApiError
from app.extensions import db
from app.models import Academy
from app.services.crypto import random_token, sha256

PREFIX = "ak_"


def issue(academy):
    """Assign a new API key to the academy and return the plaintext (shown once)."""
    key = PREFIX + random_token(32)
    academy.api_key_prefix = key[:8]
    academy.api_key_hash = sha256(key)
    academy.api_key_issued_at = datetime.now(timezone.utc)
    return key


def require_api_key(allow_inactive=False):
    def decorator(fn):
        @wraps(fn)
        def wrapper(*args, **kwargs):
            slug = request.headers.get("X-Academy-Slug", "")
            key = request.headers.get("X-Api-Key", "")
            academy = db.session.execute(select(Academy).where(Academy.slug == slug)).scalar_one_or_none() if slug else None
            if not academy or not academy.api_key_hash or not key or not hmac.compare_digest(academy.api_key_hash, sha256(key)):
                raise ApiError(401, "UNAUTHORIZED", "API Key가 올바르지 않습니다.")
            if academy.status != "active" and not allow_inactive:
                raise ApiError(403, "ACADEMY_INACTIVE", "비활성 상태의 학원입니다.")
            g.academy = academy
            return fn(*args, **kwargs)

        return wrapper

    return decorator
