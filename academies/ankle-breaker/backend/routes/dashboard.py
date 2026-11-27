from flask import Blueprint, g, request

from handler.jwt_handler import menu_required
from handler.response_handler import success
from services import dashboard_service as svc

bp = Blueprint("dashboard", __name__, url_prefix="/api/dashboard")

# 운영현황(30). 현재 지점, scope=all이면 원장의 전 지점 합산
MENU = "dashboard_overview"


def _all():
    return request.args.get("scope") == "all"


@bp.get("/overview")
@menu_required(MENU)
def overview():
    return success(svc.overview(g.branch_id, _all()))


@bp.get("/alerts")
@menu_required(MENU)
def alerts():
    return success(svc.alerts(g.branch_id, _all()))


@bp.get("/kpis")
@menu_required(MENU)
def kpis():
    return success(svc.kpis(g.branch_id, _all()))


@bp.get("/today")
@menu_required(MENU)
def today():
    return success(svc.today_items(g.branch_id, _all()))


@bp.get("/charts")
@menu_required(MENU)
def charts():
    return success(svc.charts(g.branch_id, _all()))
