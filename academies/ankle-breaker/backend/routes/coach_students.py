from flask import Blueprint, g, request

from handler.jwt_handler import menu_required
from handler.response_handler import success
from services import coach_students_service as svc
from utils.validators import json_body

bp = Blueprint("coach_students", __name__, url_prefix="/api/coach/students")

# 수강생(24_COACH_STUDENTS.md) — 메뉴 코드 "coach_students". 현재 지점(X-Branch-Id)
MENU = "coach_students"


def _int(name):
    v = request.args.get(name)
    return int(v) if v and v.isdigit() else None


@bp.get("/day")
@menu_required(MENU)
def day():
    """그날 내 수업 카드 + 체크리스트 공지 + 미체크 알림 (?date=YYYY-MM-DD&coach_id= 매니저 이상)"""
    return success(svc.day(g.branch_id, svc.parse_day(request.args.get("date")), _int("coach_id")))


@bp.post("/guidelines/read")
@menu_required(MENU)
def read_guidelines():
    return success(svc.read_guidelines())


@bp.get("/sessions/<int:sid>")
@menu_required(MENU)
def roster(sid):
    return success(svc.roster(g.branch_id, sid))


@bp.put("/sessions/<int:sid>/attendance")
@menu_required(MENU)
def set_attendance(sid):
    return success(svc.set_attendance(g.branch_id, sid, json_body()))


@bp.post("/sessions/<int:sid>/absent-notice")
@menu_required(MENU)
def absent_notice(sid):
    return success(svc.notify_absent(g.branch_id, sid, json_body()))


@bp.get("/records/<int:es_id>")
@menu_required(MENU)
def get_record(es_id):
    return success(svc.record(g.branch_id, es_id))


@bp.put("/records/<int:es_id>")
@menu_required(MENU)
def save_record(es_id):
    return success(svc.save_record(g.branch_id, es_id, json_body()))


@bp.get("/members/<int:mid>/progress")
@menu_required(MENU)
def progress(mid):
    return success(svc.progress(g.branch_id, mid))


@bp.put("/members/<int:mid>/progress")
@menu_required(MENU)
def set_step(mid):
    return success(svc.set_step(g.branch_id, mid, json_body()))
