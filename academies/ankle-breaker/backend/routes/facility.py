from flask import Blueprint, g

from handler.jwt_handler import menu_required
from handler.response_handler import created, success
from services import facility_service as svc
from utils.validators import json_body

bp = Blueprint("facility", __name__, url_prefix="/api/facility")

# 시설관리 (06_FACILITY_CHECKLIST.md). 모두 현재 지점(X-Branch-Id).
MENU = "facility_checklist"  # menus.code


@bp.get("/locations")
@menu_required(MENU)
def list_locations():
    return success(svc.list_locations(g.branch_id))


@bp.post("/locations")
@menu_required(MENU)
def create_location():
    return created(svc.create_location(g.branch_id, json_body()))


@bp.put("/locations/order")
@menu_required(MENU)
def reorder_locations():
    return success(svc.reorder_locations(g.branch_id, json_body().get("ids")))


@bp.put("/locations/<int:location_id>")
@menu_required(MENU)
def update_location(location_id):
    return success(svc.update_location(g.branch_id, location_id, json_body()))


@bp.delete("/locations/<int:location_id>")
@menu_required(MENU)
def delete_location(location_id):
    svc.delete_location(g.branch_id, location_id)
    return success(None)


@bp.get("/items")
@menu_required(MENU)
def list_items():
    return success(svc.list_items(g.branch_id))


@bp.post("/items")
@menu_required(MENU)
def create_item():
    return created(svc.create_item(g.branch_id, json_body()))


@bp.put("/locations/<int:location_id>/items/order")
@menu_required(MENU)
def reorder_items(location_id):
    return success(svc.reorder_items(g.branch_id, location_id, json_body().get("ids")))


@bp.put("/items/<int:item_id>")
@menu_required(MENU)
def update_item(item_id):
    return success(svc.update_item(g.branch_id, item_id, json_body()))


@bp.get("/waste-schedules")
@menu_required(MENU)
def list_waste():
    return success(svc.list_waste(g.branch_id))


@bp.post("/waste-schedules")
@menu_required(MENU)
def create_waste():
    return created(svc.create_waste(g.branch_id, json_body()))


@bp.put("/waste-schedules/<int:waste_id>")
@menu_required(MENU)
def update_waste(waste_id):
    return success(svc.update_waste(g.branch_id, waste_id, json_body()))


@bp.delete("/waste-schedules/<int:waste_id>")
@menu_required(MENU)
def delete_waste(waste_id):
    svc.delete_waste(g.branch_id, waste_id)
    return success(None)
