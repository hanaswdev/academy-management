from flask import Blueprint, g, request

from handler.jwt_handler import menu_required
from handler.response_handler import created, success
from services import vehicle_service as svc
from utils.validators import json_body

bp = Blueprint("vehicle", __name__, url_prefix="/api/vehicle")

# 차량 관리 (04_VEHICLE.md). 공통 탭(안전수칙・정비 항목)도 현재 지점의 메뉴 권한으로 확인한다.
MENU = "vehicle_management"  # menus.code


def _inactive():
    return request.args.get("include_inactive") in ("1", "true")


# 안전수칙 (공통)
@bp.get("/safety-rules")
@menu_required(MENU)
def list_rules():
    return success(svc.list_rules(_inactive()))


@bp.post("/safety-rules")
@menu_required(MENU)
def create_rule():
    return created(svc.create_rule(json_body()))


@bp.put("/safety-rules/order")
@menu_required(MENU)
def reorder_rules():
    return success(svc.reorder_rules(json_body().get("ids")))


@bp.put("/safety-rules/<int:rule_id>")
@menu_required(MENU)
def update_rule(rule_id):
    return success(svc.update_rule(rule_id, json_body()))


# 정비 항목 (공통)
@bp.get("/maintenance-items")
@menu_required(MENU)
def list_items():
    return success(svc.list_items(_inactive()))


@bp.post("/maintenance-items")
@menu_required(MENU)
def create_item():
    return created(svc.create_item(json_body()))


@bp.put("/maintenance-items/order")
@menu_required(MENU)
def reorder_items():
    return success(svc.reorder_items(json_body().get("ids")))


@bp.put("/maintenance-items/<int:item_id>")
@menu_required(MENU)
def update_item(item_id):
    return success(svc.update_item(item_id, json_body()))


# 차량 (지점별)
@bp.get("/vehicles")
@menu_required(MENU)
def list_vehicles():
    return success(svc.list_vehicles(g.branch_id, _inactive()))


@bp.post("/vehicles")
@menu_required(MENU)
def create_vehicle():
    return created(svc.create_vehicle(g.branch_id, json_body()))


@bp.put("/vehicles/<int:vehicle_id>")
@menu_required(MENU)
def update_vehicle(vehicle_id):
    return success(svc.update_vehicle(g.branch_id, vehicle_id, json_body()))


# 보험 (차량별)
@bp.get("/vehicles/<int:vehicle_id>/insurances")
@menu_required(MENU)
def list_insurances(vehicle_id):
    return success(svc.list_insurances(g.branch_id, vehicle_id))


@bp.post("/vehicles/<int:vehicle_id>/insurances")
@menu_required(MENU)
def create_insurance(vehicle_id):
    return created(svc.create_insurance(g.branch_id, vehicle_id, json_body()))


@bp.put("/insurances/<int:insurance_id>")
@menu_required(MENU)
def update_insurance(insurance_id):
    return success(svc.update_insurance(g.branch_id, insurance_id, json_body()))


@bp.delete("/insurances/<int:insurance_id>")
@menu_required(MENU)
def delete_insurance(insurance_id):
    svc.delete_insurance(g.branch_id, insurance_id)
    return success(None)


# 정비 이력 (지점별)
@bp.get("/maintenance-records")
@menu_required(MENU)
def list_records():
    return success(svc.list_records(g.branch_id, request.args.get("vehicle_id", type=int)))


@bp.post("/maintenance-records")
@menu_required(MENU)
def create_record():
    return created(svc.create_record(g.branch_id, g.current_user["id"], json_body()))


@bp.put("/maintenance-records/<int:record_id>")
@menu_required(MENU)
def update_record(record_id):
    return success(svc.update_record(g.branch_id, record_id, json_body()))


@bp.delete("/maintenance-records/<int:record_id>")
@menu_required(MENU)
def delete_record(record_id):
    svc.delete_record(g.branch_id, record_id)
    return success(None)


# 정비업체 (지점별)
@bp.get("/shops")
@menu_required(MENU)
def list_shops():
    return success(svc.list_shops(g.branch_id, _inactive()))


@bp.post("/shops")
@menu_required(MENU)
def create_shop():
    return created(svc.create_shop(g.branch_id, json_body()))


@bp.put("/shops/<int:shop_id>")
@menu_required(MENU)
def update_shop(shop_id):
    return success(svc.update_shop(g.branch_id, shop_id, json_body()))
