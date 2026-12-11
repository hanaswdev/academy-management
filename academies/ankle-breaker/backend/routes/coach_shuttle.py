from datetime import timedelta

from flask import Blueprint, g, request

from handler.jwt_handler import any_menu_required, menu_required
from handler.response_handler import created, success
from services import shuttle_service as svc
from utils.clock import today as kst_today
from utils.validators import json_body

bp = Blueprint("coach_shuttle", __name__, url_prefix="/api/coach/shuttle")

# 셔틀(21_SHUTTLE.md) — 메뉴 코드 "coach_shuttle". 현재 지점(X-Branch-Id)
MENU = "coach_shuttle"
# 셔틀 등록은 멤버 상세(회원관리 > 멤버・등록)에서도 다룬다
REG_MENUS = ("member_members", MENU)


def _day(name="date"):
    return svc.parse_day(request.args.get(name), kst_today())


@bp.get("/options")
@menu_required(MENU)
def options():
    return success(svc.options(g.branch_id))


# ── 셔틀 등록 (멤버 상세) ──
@bp.get("/members/<int:mid>/registrations")
@any_menu_required(*REG_MENUS)
def member_registrations(mid):
    return success(svc.member_registrations(g.branch_id, mid))


@bp.post("/members/<int:mid>/registrations")
@any_menu_required(*REG_MENUS)
def create_registration(mid):
    return created(svc.create_registration(g.branch_id, mid, json_body()))


@bp.put("/registrations/<int:rid>")
@any_menu_required(*REG_MENUS)
def update_registration(rid):
    return success(svc.update_registration(g.branch_id, rid, json_body()))


@bp.delete("/registrations/<int:rid>")
@any_menu_required(*REG_MENUS)
def delete_registration(rid):
    svc.delete_registration(g.branch_id, rid)
    return success({"deleted": True})


# ── 운행 = 셔틀 학생이 있는 수업 회차 (코치는 본인 운행, 원장・매니저는 전체) ──
@bp.get("/week")
@menu_required(MENU)
def week():
    start = _day("start")
    start -= timedelta(days=start.weekday())  # 그 주 월요일
    return success(svc.week(g.branch_id, start))


@bp.get("/runs/<int:sid>")
@bp.get("/runs/<int:sid>/<any(pickup, dropoff):direction>")
@menu_required(MENU)
def get_run(sid, direction="pickup"):
    return success(svc.get_run(g.branch_id, sid, direction))


@bp.post("/runs/<int:sid>/safety")
@bp.post("/runs/<int:sid>/<any(pickup, dropoff):direction>/safety")
@menu_required(MENU)
def safety_check(sid, direction="pickup"):
    return success(svc.safety_check(g.branch_id, sid, direction))


@bp.post("/runs/<int:sid>/start")
@bp.post("/runs/<int:sid>/<any(pickup, dropoff):direction>/start")
@menu_required(MENU)
def start_run(sid, direction="pickup"):
    return success(svc.start_run(g.branch_id, sid, request.get_json(silent=True) or {}, direction))


@bp.post("/runs/<int:sid>/end")
@bp.post("/runs/<int:sid>/<any(pickup, dropoff):direction>/end")
@menu_required(MENU)
def end_run(sid, direction="pickup"):
    return success(svc.end_run(g.branch_id, sid, json_body(), direction))


@bp.post("/runs/<int:sid>/riders/<int:member_id>")
@bp.post("/runs/<int:sid>/<any(pickup, dropoff):direction>/riders/<int:member_id>")
@menu_required(MENU)
def rider_action(sid, member_id, direction="pickup"):
    return success(svc.rider_action(g.branch_id, sid, member_id, json_body(), direction))


# ── 안전수칙・정비업체 (04, 조회) ──
@bp.get("/safety-rules")
@menu_required(MENU)
def safety_rules():
    return success(svc.safety_rules())


@bp.get("/shops")
@menu_required(MENU)
def shops():
    return success(svc.shops(g.branch_id))


# ── 차량 점검 ──
@bp.get("/vehicles/<int:vehicle_id>/checks")
@menu_required(MENU)
def check_board(vehicle_id):
    return success(svc.check_board(g.branch_id, vehicle_id, _day()))


@bp.post("/checks")
@menu_required(MENU)
def save_check():
    return created(svc.save_check(g.branch_id, json_body()))


@bp.delete("/checks/<int:cid>")
@menu_required(MENU)
def delete_check(cid):
    svc.delete_check(g.branch_id, cid)
    return success({"deleted": True})


@bp.post("/checks/<int:cid>/resolve")
@menu_required(MENU)
def resolve_check(cid):
    return success(svc.resolve_check(g.branch_id, cid))


# ── 정비 일정 (학원일정 29) ──
@bp.get("/maintenance/options")
@menu_required(MENU)
def maintenance_options():
    return success(svc.maintenance_options(g.branch_id))


@bp.get("/maintenance")
@menu_required(MENU)
def maintenance():
    return success(svc.maintenance(g.branch_id, svc.parse_day(request.args.get("start")), svc.parse_day(request.args.get("end"))))


@bp.post("/maintenance")
@menu_required(MENU)
def create_maintenance():
    return created(svc.create_maintenance(g.branch_id, json_body()))


@bp.put("/maintenance/<int:event_id>")
@menu_required(MENU)
def update_maintenance(event_id):
    return success(svc.update_maintenance(g.branch_id, event_id, json_body()))


@bp.delete("/maintenance/<int:event_id>")
@menu_required(MENU)
def delete_maintenance(event_id):
    svc.delete_maintenance(g.branch_id, event_id)
    return success({"deleted": True})


@bp.post("/maintenance/<int:event_id>/complete")
@menu_required(MENU)
def complete_maintenance(event_id):
    return created(svc.complete_maintenance(g.branch_id, event_id, json_body()))
