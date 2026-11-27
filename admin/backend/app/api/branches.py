from flask import Blueprint, request
from flask_jwt_extended import jwt_required
from sqlalchemy import exists, select

from app.api.academies import get_academy
from app.errors import Conflict, NotFound, ValidationError
from app.extensions import db
from app.models import Branch
from app.utils.responses import created, iso, ok
from app.utils.validators import EMAIL_RE, PHONE_RE, STATUSES, Fields, json_body

bp = Blueprint("branches", __name__, url_prefix="/api/academies/<int:academy_id>/branches")


@bp.before_request
@jwt_required(locations=["headers"])
def _auth():
    pass


def serialize(b):
    return {
        "id": b.id,
        "academy_id": b.academy_id,
        "name": b.name,
        "address": b.address,
        "address_detail": b.address_detail,
        "phone": b.phone,
        "manager": b.manager,
        "manager_email": b.manager_email,
        "manager_phone": b.manager_phone,
        "business_hours": b.business_hours,
        "status": b.status,
        "created_at": iso(b.created_at),
        "updated_at": iso(b.updated_at),
    }


def get_branch(academy_id, branch_id):
    branch = db.session.get(Branch, branch_id)
    if not branch or branch.academy_id != academy_id:
        raise NotFound("지점을 찾을 수 없습니다.")
    return branch


def clean_branch(partial):
    f = Fields(json_body(), partial=partial)
    f.str("name", required=True, max_len=100)
    f.str("address", required=True, max_len=255)
    f.str("address_detail", max_len=255)
    f.str("phone", max_len=20, pattern=PHONE_RE, message="전화번호 형식이 올바르지 않습니다.")
    f.str("manager", max_len=50)
    f.str("manager_email", max_len=255, pattern=EMAIL_RE, message="이메일 형식이 올바르지 않습니다.")
    f.str("manager_phone", max_len=20, pattern=PHONE_RE, message="전화번호 형식이 올바르지 않습니다.")
    f.str("business_hours")
    f.choice("status", STATUSES)
    return f.check()


def check_branch_name(academy_id, name, exclude_id=0):
    stmt = select(exists().where(Branch.academy_id == academy_id, Branch.name == name, Branch.id != exclude_id))
    if db.session.execute(stmt).scalar_one():
        raise Conflict("같은 이름의 지점이 이미 있습니다.", {"name": "같은 이름의 지점이 이미 있습니다."})


@bp.get("")
def list_branches(academy_id):
    get_academy(academy_id)
    stmt = select(Branch).where(Branch.academy_id == academy_id)
    if status := request.args.get("status"):
        if status not in STATUSES:
            raise ValidationError({"status": "active 또는 inactive여야 합니다."})
        stmt = stmt.where(Branch.status == status)
    rows = db.session.execute(stmt.order_by(Branch.created_at, Branch.id)).scalars()
    return ok([serialize(b) for b in rows])


@bp.get("/<int:branch_id>")
def get_one(academy_id, branch_id):
    return ok(serialize(get_branch(academy_id, branch_id)))


@bp.post("")
def create(academy_id):
    get_academy(academy_id)
    out = clean_branch(partial=False)
    check_branch_name(academy_id, out["name"])
    branch = Branch(academy_id=academy_id, **out)
    db.session.add(branch)
    db.session.commit()
    return created(serialize(branch))


@bp.put("/<int:branch_id>")
def update(academy_id, branch_id):
    branch = get_branch(academy_id, branch_id)
    out = clean_branch(partial=True)
    if "name" in out:
        check_branch_name(academy_id, out["name"], branch.id)
    for k, v in out.items():
        setattr(branch, k, v)
    db.session.commit()
    return ok(serialize(branch))


@bp.patch("/<int:branch_id>/status")
def set_status(academy_id, branch_id):
    branch = get_branch(academy_id, branch_id)
    f = Fields(json_body())
    f.choice("status", STATUSES, required=True)
    branch.status = f.check()["status"]
    db.session.commit()
    return ok(serialize(branch))
