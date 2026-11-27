from flask import Blueprint, g, request

from handler.jwt_handler import any_menu_required as any_menu, menu_required
from handler.response_handler import created, success
from services import message_service as svc
from utils.forms import Form
from utils.validators import json_body

bp = Blueprint("messages", __name__, url_prefix="/api/messages")

# 메시지 관리 (27) · 발송현황 (26). 템플릿은 학원 공통, 발송 기록은 현재 지점(X-Branch-Id).
TEMPLATES = "message_templates"
HISTORY = "message_history"


@bp.get("/options")
@any_menu(TEMPLATES, HISTORY)
def options():
    return success(svc.options())


@bp.get("/templates")
@any_menu(TEMPLATES, HISTORY)
def list_templates():
    return success(svc.list_templates())


@bp.post("/templates")
@menu_required(TEMPLATES)
def create_template():
    return created(svc.create_template(json_body()))


@bp.put("/templates/<int:template_id>")
@menu_required(TEMPLATES)
def update_template(template_id):
    return success(svc.update_template(template_id, json_body()))


@bp.delete("/templates/<int:template_id>")
@menu_required(TEMPLATES)
def delete_template(template_id):
    svc.delete_template(template_id)
    return success(None)


@bp.get("/solapi-templates")
@menu_required(TEMPLATES)
def solapi_templates():
    return success(svc.solapi_templates())


@bp.post("/templates/sync")
@menu_required(TEMPLATES)
def sync_templates():
    return success(svc.sync_templates())


@bp.post("/templates/<int:template_id>/test")
@menu_required(TEMPLATES)
def test_send(template_id):
    return success(svc.test_send(g.branch_id, template_id, json_body()))


@bp.get("/logs")
@menu_required(HISTORY)
def list_logs():
    a = request.args
    f = Form(a)
    start = f.day("from", "시작일", required=True)
    end = f.day("to", "종료일", required=True)
    f.check()
    try:
        page, size = int(a.get("page", 1)), int(a.get("size", 20))
    except ValueError:
        page, size = 1, 20
    filters = {k: a.get(k) for k in ("channel", "trigger_code", "status")}
    filters["q"] = (a.get("q") or "").strip()[:50]
    return success(svc.list_logs(g.branch_id, start, end, filters, page, size))


@bp.get("/logs/<int:log_id>")
@menu_required(HISTORY)
def get_log(log_id):
    return success(svc.get_log(g.branch_id, log_id))


@bp.post("/logs/<int:log_id>/resend")
@menu_required(HISTORY)
def resend(log_id):
    body = request.get_json(silent=True) or {}
    return success(svc.resend(g.branch_id, log_id, bool(body.get("confirm_duplicate"))))


@bp.post("/logs/refresh")
@menu_required(HISTORY)
def refresh():
    """접수 상태 메시지의 결과를 솔라피에서 받아 온다"""
    return success({"updated": svc.refresh_results([g.branch_id])})
