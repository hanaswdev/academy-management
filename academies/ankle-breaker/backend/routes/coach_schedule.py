from datetime import date

from flask import Blueprint, g, request

from handler.jwt_handler import any_menu_required, menu_required
from handler.response_handler import created, success
from services import coach_schedule_service as svc
from utils.validators import json_body

bp = Blueprint("coach_schedule", __name__, url_prefix="/api/coach/schedule")

# 코치 일정(23_COACH_SCHEDULE.md) — 메뉴 코드 "coach_schedule". 현재 지점(X-Branch-Id)
MENU = "coach_schedule"
MEMBERS = "member_members"  # 개인 레슨 등록(19)에서 코치 가능 시간을 본다


def _int(name):
    v = request.args.get(name)
    return int(v) if v and v.isdigit() else None


def _day(name):
    try:
        return date.fromisoformat(request.args.get(name, ""))
    except ValueError:
        return None


@bp.get("/options")
@menu_required(MENU)
def options():
    return success(svc.options(g.branch_id, _int("coach_id")))


@bp.get("")
@menu_required(MENU)
def calendar():
    kinds = request.args.get("kinds")
    return success(svc.calendar(
        g.branch_id, _day("from"), _day("to"), _int("coach_id"), request.args.get("all") == "1",
        kinds.split(",") if kinds else None,
    ))


@bp.post("/personal")
@menu_required(MENU)
def create_personal():
    return created(svc.create_personal(g.branch_id, json_body()))


@bp.get("/personal/<int:sid>")
@menu_required(MENU)
def get_personal(sid):
    return success(svc.get_personal(g.branch_id, sid))


@bp.put("/personal/<int:sid>")
@menu_required(MENU)
def update_personal(sid):
    return success(svc.update_personal(g.branch_id, sid, json_body()))


@bp.delete("/personal/<int:sid>")
@menu_required(MENU)
def delete_personal(sid):
    return success(svc.delete_personal(g.branch_id, sid))


@bp.get("/competitions/<int:cid>")
@menu_required(MENU)
def competition(cid):
    return success(svc.competition_detail(g.branch_id, cid))


@bp.put("/competitions/<int:cid>/checks/<int:item_id>")
@menu_required(MENU)
def toggle_check(cid, item_id):
    body = json_body()
    return success(svc.toggle_check(g.branch_id, cid, item_id, bool(body.get("checked")) if isinstance(body, dict) else False))


@bp.get("/availability")
@any_menu_required(MENU, MEMBERS)
def availability():
    return success(svc.availability(g.branch_id, _int("coach_id"), _day("from"), _day("to")))
