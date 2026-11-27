"""학원 서비스(서버 간 호출)용 지점 API. API Key로 인증한 학원의 지점만 다룬다 (ADMIN.md §8.7).

관리자 화면의 지점 API(§8.4)와 같은 검증·응답 형식을 쓴다. 대상 학원은 URL이 아니라 API Key로 정한다.
"""
from flask import Blueprint, g, request
from sqlalchemy import select

from app.api.branches import check_branch_name, clean_branch, get_branch, serialize
from app.errors import ValidationError
from app.extensions import db
from app.models import Branch
from app.services.api_keys import require_api_key
from app.utils.responses import created, ok
from app.utils.validators import STATUSES, Fields, json_body

bp = Blueprint("service_branches", __name__, url_prefix="/api/service/branches")


@bp.before_request
@require_api_key()
def _auth():
    pass


@bp.get("")
def list_branches():
    stmt = select(Branch).where(Branch.academy_id == g.academy.id)
    if status := request.args.get("status"):
        if status not in STATUSES:
            raise ValidationError({"status": "active 또는 inactive여야 합니다."})
        stmt = stmt.where(Branch.status == status)
    rows = db.session.execute(stmt.order_by(Branch.created_at, Branch.id)).scalars()
    return ok([serialize(b) for b in rows])


@bp.get("/<int:branch_id>")
def get_one(branch_id):
    return ok(serialize(get_branch(g.academy.id, branch_id)))


@bp.post("")
def create():
    out = clean_branch(partial=False)
    check_branch_name(g.academy.id, out["name"])
    branch = Branch(academy_id=g.academy.id, **out)
    db.session.add(branch)
    db.session.commit()
    return created(serialize(branch))


@bp.put("/<int:branch_id>")
def update(branch_id):
    branch = get_branch(g.academy.id, branch_id)
    out = clean_branch(partial=True)
    if "name" in out:
        check_branch_name(g.academy.id, out["name"], branch.id)
    for k, v in out.items():
        setattr(branch, k, v)
    db.session.commit()
    return ok(serialize(branch))


@bp.patch("/<int:branch_id>/status")
def set_status(branch_id):
    branch = get_branch(g.academy.id, branch_id)
    f = Fields(json_body())
    f.choice("status", STATUSES, required=True)
    branch.status = f.check()["status"]
    db.session.commit()
    return ok(serialize(branch))
