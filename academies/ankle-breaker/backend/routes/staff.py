from flask import Blueprint, g, request

from handler.jwt_handler import menu_required, token_required
from handler.response_handler import created, success
from services import staff_service
from utils.validators import json_body

bp = Blueprint("staff", __name__, url_prefix="/api/staff")

# 스태프 관리(03_STAFF.md)는 학원 공통 메뉴다. 권한은 현재 지점의 메뉴 권한으로 확인한다.
MENU = "settings_staff"  # menus.code


def _flag(name):
    return request.args.get(name) in ("1", "true")


@bp.get("")
@menu_required(MENU)
def list_staff():
    rows = staff_service.list_staff(g.academy["id"], g.current_user, _flag("include_inactive"))
    return success(rows, meta={"branches": staff_service.academy_branches(g.academy["id"])})


@bp.get("/options")
@token_required
def staff_options():
    """다른 화면의 스태프 선택 목록. 기본은 현재 지점 소속(?role=coach), ?all=true면 학원 전체 활성 스태프."""
    role = request.args.get("role") or None
    return success(staff_service.options(g.academy["id"], g.branch_id, role, _flag("all")))


@bp.post("")
@menu_required(MENU)
def create_staff():
    return created(staff_service.create_staff(g.academy, g.current_user, json_body()))


@bp.put("/<int:staff_id>")
@menu_required(MENU)
def update_staff(staff_id):
    return success(staff_service.update_staff(g.academy, g.current_user, staff_id, json_body()))


@bp.patch("/<int:staff_id>/status")
@menu_required(MENU)
def set_status(staff_id):
    return success(staff_service.set_status(g.academy, g.current_user, staff_id, json_body().get("is_active")))


@bp.post("/<int:staff_id>/profile-image")
@menu_required(MENU)
def upload_profile_image(staff_id):
    return success(staff_service.upload_profile_image(g.academy, g.current_user, staff_id, request.files.get("file")))


@bp.post("/<int:staff_id>/password-setup-link")
@menu_required(MENU)
def resend_setup_link(staff_id):
    return success(staff_service.resend_setup_link(g.academy, g.current_user, staff_id))
