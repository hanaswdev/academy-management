from flask import Blueprint, g, request

from handler.jwt_handler import menu_required
from handler.response_handler import created, success
from services import court_service as svc
from utils.validators import json_body

bp = Blueprint("courts", __name__, url_prefix="/api/courts")

# 코트 (05_COURTS.md). 종목・종류는 학원 공통이지만 현재 지점의 코트 메뉴 권한으로 확인한다.
MENU = "facility_courts"  # menus.code


@bp.get("")
@menu_required(MENU)
def list_courts():
    return success(svc.list_courts(g.branch_id, request.args.get("include_inactive") in ("1", "true")))


@bp.post("")
@menu_required(MENU)
def create_court():
    return created(svc.create_court(g.branch_id, json_body()))


@bp.put("/<int:court_id>")
@menu_required(MENU)
def update_court(court_id):
    return success(svc.update_court(g.branch_id, court_id, json_body()))


@bp.get("/floor-plan")
@menu_required(MENU)
def get_floor_plan():
    return success(svc.get_floor_plan(g.branch_id))


@bp.post("/floor-plan")
@menu_required(MENU)
def save_floor_plan():
    """multipart/form-data: file(jpg・png・webp), image_width, image_height"""
    return success(svc.save_floor_plan(g.branch_id, g.current_user["id"], request.files.get("file"),
                                       request.form.get("image_width"), request.form.get("image_height")))


@bp.get("/sports")
@menu_required(MENU)
def list_sports():
    return success(svc.list_sports())


@bp.post("/sports")
@menu_required(MENU)
def create_sport():
    svc.create_sport(json_body())
    return created(svc.list_sports())


@bp.put("/sports/<int:sport_id>")
@menu_required(MENU)
def update_sport(sport_id):
    svc.update_sport(sport_id, json_body())
    return success(svc.list_sports())


@bp.delete("/sports/<int:sport_id>")
@menu_required(MENU)
def delete_sport(sport_id):
    svc.delete_sport(sport_id)
    return success(svc.list_sports())


@bp.post("/sports/<int:sport_id>/types")
@menu_required(MENU)
def create_type(sport_id):
    svc.create_type(sport_id, json_body())
    return created(svc.list_sports())


@bp.put("/types/<int:type_id>")
@menu_required(MENU)
def update_type(type_id):
    svc.update_type(type_id, json_body())
    return success(svc.list_sports())


@bp.delete("/types/<int:type_id>")
@menu_required(MENU)
def delete_type(type_id):
    svc.delete_type(type_id)
    return success(svc.list_sports())
