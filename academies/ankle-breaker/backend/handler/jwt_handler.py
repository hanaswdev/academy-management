"""JWT 발급·검증. academy-management admin 백엔드와 같은 Flask-JWT-Extended 방식을 쓴다.

- 토큰은 헤더(Authorization: Bearer)와 JSON 본문(refresh_token)으로만 받는다. 쿠키는 쓰지 않는다.
- 블록리스트·계정 상태·비밀번호 변경 시각은 token_in_blocklist_loader에서 확인한다.
"""
from functools import wraps

from flask import current_app, g
from flask_jwt_extended import (
    JWTManager,
    decode_token,
    get_current_user,
    get_jwt,
    verify_jwt_in_request,
)
from flask_jwt_extended import create_access_token as _create_access_token
from flask_jwt_extended import create_refresh_token as _create_refresh_token

from handler.db_handler import get_db
from handler.response_handler import ApiError, error
from services.academy_service import get_active_academy
from services.auth_service import get_staff
from services.branch_service import list_accessible_branches, resolve_branch_id

jwt = JWTManager()


def init_app(app):
    jwt.init_app(app)


def create_access_token(staff):
    return _create_access_token(identity=str(staff["id"]), additional_claims={"role": staff["role"]})


def create_refresh_token(staff):
    return _create_refresh_token(identity=str(staff["id"]))


def access_expires_in():
    """응답의 expires_in(초)."""
    delta = current_app.config["JWT_ACCESS_TOKEN_EXPIRES"]
    return int(delta.total_seconds()) if hasattr(delta, "total_seconds") else int(delta)


def _is_token_valid_for(staff, payload):
    if not staff or not staff["is_active"]:
        return False
    changed_at = staff["password_changed_at"]
    return not (changed_at and payload["iat"] < int(changed_at.timestamp()))


@jwt.token_in_blocklist_loader
def _is_revoked(_header, payload):
    with get_db() as cur:
        cur.execute("SELECT 1 FROM admin.token_blocklist WHERE jti = %s", (payload["jti"],))
        if cur.fetchone() is not None:
            return True
    return not _is_token_valid_for(get_staff(int(payload["sub"])), payload)


@jwt.user_lookup_loader
def _load_user(_header, payload):
    return get_staff(int(payload["sub"]))


@jwt.expired_token_loader
def _expired(_header, _payload):
    return error(401, "TOKEN_EXPIRED", "토큰이 만료되었습니다.")


@jwt.invalid_token_loader
def _invalid(_reason):
    return error(401, "UNAUTHORIZED", "인증 정보가 올바르지 않습니다.")


@jwt.unauthorized_loader
def _missing(_reason):
    return error(401, "UNAUTHORIZED", "로그인이 필요합니다.")


@jwt.revoked_token_loader
def _revoked(_header, _payload):
    return error(401, "UNAUTHORIZED", "세션이 만료되었습니다. 다시 로그인하세요.")


@jwt.user_lookup_error_loader
def _user_missing(_header, _payload):
    return error(401, "UNAUTHORIZED", "로그인이 필요합니다.")


def revoke_token(payload):
    with get_db() as cur:
        cur.execute(
            """
            INSERT INTO admin.token_blocklist (jti, token_type, expires_at)
            VALUES (%s, %s, to_timestamp(%s))
            ON CONFLICT (jti) DO NOTHING
            """,
            (payload["jti"], payload["type"], payload["exp"]),
        )


def decode_refresh_token(token):
    """로그아웃 때 본문으로 받은 refresh 토큰을 해석한다. 올바르지 않으면 None."""
    try:
        payload = decode_token(token, allow_expired=True)
    except Exception:
        return None
    return payload if payload.get("type") == "refresh" else None


def token_required(fn):
    """Bearer 토큰을 검증하고 g.current_user, g.token, g.academy, g.branches, g.branch_id를 채운다."""

    @wraps(fn)
    def wrapper(*args, **kwargs):
        verify_jwt_in_request(locations=["headers"])
        staff = get_current_user()
        academy = get_active_academy()
        branches = list_accessible_branches(staff, academy["id"])
        g.token = get_jwt()
        g.current_user = staff
        g.academy = academy
        g.branches = branches
        g.branch_id = resolve_branch_id(branches, g.requested_branch_id)
        return fn(*args, **kwargs)

    return wrapper


def roles_required(*roles):
    def decorator(fn):
        @wraps(fn)
        @token_required
        def wrapper(*args, **kwargs):
            if g.current_user["role"] not in roles:
                raise ApiError(403, "FORBIDDEN", "권한이 없습니다.")
            return fn(*args, **kwargs)

        return wrapper

    return decorator


def menu_required(code):
    """메뉴 권한 확인 (00_COMMON.md §7, 02_MENUS.md). 현재 지점(X-Branch-Id)에서 그 메뉴(menus.code) 권한이 있어야 한다. 원장은 통과."""
    from services.menu_service import can_access

    def decorator(fn):
        @wraps(fn)
        @token_required
        def wrapper(*args, **kwargs):
            if not can_access(g.current_user, g.branch_id, code):
                raise ApiError(403, "FORBIDDEN", "이 메뉴에 접근할 권한이 없습니다.")
            return fn(*args, **kwargs)

        return wrapper

    return decorator


def any_menu_required(*codes):
    """여러 메뉴 중 하나라도 권한이 있으면 통과(공용 조회 API용)."""
    from services.menu_service import can_access

    def decorator(fn):
        @wraps(fn)
        @token_required
        def wrapper(*args, **kwargs):
            if not any(can_access(g.current_user, g.branch_id, c) for c in codes):
                raise ApiError(403, "FORBIDDEN", "이 메뉴에 접근할 권한이 없습니다.")
            return fn(*args, **kwargs)

        return wrapper

    return decorator
