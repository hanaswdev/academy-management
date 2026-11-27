from flask import Blueprint, g, request

from handler.jwt_handler import any_menu_required, menu_required
from handler.response_handler import created, success
from services import class_schedule_service as sched_svc
from services import curriculum_service as cur_svc
from services import group_class_service as group_svc
from services import pricing_service as price_svc
from utils.forms import Form
from utils.validators import json_body

bp = Blueprint("classes", __name__, url_prefix="/api/class")

# 수업관리: 커리큘럼(13, 학원 공통), 할인(14)・가격(15, 현재 지점 X-Branch-Id)
CURRICULUM = "class_curriculum"
DISCOUNTS = "class_discounts"
PRICING = "class_pricing"
# 과목・가격을 고르는 화면(그룹 수업 16, 수업시간표 17, 레슨 기록 24)이 생기면 여기에 메뉴를 더한다.
CURRICULUM_READERS = (CURRICULUM, "class_group", "class_schedule")


def _flag(name):
    return request.args.get(name) in ("1", "true")


# ── 커리큘럼: 과목 ──
@bp.get("/subjects")
@any_menu_required(*CURRICULUM_READERS)
def list_subjects():
    return success(cur_svc.list_subjects(_flag("active")))


@bp.post("/subjects")
@menu_required(CURRICULUM)
def create_subject():
    return created(cur_svc.create_subject(json_body()))


@bp.put("/subjects/order")
@menu_required(CURRICULUM)
def reorder_subjects():
    return success(cur_svc.reorder_subjects(json_body().get("ids")))


@bp.get("/subjects/<int:sid>")
@any_menu_required(*CURRICULUM_READERS)
def get_subject(sid):
    return success(cur_svc.get_subject(sid))


@bp.put("/subjects/<int:sid>")
@menu_required(CURRICULUM)
def update_subject(sid):
    return success(cur_svc.update_subject(sid, json_body()))


@bp.put("/subjects/<int:sid>/active")
@menu_required(CURRICULUM)
def set_subject_active(sid):
    return success(cur_svc.set_subject_active(sid, json_body().get("is_active")))


@bp.delete("/subjects/<int:sid>")
@menu_required(CURRICULUM)
def delete_subject(sid):
    return success(cur_svc.delete_subject(sid))


# ── 커리큘럼: step ──
@bp.post("/subjects/<int:sid>/steps")
@menu_required(CURRICULUM)
def create_step(sid):
    return created(cur_svc.create_step(sid, json_body()))


@bp.put("/subjects/<int:sid>/steps/order")
@menu_required(CURRICULUM)
def reorder_steps(sid):
    return success(cur_svc.reorder_steps(sid, json_body().get("ids")))


@bp.put("/subjects/<int:sid>/steps/<int:step_id>")
@menu_required(CURRICULUM)
def update_step(sid, step_id):
    return success(cur_svc.update_step(sid, step_id, json_body()))


@bp.delete("/subjects/<int:sid>/steps/<int:step_id>")
@menu_required(CURRICULUM)
def delete_step(sid, step_id):
    return success(cur_svc.delete_step(sid, step_id))


# ── 커리큘럼: 클래스 체크리스트 ──
@bp.get("/guidelines")
@any_menu_required(*CURRICULUM_READERS)
def list_guidelines():
    return success(cur_svc.list_guidelines(_flag("active")))


@bp.post("/guidelines")
@menu_required(CURRICULUM)
def create_guideline():
    return created(cur_svc.create_guideline(json_body()))


@bp.put("/guidelines/order")
@menu_required(CURRICULUM)
def reorder_guidelines():
    return success(cur_svc.reorder_guidelines(json_body().get("ids")))


@bp.put("/guidelines/<int:gid>")
@menu_required(CURRICULUM)
def update_guideline(gid):
    return success(cur_svc.update_guideline(gid, json_body()))


@bp.delete("/guidelines/<int:gid>")
@menu_required(CURRICULUM)
def delete_guideline(gid):
    return success(cur_svc.delete_guideline(gid))


