import re

from flask import request

from handler.response_handler import ApiError

_EMAIL = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


def json_body():
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        raise ApiError(400, "VALIDATION_ERROR", "요청 본문이 올바르지 않습니다.")
    return data


def normalize_email(value):
    return value.strip().lower() if isinstance(value, str) else ""


def is_valid_email(value):
    return len(value) <= 255 and bool(_EMAIL.match(value))


def password_policy_error(password):
    """비밀번호 정책 위반 시 메시지를, 통과하면 None을 돌려준다."""
    if not isinstance(password, str) or len(password) < 8:
        return "비밀번호는 8자 이상이어야 합니다."
    if len(password.encode()) > 72:
        return "비밀번호는 72바이트 이하여야 합니다."
    if not (re.search(r"[A-Za-z]", password) and re.search(r"\d", password) and re.search(r"[^A-Za-z0-9]", password)):
        return "영문, 숫자, 특수문자를 각각 1자 이상 포함해야 합니다."
    return None
