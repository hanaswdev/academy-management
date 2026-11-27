from flask import Blueprint, g, request

from handler.jwt_handler import any_menu_required, menu_required
from handler.response_handler import created, success
from services import rental_service as svc
from utils.forms import Form
from utils.validators import json_body

bp = Blueprint("rental", __name__, url_prefix="/api/rental")

# 렌탈 (09_RENTAL_MANAGEMENT.md, 10_RENTAL_RESERVATIONS.md). 모두 현재 지점(X-Branch-Id).
MANAGE = "rental_management"
RESERVE = "rental_reservations"


def _body():
    return request.get_json(silent=True) or {}


# ── 가격표・이용수칙 ──
@bp.get("/courts")
@any_menu_required(MANAGE, RESERVE)
def courts():
    return success(svc.courts(g.branch_id))


@bp.get("/prices")
@any_menu_required(MANAGE, RESERVE)
def list_prices():
    return success(svc.list_prices(g.branch_id))


@bp.post("/prices")
@menu_required(MANAGE)
def create_price():
    return created(svc.create_price(g.branch_id, json_body()))


@bp.put("/prices/<int:pid>")
@menu_required(MANAGE)
def update_price(pid):
    return success(svc.update_price(g.branch_id, pid, json_body()))


@bp.delete("/prices/<int:pid>")
@menu_required(MANAGE)
def delete_price(pid):
    return success(svc.delete_price(g.branch_id, pid))


@bp.get("/hours")
@any_menu_required(MANAGE, RESERVE)
def list_hours():
    return success(svc.list_hours(g.branch_id))


@bp.put("/hours")
@menu_required(MANAGE)
def save_hours():
    return success(svc.save_hours(g.branch_id, json_body()))


@bp.get("/notices")
@any_menu_required(MANAGE, RESERVE)
def list_notices():
    return success(svc.list_notices(g.branch_id))


@bp.post("/notices")
@menu_required(MANAGE)
def create_notice():
    return created(svc.create_notice(g.branch_id, json_body()))


@bp.put("/notices/order")
@menu_required(MANAGE)
def reorder_notices():
    b = json_body()
    return success(svc.reorder_notices(g.branch_id, b.get("notice_type"), b.get("ids")))


@bp.put("/notices/<int:nid>")
@menu_required(MANAGE)
def update_notice(nid):
    return success(svc.update_notice(g.branch_id, nid, json_body()))


@bp.delete("/notices/<int:nid>")
@menu_required(MANAGE)
def delete_notice(nid):
    return success(svc.delete_notice(g.branch_id, nid))


@bp.get("/settings")
@any_menu_required(MANAGE, RESERVE)
def get_settings():
    return success(svc.get_settings(g.branch_id))


@bp.put("/settings")
@menu_required(MANAGE)
def update_settings():
    return success(svc.update_settings(g.branch_id, json_body()))


# ── 예약 ──
@bp.get("/reservation-options")
@menu_required(RESERVE)
def reservation_options():
    return success(svc.reservation_options(g.branch_id))


@bp.get("/price-options")
@menu_required(RESERVE)
def price_options():
    f = Form(request.args)
    court = f.ref("court_id", "코트", required=True)
    on = f.day("date", "날짜", required=True)
    purpose = f.choice("purpose", "용도", tuple(svc.PURPOSES))
    f.check()
    return success(svc.price_options(g.branch_id, court, purpose, on))


@bp.get("/reservee-suggestions")
@menu_required(RESERVE)
def reservee_suggestions():
    return success(svc.reservee_suggestions(g.branch_id, request.args.get("q")))


@bp.get("/reservations")
@menu_required(RESERVE)
def list_reservations():
    f = Form(request.args)
    start = f.day("from", "시작일", required=True)
    end = f.day("to", "종료일", required=True)
    f.check()
    return success(svc.list_reservations(g.branch_id, start, end, request.args.get("status"), (request.args.get("q") or "").strip()[:50]))


@bp.post("/reservations")
@menu_required(RESERVE)
def create_reservation():
    return created(svc.create_reservation(g.branch_id, json_body()))


@bp.get("/reservations/<int:rid>")
@menu_required(RESERVE)
def get_reservation(rid):
    return success(svc.get_reservation(g.branch_id, rid))


@bp.put("/reservations/<int:rid>")
@menu_required(RESERVE)
def update_reservation(rid):
    return success(svc.update_reservation(g.branch_id, rid, json_body()))


@bp.post("/reservations/<int:rid>/deposit")
@menu_required(RESERVE)
def confirm_deposit(rid):
    return success(svc.confirm_deposit(g.branch_id, rid, json_body()))


@bp.delete("/reservations/<int:rid>/deposit")
@menu_required(RESERVE)
def undo_deposit(rid):
    return success(svc.undo_deposit(g.branch_id, rid))


@bp.post("/reservations/<int:rid>/balance")
@menu_required(RESERVE)
def confirm_balance(rid):
    return success(svc.confirm_balance(g.branch_id, rid, json_body()))


@bp.delete("/reservations/<int:rid>/balance")
@menu_required(RESERVE)
def undo_balance(rid):
    return success(svc.undo_balance(g.branch_id, rid))


@bp.post("/reservations/<int:rid>/cancel")
@menu_required(RESERVE)
def cancel_reservation(rid):
    return success(svc.cancel_reservation(g.branch_id, rid, json_body()))


@bp.get("/reservations/<int:rid>/messages")
@menu_required(RESERVE)
def reservation_messages(rid):
    svc.get_reservation(g.branch_id, rid)
    return success(svc.messages_for(g.branch_id, rid))


@bp.post("/reservations/<int:rid>/messages/<kind>")
@menu_required(RESERVE)
def send_message(rid, kind):
    return success(svc.send_message(g.branch_id, rid, kind))
