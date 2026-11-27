from flask import Blueprint, g, request

from handler.jwt_handler import menu_required
from handler.response_handler import created, success
from services import facility_inspection_service as svc
from utils.validators import json_body

bp = Blueprint("coach_facility", __name__, url_prefix="/api/coach/facility")

# 시설 점검(22_FACILITY_INSPECTION.md) — 메뉴 코드 "coach_facility_inspection". 현재 지점(X-Branch-Id)
MENU = "coach_facility_inspection"


@bp.get("/board")
@menu_required(MENU)
def get_board():
    """오늘・이번 주・이번 달・수시 탭 + 진행률 + 오늘 쓰레기 배출"""
    return success(svc.board(g.branch_id))


@bp.post("/checks")
@menu_required(MENU)
def create_check():
    return created(svc.check(g.branch_id, json_body()))


@bp.delete("/checks/<int:check_id>")
@menu_required(MENU)
def delete_check(check_id):
    return success(svc.undo(g.branch_id, check_id))


@bp.get("/history")
@menu_required(MENU)
def get_history():
    """mode=day&value=YYYY-MM-DD · mode=week&value=YYYY-Www · mode=month&value=YYYY-MM"""
    return success(svc.history(g.branch_id, request.args.get("mode", "day"), request.args.get("value")))


@bp.get("/stats")
@menu_required(MENU)
def get_stats():
    """매니저: 월간 장소별 완료율 (month=YYYY-MM)"""
    return success(svc.monthly_stats(g.branch_id, request.args.get("month")))
