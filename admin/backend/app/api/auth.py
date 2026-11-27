from datetime import datetime, timezone

from flask import Blueprint, current_app, request
from flask_jwt_extended import (
    create_access_token,
    create_refresh_token,
    current_user,
    decode_token,
    get_jwt,
    jwt_required,
    set_refresh_cookies,
    unset_jwt_cookies,
)
from sqlalchemy import func, select, update
from werkzeug.security import check_password_hash, generate_password_hash

from app.errors import ApiError, ValidationError
from app.extensions import db
from app.models import AdminUser, PasswordResetToken, TokenBlocklist
from app.services.crypto import random_token, sha256
from app.services.mailer import send_password_reset
from app.utils.responses import iso, ok
from app.utils.validators import PASSWORD_RULE, json_body, utcnow, valid_password

bp = Blueprint("auth", __name__, url_prefix="/api/auth")


def serialize_user(user):
    return {"id": user.id, "email": user.email, "name": user.name, "last_login_at": iso(user.last_login_at)}


def _session_response(user, status=200):
    """Issue access token (body) + refresh token (httpOnly cookie)."""
    identity = str(user.id)
    resp, code = ok({"access_token": create_access_token(identity), "user": serialize_user(user)}, status)
    set_refresh_cookies(resp, create_refresh_token(identity))
    return resp, code


def _block(payload):
    if not db.session.execute(select(TokenBlocklist.id).where(TokenBlocklist.jti == payload["jti"])).first():
        db.session.add(
            TokenBlocklist(
                jti=payload["jti"],
                token_type=payload["type"],
                admin_user_id=int(payload["sub"]),
                expires_at=datetime.fromtimestamp(payload["exp"], timezone.utc),
            )
        )


_DUMMY_HASH = None


def _equalize_timing(password):
    """Run one hash check for unknown/inactive accounts so response time doesn't reveal whether the email exists."""
    global _DUMMY_HASH
    if _DUMMY_HASH is None:
        _DUMMY_HASH = generate_password_hash("timing-equalizer")
    check_password_hash(_DUMMY_HASH, password)


def _find_by_email(email):
    return db.session.execute(select(AdminUser).where(func.lower(AdminUser.email) == email.lower())).scalar_one_or_none()


def _check_new_password(new_password, user):
    if not valid_password(new_password):
        raise ValidationError({"new_password": PASSWORD_RULE})
    if check_password_hash(user.password_hash, new_password):
        raise ValidationError({"new_password": "현재 비밀번호와 다른 비밀번호를 입력하세요."})


def _set_password(user, new_password):
    user.password_hash = generate_password_hash(new_password)
    user.password_changed_at = utcnow()


@bp.post("/login")
def login():
    data = json_body()
    email, password = str(data.get("email") or "").strip(), data.get("password") or ""
    if not email or not password:
        raise ValidationError({k: "필수 항목입니다." for k, v in (("email", email), ("password", password)) if not v})
    user = _find_by_email(email)
    if not user or not user.is_active:
        _equalize_timing(password)
        raise ApiError(401, "INVALID_CREDENTIALS", "이메일 또는 비밀번호가 올바르지 않습니다.")
    if not check_password_hash(user.password_hash, password):
        raise ApiError(401, "INVALID_CREDENTIALS", "이메일 또는 비밀번호가 올바르지 않습니다.")
    user.last_login_at = utcnow()
    db.session.commit()
    return _session_response(user)


@bp.post("/logout")
@jwt_required(locations=["headers"])
def logout():
    _block(get_jwt())
    refresh = request.cookies.get(current_app.config["JWT_REFRESH_COOKIE_NAME"])
    if refresh:
        try:
            _block(decode_token(refresh, allow_expired=True))
        except Exception:
            pass
    db.session.commit()
    resp, code = ok({"logged_out": True})
    unset_jwt_cookies(resp)
    return resp, code


@bp.post("/refresh")
@jwt_required(refresh=True, locations=["cookies"])
def refresh():
    return ok({"access_token": create_access_token(get_jwt()["sub"]), "user": serialize_user(current_user)})


@bp.get("/me")
@jwt_required(locations=["headers"])
def me():
    return ok(serialize_user(current_user))


@bp.post("/password/reset-request")
def reset_request():
    email = str(json_body().get("email") or "").strip()
    if not email:
        raise ValidationError({"email": "필수 항목입니다."})
    user = _find_by_email(email)
    if user and user.is_active:
        token = random_token(32)
        db.session.add(
            PasswordResetToken(
                admin_user_id=user.id,
                token_hash=sha256(token),
                expires_at=utcnow() + current_app.config["PASSWORD_RESET_TTL"],
            )
        )
        db.session.commit()
        send_password_reset(user.email, f"{current_app.config['FRONTEND_URL']}/reset-password?token={token}")
    return ok({"message": "입력한 이메일이 등록되어 있다면 재설정 링크를 발송했습니다."})


@bp.post("/password/reset")
def reset_password():
    data = json_body()
    token, new_password = data.get("token") or "", data.get("new_password") or ""
    row = (
        db.session.execute(select(PasswordResetToken).where(PasswordResetToken.token_hash == sha256(str(token)))).scalar_one_or_none()
        if token
        else None
    )
    if not row or row.used_at or row.expires_at <= utcnow():
        raise ApiError(400, "INVALID_TOKEN", "재설정 링크가 만료되었거나 올바르지 않습니다.")
    user = db.session.get(AdminUser, row.admin_user_id)
    _check_new_password(new_password, user)
    _set_password(user, new_password)
    db.session.execute(
        update(PasswordResetToken)
        .where(PasswordResetToken.admin_user_id == user.id, PasswordResetToken.used_at.is_(None))
        .values(used_at=utcnow())
    )
    db.session.commit()
    return ok({"message": "비밀번호가 변경되었습니다. 새 비밀번호로 로그인하세요."})


@bp.put("/password/change")
@jwt_required(locations=["headers"])
def change_password():
    data = json_body()
    user = current_user
    if not check_password_hash(user.password_hash, data.get("current_password") or ""):
        raise ValidationError({"current_password": "현재 비밀번호가 올바르지 않습니다."})
    _check_new_password(data.get("new_password") or "", user)
    _set_password(user, data["new_password"])
    db.session.commit()
    return _session_response(user)
