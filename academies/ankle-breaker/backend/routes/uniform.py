from flask import Blueprint, g, request

from handler.jwt_handler import menu_required
from handler.response_handler import created, success
from services import member_service as member_svc
from services import uniform_service as svc
from utils.validators import json_body

bp = Blueprint("uniform", __name__, url_prefix="/api/uniform")

# 유니폼・백넘버 관리(18). 현재 지점(X-Branch-Id)
MENU = "uniform"


def _int(name):
    v = request.args.get(name)
    return int(v) if v and v.lstrip("-").isdigit() else None


# ── 설정 ──
@bp.get("/settings")
@menu_required(MENU)
def get_settings():
    return success(svc.settings(g.branch_id))


@bp.post("/types")
@menu_required(MENU)
def create_type():
    return created(svc.save_type(g.branch_id, json_body()))


@bp.put("/types/<path:name>")
@menu_required(MENU)
def update_type(name):
    return success(svc.save_type(g.branch_id, json_body(), current=name))


@bp.delete("/types/<path:name>")
@menu_required(MENU)
def delete_type(name):
    return success(svc.delete_type(g.branch_id, name))


@bp.put("/pickup-note")
@menu_required(MENU)
def save_pickup_note():
    return success(svc.save_pickup_note(g.branch_id, json_body()))


@bp.post("/vendors")
@menu_required(MENU)
def create_vendor():
    return created(svc.save_vendor(g.branch_id, json_body()))


@bp.put("/vendors/<int:vid>")
@menu_required(MENU)
def update_vendor(vid):
    return success(svc.save_vendor(g.branch_id, json_body(), vid))


@bp.delete("/vendors/<int:vid>")
@menu_required(MENU)
def delete_vendor(vid):
    return success(svc.delete_vendor(g.branch_id, vid))


# ── 신청 ──
@bp.get("/members/search")
@menu_required(MENU)
def search_members():
    return success(member_svc.search(g.branch_id, request.args.get("q")))


@bp.get("/requests")
@menu_required(MENU)
def list_requests():
    a = request.args
    return success(svc.list_requests(g.branch_id, a.get("status") or None, a.get("type") or None, a.get("q"), _int("page") or 1))


@bp.post("/requests")
@menu_required(MENU)
def create_request():
    return created(svc.create_request(g.branch_id, json_body()))


@bp.get("/requests/<int:rid>")
@menu_required(MENU)
def get_request(rid):
    return success(svc.get_request(g.branch_id, rid))


@bp.put("/requests/<int:rid>")
@menu_required(MENU)
def update_request(rid):
    return success(svc.update_request(g.branch_id, rid, json_body()))


@bp.delete("/requests/<int:rid>")
@menu_required(MENU)
def delete_request(rid):
    return success(svc.delete_request(g.branch_id, rid))


@bp.post("/requests/<int:rid>/payment-message")
@menu_required(MENU)
def payment_message(rid):
    return success(svc.payment_message(g.branch_id, rid))


@bp.post("/requests/<int:rid>/payment")
@menu_required(MENU)
def confirm_payment(rid):
    return success(svc.confirm_payment(g.branch_id, rid, json_body()))


@bp.post("/requests/<int:rid>/cancel")
@menu_required(MENU)
def cancel_request(rid):
    return success(svc.cancel_request(g.branch_id, rid, json_body()))


@bp.post("/requests/<int:rid>/revert")
@menu_required(MENU)
def revert(rid):
    return success(svc.revert(g.branch_id, rid, json_body()))


@bp.post("/requests/status")
@menu_required(MENU)
def bulk_status():
    return success(svc.bulk_status(g.branch_id, json_body()))


# ── 업체 주문 ──
@bp.get("/orders")
@menu_required(MENU)
def list_orders():
    return success(svc.list_orders(g.branch_id))


@bp.post("/orders")
@menu_required(MENU)
def create_order():
    return created(svc.create_order(g.branch_id, json_body()))


@bp.put("/orders/<int:oid>")
@menu_required(MENU)
def update_order(oid):
    return success(svc.update_order(g.branch_id, oid, json_body()))


@bp.delete("/orders/<int:oid>")
@menu_required(MENU)
def delete_order(oid):
    return success(svc.delete_order(g.branch_id, oid))


# ── 등번호 ──
@bp.get("/numbers")
@menu_required(MENU)
def numbers():
    return success(svc.numbers(g.branch_id, _int("from"), _int("to")))


@bp.get("/numbers/check")
@menu_required(MENU)
def number_check():
    return success(svc.number_check(g.branch_id, _int("number"), _int("member_id"), _int("birth_year"), _int("exclude")))
