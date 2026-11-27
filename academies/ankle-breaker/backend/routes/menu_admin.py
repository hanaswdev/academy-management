"""메뉴 관리 화면 API (02_MENUS.md): /api/branch-menus, /api/menu-permissions.

원장과, 원장이 메뉴 관리 권한을 준 매니저・지점장이 쓴다(menu_required). 위임 규칙은 menu_admin_service._apply_rules.
"""
from flask import Blueprint, g, request

from handler.jwt_handler import menu_required
from handler.response_handler import ApiError, created, success
from services import menu_admin_service
from utils.validators import json_body

bp = Blueprint("menu_admin", __name__)
MENU = "settings_menus"  # menus.code


def _branch_id():
    if g.branch_id is None:
        raise ApiError(400, "BRANCH_REQUIRED", "지점을 선택하세요.")
    return g.branch_id


@bp.get("/api/branch-menus")
@menu_required(MENU)
def get_branch_menus():
    return success(menu_admin_service.get_branch_menus(_branch_id()))


@bp.put("/api/branch-menus")
@menu_required(MENU)
def save_branch_menus():
    # 본문은 배열 그대로이거나 {items: [...]}
    body = request.get_json(silent=True)
    items = body.get("items") if isinstance(body, dict) else body
    return success(menu_admin_service.save_branch_menus(_branch_id(), items))


@bp.post("/api/branch-menus")
@menu_required(MENU)
def create_menu():
    return created(menu_admin_service.create_menu(_branch_id(), json_body()))


@bp.get("/api/menu-permissions")
@menu_required(MENU)
def get_menu_permissions():
    return success(menu_admin_service.get_permission_matrix(_branch_id(), g.current_user))


@bp.put("/api/menu-permissions/<int:staff_id>")
@menu_required(MENU)
def save_menu_permissions(staff_id):
    return success(
        menu_admin_service.save_staff_permissions(
            _branch_id(), staff_id, json_body().get("menu_ids"), g.current_user
        )
    )


@bp.get("/api/menu-permissions/menus/<int:menu_id>")
@menu_required(MENU)
def get_menu_staff(menu_id):
    return success(menu_admin_service.get_menu_staff(_branch_id(), menu_id, g.current_user))


@bp.put("/api/menu-permissions/menus/<int:menu_id>")
@menu_required(MENU)
def save_menu_staff(menu_id):
    return success(
        menu_admin_service.save_menu_staff(_branch_id(), menu_id, json_body().get("staff_ids"), g.current_user)
    )
