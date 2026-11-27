from flask import Blueprint, g, jsonify, request

from handler.jwt_handler import menu_required
from handler.response_handler import ApiError, created, success
from services import holiday_service
from services import schedule_service as svc
from utils.forms import Form
from utils.validators import json_body

bp = Blueprint("schedule", __name__)

# 학원일정 (29_SCHEDULE.md). 모두 현재 지점(X-Branch-Id). 운영현황(30)의 오늘 일정도 같은 /api/schedule을 쓴다.
MENU = "dashboard_schedule"  # menus.code


def _day(key, label, required=False):
    f = Form(request.args)
    v = f.day(key, label, required=required)
    f.check()
    return v


@bp.get("/api/holidays")
def holidays():
    """공휴일 (공개). 디자인 시스템 useHolidays 응답 모양 그대로: {year, source, holidays: [{date, name}]}"""
    try:
        year = int(request.args.get("year", ""))
    except ValueError as exc:
        raise ApiError(400, "VALIDATION_ERROR", "연도를 확인하세요.") from exc
    return jsonify(holiday_service.get_year(year))


@bp.get("/api/schedule")
@menu_required(MENU)
def list_schedule():
    raw = request.args.get("kinds")
    kinds = [k for k in raw.split(",") if k] if raw is not None else None
    start = _day("from", "시작일", required=True)
    end = _day("to", "종료일", required=True)
    return success(svc.list_schedule(g.branch_id, start, end, kinds))


@bp.get("/api/schedule/options")
@menu_required(MENU)
def options():
    return success(svc.options(g.branch_id))


@bp.post("/api/schedule-events")
@menu_required(MENU)
def create_event():
    return created(svc.create_event(g.branch_id, json_body()))


@bp.get("/api/schedule-events/<int:event_id>")
@menu_required(MENU)
def get_event(event_id):
    return success(svc.get_event(g.branch_id, event_id))


@bp.put("/api/schedule-events/<int:event_id>")
@menu_required(MENU)
def update_event(event_id):
    """반복 일정은 ?scope=this|following|all&date=회차 시작일"""
    return success(
        svc.update_event(g.branch_id, event_id, json_body(), request.args.get("scope"), _day("date", "날짜"))
    )


@bp.delete("/api/schedule-events/<int:event_id>")
@menu_required(MENU)
def delete_event(event_id):
    svc.delete_event(g.branch_id, event_id, request.args.get("scope"), _day("date", "날짜"))
    return success(None)