# ── 할인 ──
@bp.get("/discounts")
@any_menu_required(DISCOUNTS, PRICING)
def get_discounts():
    return success(price_svc.get_discounts(g.branch_id))


@bp.put("/discounts/settings")
@menu_required(DISCOUNTS)
def update_discount_settings():
    return success(price_svc.update_discount_settings(g.branch_id, json_body()))


@bp.post("/discounts/tables")
@menu_required(DISCOUNTS)
def create_discount_table():
    return created(price_svc.create_table(g.branch_id, json_body()))


@bp.put("/discounts/tables/<int:tid>")
@menu_required(DISCOUNTS)
def update_discount_table(tid):
    return success(price_svc.update_table(g.branch_id, tid, json_body()))


@bp.delete("/discounts/tables/<int:tid>")
@menu_required(DISCOUNTS)
def delete_discount_table(tid):
    return success(price_svc.delete_table(g.branch_id, tid))


@bp.post("/discounts/policies")
@menu_required(DISCOUNTS)
def create_policy():
    return created(price_svc.create_policy(g.branch_id, json_body()))


@bp.put("/discounts/policies/<int:pid>")
@menu_required(DISCOUNTS)
def update_policy(pid):
    return success(price_svc.update_policy(g.branch_id, pid, json_body()))


@bp.delete("/discounts/policies/<int:pid>")
@menu_required(DISCOUNTS)
def delete_policy(pid):
    return success(price_svc.delete_policy(g.branch_id, pid))


@bp.post("/discounts/simulate")
@any_menu_required(DISCOUNTS, PRICING)
def simulate():
    return success(price_svc.simulate(g.branch_id, json_body()))


# ── 가격 ──
@bp.get("/pricing")
@any_menu_required(PRICING, DISCOUNTS)
def get_pricing():
    return success(price_svc.get_pricing(g.branch_id))


@bp.post("/pricing/plans")
@menu_required(PRICING)
def create_plan():
    return created(price_svc.create_plan(g.branch_id, json_body()))


@bp.put("/pricing/plans/<int:plan_id>")
@menu_required(PRICING)
def update_plan(plan_id):
    return success(price_svc.update_plan(g.branch_id, plan_id, json_body()))


@bp.delete("/pricing/plans/<int:plan_id>")
@menu_required(PRICING)
def delete_plan(plan_id):
    return success(price_svc.delete_plan(g.branch_id, plan_id))


@bp.post("/pricing/plans/<int:plan_id>/prices")
@menu_required(PRICING)
def change_plan_price(plan_id):
    return success(price_svc.change_plan_price(g.branch_id, plan_id, json_body()))


@bp.delete("/pricing/plans/<int:plan_id>/prices/<int:price_id>")
@menu_required(PRICING)
def delete_plan_price(plan_id, price_id):
    return success(price_svc.delete_plan_price(g.branch_id, plan_id, price_id))


@bp.put("/pricing/private/<int:coach_id>")
@menu_required(PRICING)
def save_private_prices(coach_id):
    return success(price_svc.save_private_prices(g.branch_id, coach_id, json_body()))


@bp.get("/pricing/table-text")
@menu_required(PRICING)
def price_table_text():
    return success({"text": price_svc.price_table_text(g.branch_id)})


@bp.post("/pricing/send")
@menu_required(PRICING)
def send_price_table():
    return success(price_svc.send_price_table(g.branch_id, json_body()))


# ── 그룹 수업 (16) ──
GROUP = "class_group"
SCHEDULE = "class_schedule"


@bp.get("/groups")
@any_menu_required(GROUP, SCHEDULE)
def list_groups():
    return success(group_svc.list_classes(g.branch_id, _flag("active")))


@bp.get("/group-options")
@any_menu_required(GROUP, SCHEDULE)
def group_options():
    return success(group_svc.options(g.branch_id))


