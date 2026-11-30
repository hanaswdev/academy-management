from datetime import date

from flask import Blueprint, g, request

from handler.jwt_handler import any_menu_required, menu_required
from handler.response_handler import ApiError, created, success
from services import counsel_service as counsel_svc
from services import enrollment_service as enr_svc
from services import member_service as member_svc
from services import renewal_service
from utils.validators import json_body

bp = Blueprint("members", __name__, url_prefix="/api/member")

# 회원관리: 멤버・등록(19), 상담(20). 현재 지점(X-Branch-Id)
MEMBERS = "member_members"
COUNSEL = "member_counsel"
# 상담 화면에서 멤버 등록・체험 등록으로 이어진다.
MEMBER_WRITERS = (MEMBERS, COUNSEL)
# 선수관리・대회 화면의 "새 회원"도 같은 등록창(19)을 쓴다.
MEMBER_CREATORS = MEMBER_WRITERS + ("competition_rosters", "competition_matches")


def _day(name):
    v = request.args.get(name)
    if not v:
        return None
    try:
        return date.fromisoformat(v)
    except ValueError:
        raise ApiError(400, "VALIDATION_ERROR", "날짜가 올바르지 않습니다.") from None


def _int(name):
    v = request.args.get(name)
    return int(v) if v and v.isdigit() else None


# ── 멤버 ──
@bp.get("/members")
@menu_required(MEMBERS)
def list_members():
    return success(member_svc.list_members(g.branch_id, request.args.get("status") or None, request.args.get("q"), _int("page") or 1))


@bp.get("/members/search")
@any_menu_required(*MEMBER_CREATORS)
def search_members():
    return success(member_svc.search(g.branch_id, request.args.get("q"), _int("exclude")))


@bp.get("/members/duplicates")
@any_menu_required(*MEMBER_CREATORS)
def duplicate_members():
    return success(member_svc.duplicates(g.branch_id, request.args.get("name"), _day("birth_date"), request.args.get("phone"), _int("exclude")))


@bp.post("/members")
@any_menu_required(*MEMBER_CREATORS)
def create_member():
    return created(member_svc.create_member(g.branch_id, json_body()))


@bp.get("/members/<int:mid>")
@menu_required(MEMBERS)
def get_member(mid):
    return success(member_svc.get_member(g.branch_id, mid))


@bp.put("/members/<int:mid>")
@menu_required(MEMBERS)
def update_member(mid):
    return success(member_svc.update_member(g.branch_id, mid, json_body()))


@bp.post("/members/<int:mid>/consent-request")
@menu_required(MEMBERS)
def consent_request(mid):
    from services import consent_service

    return success(consent_service.send_request(g.branch_id, mid))


@bp.put("/members/<int:mid>/channel")
@menu_required(MEMBERS)
def set_channel(mid):
    return success(member_svc.set_channel(g.branch_id, mid, json_body().get("joined")))


# ── 수강 등록 ──
@bp.get("/enroll/options")
@any_menu_required(*MEMBER_WRITERS)
def enroll_options():
    return success(enr_svc.options(g.branch_id))


@bp.get("/enroll/group-sessions")
@any_menu_required(*MEMBER_WRITERS)
def enroll_group_sessions():
    return success(enr_svc.group_sessions(g.branch_id, _int("class_id"), _day("from"), _day("to"), _int("member_id")))


@bp.get("/enroll/coach-busy")
@menu_required(MEMBERS)
def enroll_coach_busy():
    return success(enr_svc.coach_busy(g.branch_id, _int("coach_id"), _day("from"), _day("to")))


@bp.post("/members/<int:mid>/quote")
@menu_required(MEMBERS)
def quote(mid):
    return success(enr_svc.quote(g.branch_id, mid, json_body()))


@bp.post("/members/<int:mid>/enrollments")
@menu_required(MEMBERS)
def create_enrollment(mid):
    return created(enr_svc.create_enrollment(g.branch_id, mid, json_body()))


@bp.post("/members/<int:mid>/trial")
@any_menu_required(*MEMBER_WRITERS)
def create_trial(mid):
    return created(enr_svc.create_trial(g.branch_id, mid, json_body()))


@bp.post("/enrollments/<int:eid>/payment")
@menu_required(MEMBERS)
def confirm_payment(eid):
    return success(enr_svc.confirm_payment(g.branch_id, eid, json_body()))


@bp.delete("/enrollments/<int:eid>/payment")
@menu_required(MEMBERS)
def undo_payment(eid):
    return success(enr_svc.undo_payment(g.branch_id, eid))


