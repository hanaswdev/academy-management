"""결제로 재등록 링크 API (19_MEMBERS.md "결제로 재등록"). 로그인 없이 부른다. 재등록코드가 곧 인증이다."""
from flask import Blueprint, request

from handler.response_handler import success
from services import renewal_service
from utils.validators import json_body

bp = Blueprint("renewal", __name__, url_prefix="/api/public/renewal")


@bp.get("/<code>")
def verify(code):
    return success(renewal_service.verify(code))


@bp.post("/<code>")
def request_renewal(code):
    return success(renewal_service.request(code, json_body(), ip=request.remote_addr, ua=request.headers.get("User-Agent")))
