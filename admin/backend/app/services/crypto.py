import hashlib
import secrets

from cryptography.fernet import Fernet
from flask import current_app


def sha256(value):
    return hashlib.sha256(value.encode()).hexdigest()


def random_token(nbytes=32):
    return secrets.token_urlsafe(nbytes)


def _fernet():
    key = current_app.config.get("ENCRYPTION_KEY")
    if not key:
        raise RuntimeError("ENCRYPTION_KEY is not configured")
    return Fernet(key.encode())


def encrypt(value):
    return _fernet().encrypt(value.encode()).decode() if value else None


def decrypt(token):
    return _fernet().decrypt(token.encode()).decode() if token else None


def mask(value, visible=4):
    if not value:
        return None
    return "****" + value[-visible:] if len(value) > visible else "****"
