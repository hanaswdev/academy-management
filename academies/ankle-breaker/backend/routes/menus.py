from flask import Blueprint, g

from handler.jwt_handler import token_required
from handler.response_handler import success
from services.menu_service import my_menus

bp = Blueprint("menus", __name__, url_prefix="/api/menus")


@bp.get("/me")
@token_required
def menus_me():
    """현재 지점에서 로그인 사용자가 접근할 수 있는 메뉴 (사이드바용, 02_MENUS.md)."""
    rows = my_menus(g.current_user, g.branch_id)
    keys = ("id", "code", "name", "path", "icon", "description", "spec_file", "category", "category_order", "category_icon", "sort_order")
    return success([{k: m[k] for k in keys} for m in rows], meta={"branch_id": g.branch_id})
