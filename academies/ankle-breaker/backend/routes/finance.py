from flask import Blueprint, Response, g, request

from handler.jwt_handler import menu_required
from handler.response_handler import created, success
from services import finance_service as svc
from utils.forms import Form
from utils.validators import json_body

bp = Blueprint("finance", __name__, url_prefix="/api/finance")

# 수입・지출 (28_FINANCE.md). 현재 지점(X-Branch-Id), 원장・개발자는 ?scope=all로 전 지점 합산.
MENU = "dashboard_finance"  # menus.code


def _range():
    f = Form(request.args)
    start = f.day("from", "시작일", required=True)
    end = f.day("to", "종료일", required=True)
    f.check()
    return start, end


def _list_filters():
    a = request.args
    f = Form(a)
    cat = f.ref("category_id", "카테고리")
    f.check()
    return {"type": a.get("type"), "category_id": cat, "method": a.get("method"), "origin": a.get("origin"),
            "status": a.get("status"), "q": (a.get("q") or "").strip()[:50]}


def _int(key, default):
    try:
        return int(request.args.get(key, default))
    except ValueError:
        return default


@bp.get("/options")
@menu_required(MENU)
def options():
    return success(svc.options())


@bp.get("/categories")
@menu_required(MENU)
def list_categories():
    return success(svc.list_categories(request.args.get("include_inactive", "true") == "true"))


@bp.post("/categories")
@menu_required(MENU)
def create_category():
    return created(svc.create_category(json_body()))


@bp.put("/categories/order")
@menu_required(MENU)
def reorder_categories():
    body = json_body()
    return success(svc.reorder_categories(body.get("type"), body.get("ids")))


@bp.put("/categories/<int:category_id>")
@menu_required(MENU)
def update_category(category_id):
    return success(svc.update_category(category_id, json_body()))


@bp.delete("/categories/<int:category_id>")
@menu_required(MENU)
def delete_category(category_id):
    return success(svc.delete_category(category_id))


@bp.get("/summary")
@menu_required(MENU)
def summary():
    start, end = _range()
    return success(svc.summary(svc.branch_ids(request.args.get("scope")), start, end))


@bp.get("/receivables")
@menu_required(MENU)
def receivables():
    return success(svc.receivables(svc.branch_ids(request.args.get("scope"))))


@bp.get("/transactions")
@menu_required(MENU)
def list_transactions():
    start, end = _range()
    return success(svc.list_transactions(svc.branch_ids(request.args.get("scope")), start, end, _list_filters(),
                                         _int("page", 1), _int("size", 20)))


@bp.get("/transactions/export")
@menu_required(MENU)
def export_transactions():
    start, end = _range()
    body = svc.export_csv(svc.branch_ids(request.args.get("scope")), start, end, _list_filters())
    name = f"finance_{start.isoformat()}_{end.isoformat()}.csv"
    return Response(body, mimetype="text/csv; charset=utf-8",
                    headers={"Content-Disposition": f'attachment; filename="{name}"', "Cache-Control": "no-store"})


@bp.post("/transactions")
@menu_required(MENU)
def create_transaction():
    return created(svc.create_transaction(g.branch_id, json_body()))


@bp.get("/transactions/<int:tx_id>")
@menu_required(MENU)
def get_transaction(tx_id):
    return success(svc.get_transaction(g.branch_id, tx_id))


@bp.put("/transactions/<int:tx_id>")
@menu_required(MENU)
def update_transaction(tx_id):
    return success(svc.update_transaction(g.branch_id, tx_id, json_body()))


@bp.post("/transactions/<int:tx_id>/cancel")
@menu_required(MENU)
def cancel_transaction(tx_id):
    return success(svc.cancel_transaction(g.branch_id, tx_id))
