from flask import Blueprint, g, request
from flask_jwt_extended import get_current_user, jwt_required

from handler.jwt_handler import (
    access_expires_in,
    create_access_token,
    create_refresh_token,
    decode_refresh_token,
    revoke_token,
    token_required,
)
from handler.response_handler import ApiError, success
from services import activity_log
from services.academy_service import get_active_academy, serialize_academy
from services.auth_service import authenticate, serialize_staff
from services.branch_service import list_accessible_branches, try_ensure_head_branch
from utils.validators import json_body, normalize_email

bp = Blueprint("auth", __name__, url_prefix="/api/auth")


def _access_payload(staff):
    return {
        "access_token": create_access_token(staff),
        "token_type": "Bearer",
        "expires_in": access_expires_in(),
    }


def _session(staff, academy, branches, branch_id):
    return {
        "user": serialize_staff(staff),
        "academy": serialize_academy(academy),
        "branches": [{k: b[k] for k in ("id", "name", "address", "phone", "is_primary")} for b in branches],
        "current_branch_id": branch_id,
    }


@bp.post("/login")
def login():
    body = json_body()
    email = normalize_email(body.get("email"))
    password = body.get("password")
    fields = {}
    if not email:
        fields["email"] = "이메일을 입력하세요."
    if not isinstance(password, str) or not password:
        fields["password"] = "비밀번호를 입력하세요."
    if fields:
        raise ApiError(400, "VALIDATION_ERROR", "입력값을 확인하세요.", fields)

    academy = get_active_academy()
    staff = authenticate(email, password)
    if not staff:
        raise ApiError(401, "INVALID_CREDENTIALS", "이메일 또는 비밀번호가 올바르지 않습니다.")
    if staff["role"] == "owner":
        # 원장 첫 로그인 때 본점 행이 없으면 만든다 (01_BRANCH.md). 실패해도 로그인은 계속한다.
        try_ensure_head_branch(academy["id"])
    branches = list_accessible_branches(staff, academy["id"])
    activity_log.access("login", staff)
    return success({
        **_access_payload(staff),
        "refresh_token": create_refresh_token(staff),
        **_session(staff, academy, branches, branches[0]["id"] if branches else None),
    })


@bp.post("/refresh")
@jwt_required(refresh=True, locations=["json"])
def refresh():
    staff = get_current_user()
    get_active_academy()
    return success(_access_payload(staff))


@bp.post("/logout")
@token_required
def logout():
    revoke_token(g.token)
    refresh_token = (request.get_json(silent=True) or {}).get("refresh_token")
    if isinstance(refresh_token, str) and refresh_token:
        payload = decode_refresh_token(refresh_token)
        if payload and payload["sub"] == g.token["sub"]:
            revoke_token(payload)
    activity_log.access("logout", g.current_user)
    return success({"logged_out": True})


@bp.get("/me")
@token_required
def me():
    return success(_session(g.current_user, g.academy, g.branches, g.branch_id))
