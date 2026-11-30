"""비대면 동의 링크 API (19_MEMBERS.md "비대면 동의"). 로그인 없이 부른다. 동의코드가 곧 인증이다."""
from flask import Blueprint, request

from handler.response_handler import success
from services import consent_service
from utils.validators import json_body

bp = Blueprint("consent", __name__, url_prefix="/api/public/consent")


@bp.get("/<code>")
def verify(code):
    return success(consent_service.verify(code))


@bp.post("/<code>")
def agree(code):
    return success(consent_service.agree(code, json_body(), ip=request.remote_addr, ua=request.headers.get("User-Agent")))
