from flask import Blueprint, g, request

from handler.jwt_handler import menu_required
from handler.response_handler import created, success
from services import branch_service
from utils.validators import json_body

bp = Blueprint("branches", __name__, url_prefix="/api/branches")

# 지점 관리(01_BRANCH.md)는 학원 공통 메뉴다. 권한은 현재 지점의 메뉴 권한으로 확인한다.
MENU = "settings_branches"  # menus.code


@bp.get("")
@menu_required(MENU)
def list_branches():
    include_inactive = request.args.get("include_inactive") in ("1", "true")
    return success(branch_service.list_branches(g.academy["id"], include_inactive))


@bp.post("")
@menu_required(MENU)
def create_branch():
    return created(branch_service.create_branch(g.academy["id"], json_body()))


@bp.put("/<int:branch_id>")
@menu_required(MENU)
def update_branch(branch_id):
    return success(branch_service.update_branch(g.academy["id"], branch_id, json_body()))


@bp.get("/<int:branch_id>/deactivation-impact")
@menu_required(MENU)
def deactivation_impact(branch_id):
    return success(branch_service.deactivation_impact(g.academy["id"], branch_id))


@bp.patch("/<int:branch_id>/status")
@menu_required(MENU)
def set_status(branch_id):
    return success(branch_service.set_branch_status(g.academy["id"], branch_id, json_body().get("status")))
