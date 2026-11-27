"""비밀번호 설정・재설정 API (ANKLE-BREAKER.md §3.3, 03_STAFF.md 로그인 계정 발급). 로그인 없이 부른다."""
from flask import Blueprint, request

from handler.response_handler import ApiError, success
from services import password_service
from services.academy_service import get_academy
from utils.validators import is_valid_email, json_body, normalize_email

bp = Blueprint("password", __name__, url_prefix="/api/auth/password")

RESET_REQUEST_MESSAGE = "입력한 이메일이 등록된 계정이면 비밀번호 재설정 링크를 보냈습니다. 메일함을 확인하세요."


@bp.post("/reset-request")
def reset_request():
    email = normalize_email(json_body().get("email"))
    if not is_valid_email(email):
        raise ApiError(400, "VALIDATION_ERROR", "이메일 형식이 올바르지 않습니다.", {"email": "이메일 형식이 올바르지 않습니다."})
    password_service.request_reset(email, get_academy()["name"])
    return success({"message": RESET_REQUEST_MESSAGE})


@bp.get("/verify")
def verify():
    return success(password_service.verify(request.args.get("token", "")))


@bp.post("/reset")
def reset():
    body = json_body()
    return success(password_service.reset_password(body.get("token"), body.get("password")))