@bp.post("/groups")
@menu_required(GROUP)
def create_group():
    return created(group_svc.create_class(g.branch_id, json_body()))


@bp.put("/groups/<int:cid>")
@menu_required(GROUP)
def update_group(cid):
    return success(group_svc.update_class(g.branch_id, cid, json_body()))


@bp.put("/groups/<int:cid>/active")
@menu_required(GROUP)
def set_group_active(cid):
    return success(group_svc.set_active(g.branch_id, cid, json_body().get("is_active")))


@bp.delete("/groups/<int:cid>")
@menu_required(GROUP)
def delete_group(cid):
    return success(group_svc.delete_class(g.branch_id, cid))


# ── 수업시간표 (17) ──
@bp.get("/schedule")
@menu_required(SCHEDULE)
def schedule_week():
    f = Form(request.args)
    start = f.day("from", "시작일", required=True)
    end = f.day("to", "종료일", required=True)
    court_id = f.ref("court_id", "코트")
    f.check()
    coaches = [int(x) for x in (request.args.get("coach_ids") or "").split(",") if x.strip().isdigit()]
    return success(sched_svc.week(g.branch_id, start, end, coaches or None, request.args.get("kind") or None, court_id))


@bp.get("/schedule/settings")
@menu_required(SCHEDULE)
def schedule_settings():
    return success(sched_svc.get_settings(g.branch_id))


@bp.put("/schedule/settings")
@menu_required(SCHEDULE)
def update_schedule_settings():
    return success(sched_svc.update_settings(g.branch_id, json_body()))


@bp.post("/slots")
@menu_required(SCHEDULE)
def create_slot():
    return created(sched_svc.create_slot(g.branch_id, json_body()))


@bp.get("/slots/<int:slot_id>")
@menu_required(SCHEDULE)
def get_slot(slot_id):
    return success(sched_svc.get_slot(g.branch_id, slot_id))


@bp.put("/slots/<int:slot_id>/end")
@menu_required(SCHEDULE)
def end_slot(slot_id):
    return success(sched_svc.end_slot(g.branch_id, slot_id, json_body()))


@bp.post("/slots/<int:slot_id>/change")
@menu_required(SCHEDULE)
def change_slot(slot_id):
    return success(sched_svc.change_slot(g.branch_id, slot_id, json_body()))


@bp.delete("/slots/<int:slot_id>")
@menu_required(SCHEDULE)
def delete_slot(slot_id):
    return success(sched_svc.delete_slot(g.branch_id, slot_id))


@bp.get("/sessions/<int:sid>")
@menu_required(SCHEDULE)
def get_session(sid):
    return success(sched_svc.get_session(g.branch_id, sid))


@bp.put("/sessions/<int:sid>/subjects")
@menu_required(SCHEDULE)
def set_session_subjects(sid):
    return success(sched_svc.set_session_subjects(g.branch_id, sid, json_body()))


@bp.get("/sessions/<int:sid>/cancel-preview")
@menu_required(SCHEDULE)
def cancel_preview(sid):
    return success(sched_svc.cancel_preview(g.branch_id, sid))


@bp.post("/sessions/<int:sid>/cancel")
@menu_required(SCHEDULE)
def cancel_session(sid):
    return success(sched_svc.cancel_session(g.branch_id, sid, json_body()))


@bp.put("/sessions/<int:sid>/attendance")
@menu_required(SCHEDULE)
def session_attendance(sid):
    """출석 체크(2026-11-27 결정: 시간표 수업 창에서)"""
    from services import enrollment_service

    return success(enrollment_service.set_attendance(g.branch_id, sid, json_body().get("items")))


@bp.post("/sessions/<int:sid>/restore")
@menu_required(SCHEDULE)
def restore_session(sid):
    return success(sched_svc.restore_session(g.branch_id, sid))


@bp.get("/courts")
@menu_required(SCHEDULE)
def schedule_courts():
    """수업 배치에 쓰는 코트(활성)"""
    from services import court_service

    return success(court_service.list_courts(g.branch_id, False))
