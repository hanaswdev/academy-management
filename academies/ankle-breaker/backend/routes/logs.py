"""화면 이동 기록을 admin 메뉴 접속 로그로 넘긴다 (services/activity_log.py).

브라우저는 admin API Key를 모르므로 여기로 보내고, 서버가 대신 admin에 보낸다.
"""
from flask import Blueprint, g, request

from handler.jwt_handler import token_required
from handler.response_handler import ApiError, success
from services import activity_log

bp = Blueprint("logs", __name__, url_prefix="/api/logs")


@bp.post("/menu")
@token_required
def menu():
    cleaned = activity_log.clean_menu(request.get_json(silent=True) or {})
    if not cleaned:
        raise ApiError(400, "VALIDATION_ERROR", "입력값을 확인하세요.")
    activity_log.menu(g.current_user, *cleaned)
    return success({"logged": True})