@bp.post("/enrollments/<int:eid>/payment-message")
@menu_required(MEMBERS)
def payment_message(eid):
    return success(enr_svc.payment_message(g.branch_id, eid))


@bp.post("/enrollments/<int:eid>/renewal-message")
@menu_required(MEMBERS)
def renewal_message(eid):
    return success(renewal_service.send(g.branch_id, eid))


@bp.post("/enrollments/<int:eid>/cancel")
@menu_required(MEMBERS)
def cancel_enrollment(eid):
    return success(enr_svc.cancel_enrollment(g.branch_id, eid))


@bp.get("/enrollments/<int:eid>/refund")
@menu_required(MEMBERS)
def refund_preview(eid):
    return success(enr_svc.refund_preview(g.branch_id, eid))


@bp.post("/enrollments/<int:eid>/refund")
@menu_required(MEMBERS)
def refund(eid):
    return success(enr_svc.refund(g.branch_id, eid, json_body()))


@bp.get("/enrollment-sessions/<int:es_id>/options/<kind>")
@menu_required(MEMBERS)
def move_options(es_id, kind):
    return success(enr_svc.move_options(g.branch_id, es_id, kind))


@bp.post("/enrollment-sessions/<int:es_id>/options/<kind>/check")
@menu_required(MEMBERS)
def private_slot_check(es_id, kind):
    return success(enr_svc.private_slot_check(g.branch_id, es_id, kind, json_body()))


@bp.post("/enrollment-sessions/<int:es_id>/makeup")
@menu_required(MEMBERS)
def makeup(es_id):
    return success(enr_svc.makeup(g.branch_id, es_id, json_body()))


@bp.post("/enrollment-sessions/<int:es_id>/carryover")
@menu_required(MEMBERS)
def carryover(es_id):
    return success(enr_svc.carryover(g.branch_id, es_id, json_body()))


@bp.post("/enrollment-sessions/<int:es_id>/carryover-date")
@menu_required(MEMBERS)
def schedule_carryover(es_id):
    return success(enr_svc.schedule_carryover(g.branch_id, es_id, json_body()))


@bp.get("/enrollment-sessions/<int:es_id>/changes")
@menu_required(MEMBERS)
def changes(es_id):
    return success(enr_svc.change_proof(g.branch_id, es_id))


# ── 상담 ──
@bp.get("/counsels")
@menu_required(COUNSEL)
def list_counsels():
    return success(counsel_svc.list_counsels(g.branch_id, request.args.to_dict()))


@bp.get("/counsels/options")
@menu_required(COUNSEL)
def counsel_options():
    return success(counsel_svc.options(g.branch_id))


@bp.get("/counsels/history")
@menu_required(COUNSEL)
def counsel_history():
    return success(counsel_svc.history(g.branch_id, request.args.get("phone")))


@bp.post("/counsels")
@menu_required(COUNSEL)
def create_counsel():
    return created(counsel_svc.create_counsel(g.branch_id, json_body()))


@bp.get("/counsels/<int:cid>")
@menu_required(COUNSEL)
def get_counsel(cid):
    return success(counsel_svc.get_counsel(g.branch_id, cid))


@bp.put("/counsels/<int:cid>")
@menu_required(COUNSEL)
def update_counsel(cid):
    return success(counsel_svc.update_counsel(g.branch_id, cid, json_body()))


@bp.delete("/counsels/<int:cid>")
@menu_required(COUNSEL)
def delete_counsel(cid):
    return success(counsel_svc.delete_counsel(g.branch_id, cid))


@bp.put("/counsels/<int:cid>/status")
@menu_required(COUNSEL)
def counsel_status(cid):
    return success(counsel_svc.set_status(g.branch_id, cid, json_body()))


@bp.post("/counsels/<int:cid>/notes")
@menu_required(COUNSEL)
def add_note(cid):
    return created(counsel_svc.add_note(g.branch_id, cid, json_body()))


@bp.delete("/counsels/<int:cid>/notes/<int:nid>")
@menu_required(COUNSEL)
def delete_note(cid, nid):
    return success(counsel_svc.delete_note(g.branch_id, cid, nid))


@bp.post("/counsels/<int:cid>/channel-guide")
@menu_required(COUNSEL)
def channel_guide(cid):
    return success(counsel_svc.send_channel_guide(g.branch_id, cid))


@bp.get("/counsels/<int:cid>/member-prefill")
@menu_required(COUNSEL)
def member_prefill(cid):
    return success(counsel_svc.member_prefill(g.branch_id, cid))
