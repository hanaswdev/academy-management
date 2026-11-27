from flask import Blueprint, g, request

from handler.jwt_handler import menu_required
from handler.response_handler import created, success
from services import emergency_service as svc
from utils.validators import json_body

bp = Blueprint("coach_emergency", __name__, url_prefix="/api/coach/emergency")

# 긴급연락처(25_EMERGENCY.md) — 메뉴 코드 "coach_emergency_contacts". 현재 지점(X-Branch-Id)
MENU = "coach_emergency_contacts"


@bp.get("")
@menu_required(MENU)
def overview():
    """화면 전체(일반・내 학생・오늘 셔틀・오늘 대회・차량)"""
    return success(svc.overview(g.branch_id))


@bp.get("/search")
@menu_required(MENU)
def search():
    return success(svc.search_students(g.branch_id, request.args.get("q")))


@bp.get("/contacts")
@menu_required(MENU)
def list_contacts():
    return success(svc.list_contacts(g.branch_id))


@bp.post("/contacts")
@menu_required(MENU)
def create_contact():
    return created(svc.create_contact(g.branch_id, json_body()))


@bp.put("/contacts/<int:cid>")
@menu_required(MENU)
def update_contact(cid):
    return success(svc.update_contact(g.branch_id, cid, json_body()))


@bp.delete("/contacts/<int:cid>")
@menu_required(MENU)
def delete_contact(cid):
    return success(svc.delete_contact(g.branch_id, cid))


@bp.get("/logs")
@menu_required(MENU)
def logs():
    return success(svc.list_logs(g.branch_id))
