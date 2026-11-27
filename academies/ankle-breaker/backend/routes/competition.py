from flask import Blueprint, request

from handler.jwt_handler import any_menu_required, menu_required
from handler.response_handler import created, success
from services import competition_service as svc
from utils.validators import json_body

bp = Blueprint("competition", __name__, url_prefix="/api/competition")

# 선수관리 (11), 대회・시합 (12). 학원 공통(접근할 수 있는 지점의 데이터).
ROSTERS = "competition_rosters"
MATCHES = "competition_matches"


def _body():
    return request.get_json(silent=True) or {}


# ── 회원(기본) ──
@bp.get("/members")
@any_menu_required(ROSTERS, MATCHES)
def search_members():
    return success(svc.search_members(request.args.get("q")))


# ── 로스터 ──
@bp.get("/rosters")
@any_menu_required(ROSTERS, MATCHES)
def list_rosters():
    return success(svc.list_rosters())


@bp.post("/rosters")
@menu_required(ROSTERS)
def create_roster():
    return created(svc.create_roster(json_body()))


@bp.put("/rosters/<int:rid>")
@menu_required(ROSTERS)
def update_roster(rid):
    return success(svc.update_roster(rid, json_body()))


@bp.delete("/rosters/<int:rid>")
@menu_required(ROSTERS)
def delete_roster(rid):
    return success(svc.delete_roster(rid))


@bp.get("/roster-players")
@any_menu_required(ROSTERS, MATCHES)
def list_roster_players():
    return success(svc.list_roster_players(request.args.get("roster_id", type=int)))


@bp.get("/rosters/<int:rid>/candidates")
@menu_required(ROSTERS)
def candidates(rid):
    return success(svc.member_candidates(rid, request.args.get("q")))


@bp.post("/rosters/<int:rid>/players")
@menu_required(ROSTERS)
def add_roster_player(rid):
    return created(svc.add_roster_player(rid, json_body()))


@bp.put("/roster-players/<int:pid>")
@menu_required(ROSTERS)
def update_roster_player(pid):
    return success(svc.update_roster_player(pid, json_body()))


@bp.delete("/roster-players/<int:pid>")
@menu_required(ROSTERS)
def remove_roster_player(pid):
    return success(svc.remove_roster_player(pid))


# ── 대회・시합 ──
@bp.get("/options")
@menu_required(MATCHES)
def options():
    return success(svc.options())


@bp.get("/competitions")
@menu_required(MATCHES)
def list_competitions():
    a = request.args
    return success(svc.list_competitions(a.get("year", type=int), a.get("type"), a.get("state"), (a.get("q") or "").strip()[:50]))


@bp.post("/competitions")
@menu_required(MATCHES)
def create_competition():
    return created(svc.create_competition(json_body()))


@bp.get("/competitions/<int:cid>")
@menu_required(MATCHES)
def get_competition(cid):
    return success(svc.get_competition(cid))


@bp.put("/competitions/<int:cid>")
@menu_required(MATCHES)
def update_competition(cid):
    return success(svc.update_competition(cid, json_body()))


@bp.delete("/competitions/<int:cid>")
@menu_required(MATCHES)
def delete_competition(cid):
    svc.delete_competition(cid)
    return success(None)


@bp.get("/competitions/<int:cid>/timeline")
@menu_required(MATCHES)
def timeline(cid):
    return success(svc.list_timeline(cid))


@bp.post("/competitions/<int:cid>/timeline")
@menu_required(MATCHES)
def add_timeline(cid):
    return created(svc.save_timeline_item(cid, json_body()))


@bp.put("/competitions/<int:cid>/timeline/<int:tid>")
@menu_required(MATCHES)
def update_timeline(cid, tid):
    return success(svc.save_timeline_item(cid, json_body(), tid))


@bp.delete("/competitions/<int:cid>/timeline/<int:tid>")
@menu_required(MATCHES)
def delete_timeline(cid, tid):
    return success(svc.delete_timeline_item(cid, tid))


@bp.get("/competitions/<int:cid>/games/<int:tid>/sheet")
@menu_required(MATCHES)
def get_sheet(cid, tid):
    return success(svc.get_sheet(cid, tid))


@bp.put("/competitions/<int:cid>/games/<int:tid>/sheet")
@menu_required(MATCHES)
def save_sheet(cid, tid):
    return success(svc.save_sheet(cid, tid, json_body()))


@bp.get("/competitions/<int:cid>/players")
@menu_required(MATCHES)
def players(cid):
    return success(svc.players(cid))


@bp.post("/competitions/<int:cid>/import-roster")
@menu_required(MATCHES)
def import_roster(cid):
    return success(svc.import_roster(cid, json_body()))


@bp.put("/competitions/<int:cid>/players/<int:pid>")
@menu_required(MATCHES)
def update_player(cid, pid):
    return success(svc.update_player(cid, pid, json_body()))


@bp.delete("/competitions/<int:cid>/players/<int:pid>")
@menu_required(MATCHES)
def remove_player(cid, pid):
    return success(svc.remove_player(cid, pid))


@bp.post("/competitions/<int:cid>/companions")
@menu_required(MATCHES)
def add_companion(cid):
    return created(svc.save_companion(cid, json_body()))


@bp.put("/competitions/<int:cid>/companions/<int:xid>")
@menu_required(MATCHES)
def update_companion(cid, xid):
    return success(svc.save_companion(cid, json_body(), xid))


@bp.delete("/competitions/<int:cid>/companions/<int:xid>")
@menu_required(MATCHES)
def delete_companion(cid, xid):
    return success(svc.delete_companion(cid, xid))


@bp.put("/competitions/<int:cid>/fees/<kind>/<int:row_id>")
@menu_required(MATCHES)
def set_fee(cid, kind, row_id):
    return success(svc.set_fee(cid, kind, row_id, json_body()))


@bp.get("/competitions/<int:cid>/checklists")
@menu_required(MATCHES)
def checklists(cid):
    return success(svc.checklists(cid))


@bp.post("/competitions/<int:cid>/checklists/<kind>")
@menu_required(MATCHES)
def add_check(cid, kind):
    return created(svc.add_check(cid, kind, json_body()))


@bp.put("/competitions/<int:cid>/checklists/<kind>/<int:item_id>")
@menu_required(MATCHES)
def toggle_check(cid, kind, item_id):
    return success(svc.toggle_check(cid, kind, item_id, bool(_body().get("checked"))))


@bp.delete("/competitions/<int:cid>/checklists/<kind>/<int:item_id>")
@menu_required(MATCHES)
def delete_check(cid, kind, item_id):
    return success(svc.delete_check(cid, kind, item_id))


@bp.post("/competitions/<int:cid>/messages/<kind>")
@menu_required(MATCHES)
def send_message(cid, kind):
    return success(svc.send_message(cid, kind, _body()))
