from flask import Blueprint, g, request

from handler.jwt_handler import menu_required
from handler.response_handler import created, success
from services import promotion_service as svc
from utils.validators import json_body

bp = Blueprint("promotion", __name__, url_prefix="/api/promotion")

# 홍보 (07_BANNERS.md, 08_BROCHURES.md). 모두 현재 지점(X-Branch-Id).
BANNERS = "promotion_banners"
BROCHURES = "promotion_brochures"


def _crud(path, menu, list_fn, create_fn, update_fn, delete_fn, name):
    """목록・등록・수정・삭제 네 개를 한 번에 단다."""

    @menu_required(menu)
    def _list():
        return success(list_fn(g.branch_id))

    @menu_required(menu)
    def _create():
        return created(create_fn(g.branch_id, json_body()))

    @menu_required(menu)
    def _update(item_id):
        return success(update_fn(g.branch_id, item_id, json_body()))

    @menu_required(menu)
    def _delete(item_id):
        delete_fn(g.branch_id, item_id)
        return success(None)

    bp.add_url_rule(path, f"list_{name}", _list, methods=["GET"])
    bp.add_url_rule(path, f"create_{name}", _create, methods=["POST"])
    bp.add_url_rule(f"{path}/<int:item_id>", f"update_{name}", _update, methods=["PUT"])
    bp.add_url_rule(f"{path}/<int:item_id>", f"delete_{name}", _delete, methods=["DELETE"])


_crud("/banners", BANNERS, svc.list_banners, svc.create_banner, svc.update_banner, svc.delete_banner, "banner")
_crud("/banner-installations", BANNERS, lambda b: svc.list_installations(b, request.args.get("banner_id", type=int)),
      svc.create_installation, svc.update_installation, svc.delete_installation, "installation")
_crud("/brochures", BROCHURES, svc.list_brochures, svc.create_brochure, svc.update_brochure, svc.delete_brochure, "brochure")
_crud("/complexes", BROCHURES, svc.list_complexes, svc.create_complex, svc.update_complex, svc.delete_complex, "complex")
_crud("/distributions", BROCHURES, svc.list_distributions, svc.create_distribution, svc.update_distribution,
      svc.delete_distribution, "distribution")
_crud("/street-distributions", BROCHURES, svc.list_street, svc.create_street, svc.update_street, svc.delete_street, "street")


@bp.post("/banner-installations/<int:item_id>/remove")
@menu_required(BANNERS)
def confirm_removal(item_id):
    return success(svc.confirm_removal(g.branch_id, item_id, json_body() if request.data else {}))


@bp.get("/brochure-options")
@menu_required(BROCHURES)
def brochure_options():
    return success(svc.brochure_options(g.branch_id))
