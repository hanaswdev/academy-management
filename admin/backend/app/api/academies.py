from datetime import datetime, timezone

from flask import Blueprint, request
from flask_jwt_extended import jwt_required
from sqlalchemy import exists, func, or_, select
from werkzeug.security import generate_password_hash

from app.errors import Conflict, NotFound, ValidationError
from app.extensions import db
from app.models import Academy, Branch, Setting
from app.services import api_keys, uploads
from app.services.academy_provisioning import create_schema, schema_name, slug_problem
from app.services.crypto import decrypt, encrypt, mask
from app.utils.pagination import paginate, sort_clause
from app.utils.responses import created, iso, ok
from app.utils.validators import (
    EMAIL_RE,
    PHONE_RE,
    STATUSES,
    PASSWORD_RULE,
    URL_RE,
    Fields,
    json_body,
    normalize_business_no,
    valid_business_no,
    valid_password,
)

bp = Blueprint("academies", __name__, url_prefix="/api/academies")
IMAGE_KINDS = {"emblem": "emblem_path", "photo": "photo_path"}


@bp.before_request
@jwt_required(locations=["headers"])
def _auth():
    pass


def branch_count_expr():
    return select(func.count(Branch.id)).where(Branch.academy_id == Academy.id).correlate(Academy).scalar_subquery()


def serialize(a, branch_count=None):
    return {
        "id": a.id,
        "business_no": a.business_no,
        "name": a.name,
        "slug": a.slug,
        "schema": schema_name(a.slug),
        "sport": a.sport,
        "emblem_url": uploads.public_url(a.emblem_path),
        "photo_url": uploads.public_url(a.photo_path),
        "representative": a.representative,
        "phone": a.phone,
        "mobile": a.mobile,
        "email": a.email,
        "address": a.address,
        "address_detail": a.address_detail,
        "homepage": a.homepage,
        "status": a.status,
        "solapi_api_key": mask(decrypt(a.solapi_api_key_enc)),
        "solapi_api_secret": mask(decrypt(a.solapi_api_secret_enc)),
        "kakao_channel_profile_id": a.kakao_channel_profile_id,
        "sms_sender_number": a.sms_sender_number,
        "note": a.note,
        "api_key_prefix": a.api_key_prefix,
        "api_key_issued_at": iso(a.api_key_issued_at),
        "owner_password_set": bool(a.owner_password_hash),
        "owner_password_changed_at": iso(a.owner_password_changed_at),
        "branch_count": branch_count,
        "created_at": iso(a.created_at),
        "updated_at": iso(a.updated_at),
    }


def get_academy(academy_id):
    academy = db.session.get(Academy, academy_id)
    if not academy:
        raise NotFound("학원을 찾을 수 없습니다.")
    return academy


def _detail(academy):
    count = db.session.execute(select(func.count(Branch.id)).where(Branch.academy_id == academy.id)).scalar_one()
    return serialize(academy, count)


def _clean(data, partial):
    f = Fields(data, partial=partial)
    f.str("name", required=True, max_len=100)
    f.str("business_no", required=True, max_len=12, transform=normalize_business_no)
    f.str("representative", required=True, max_len=50)
    f.str("email", required=True, pattern=EMAIL_RE, message="이메일 형식이 올바르지 않습니다.")
    f.str("sport", max_len=50)
    f.str("phone", max_len=20, pattern=PHONE_RE, message="전화번호 형식이 올바르지 않습니다.")
    f.str("mobile", max_len=20, pattern=PHONE_RE, message="전화번호 형식이 올바르지 않습니다.")
    f.str("address", max_len=255)
    f.str("address_detail", max_len=255)
    f.str("homepage", pattern=URL_RE, message="http:// 또는 https://로 시작하는 주소를 입력하세요.")
    f.str("kakao_channel_profile_id", max_len=100)
    f.str("sms_sender_number", max_len=20, pattern=PHONE_RE, message="전화번호 형식이 올바르지 않습니다.")
    f.str("note", max_len=5000)
    f.choice("status", STATUSES)
    if f.out.get("business_no") and not valid_business_no(f.out["business_no"]):
        f.errors["business_no"] = "유효하지 않은 사업자 등록번호입니다."
    out = f.check()
    # Solapi credentials: missing/null → keep, "" → clear, value → encrypt.
    for field in ("solapi_api_key", "solapi_api_secret"):
        value = data.get(field)
        if value is None:
            continue
        if not isinstance(value, str) or len(value) > 255:
            raise ValidationError({field: "255자 이하 문자열이어야 합니다."})
        out[f"{field}_enc"] = encrypt(value.strip()) if value.strip() else None
    # 원장 로그인 비밀번호: 등록 때 필수, 수정 때는 보낼 때만 바꾼다(지울 수 없다).
    password = data.get("owner_password")
    if password is None or password == "":
        if not partial:
            raise ValidationError({"owner_password": "필수 항목입니다."})
    elif not valid_password(password) or len(password.encode()) > 72:
        raise ValidationError({"owner_password": PASSWORD_RULE})
    else:
        out["owner_password_hash"] = generate_password_hash(password)
        out["owner_password_changed_at"] = datetime.now(timezone.utc)
    return out


def _check_business_no_unique(business_no, exclude_id=None):
    stmt = select(exists().where(Academy.business_no == business_no, Academy.id != (exclude_id or 0)))
    if db.session.execute(stmt).scalar_one():
        raise Conflict("이미 등록된 사업자 등록번호입니다.", {"business_no": "이미 등록된 사업자 등록번호입니다."})


@bp.get("")
def list_academies():
    count = branch_count_expr().label("branch_count")
    stmt = select(Academy, count)
    if q := request.args.get("q", "").strip():
        like = f"%{q}%"
        conds = [Academy.name.ilike(like), Academy.slug.ilike(like)]
        if digits := normalize_business_no(q):
            conds.append(Academy.business_no.like(f"%{digits}%"))
        stmt = stmt.where(or_(*conds))
    if status := request.args.get("status"):
        if status not in STATUSES:
            raise ValidationError({"status": "active 또는 inactive여야 합니다."})
        stmt = stmt.where(Academy.status == status)
    stmt = stmt.order_by(
        sort_clause(
            {"created_at": Academy.created_at, "name": Academy.name, "slug": Academy.slug, "status": Academy.status},
            "-created_at",
        ),
        Academy.id.desc(),
    )
    rows, meta = paginate(stmt)
    return ok([serialize(a, c) for a, c in rows], meta=meta)


@bp.get("/options")
def academy_options():
    """Lightweight list of every academy for pickers (log filters) — no paging, only id/name/slug/status."""
    rows = db.session.execute(select(Academy.id, Academy.name, Academy.slug, Academy.status).order_by(Academy.name, Academy.id)).all()
    return ok([{"id": i, "name": n, "slug": s, "status": st} for i, n, s, st in rows])


@bp.get("/check-slug")
def check_slug():
    reason = slug_problem(request.args.get("slug", "").strip())
    return ok({"available": reason is None, "reason": reason})


@bp.get("/<int:academy_id>")
def get_one(academy_id):
    return ok(_detail(get_academy(academy_id)))


@bp.post("")
def create():
    data = json_body()
    out = _clean(data, partial=False)
    slug = str(data.get("slug") or "").strip()
    if reason := slug_problem(slug):
        raise ValidationError({"slug": reason})
    _check_business_no_unique(out["business_no"])
    if "status" not in out:
        defaults = db.session.get(Setting, "academy_defaults")
        out["status"] = (defaults.value or {}).get("status", "active") if defaults else "active"
    academy = Academy(slug=slug, **out)
    db.session.add(academy)
    db.session.flush()
    create_schema(slug)
    key = api_keys.issue(academy)
    db.session.commit()
    return created({**_detail(academy), "api_key": key})


@bp.put("/<int:academy_id>")
def update(academy_id):
    academy = get_academy(academy_id)
    data = json_body()
    data.pop("slug", None)
    out = _clean(data, partial=True)
    if "business_no" in out:
        _check_business_no_unique(out["business_no"], academy.id)
    for k, v in out.items():
        setattr(academy, k, v)
    db.session.commit()
    return ok(_detail(academy))


@bp.patch("/<int:academy_id>/status")
def set_status(academy_id):
    academy = get_academy(academy_id)
    f = Fields(json_body())
    f.choice("status", STATUSES, required=True)
    academy.status = f.check()["status"]
    db.session.commit()
    return ok(_detail(academy))


@bp.post("/<int:academy_id>/images/<kind>")
def upload_image(academy_id, kind):
    academy = get_academy(academy_id)
    if kind not in IMAGE_KINDS:
        raise NotFound()
    rel = uploads.save_image(request.files.get("file"), academy.id, kind)
    old = getattr(academy, IMAGE_KINDS[kind])
    setattr(academy, IMAGE_KINDS[kind], rel)
    db.session.commit()
    uploads.delete_file(old)
    return ok(_detail(academy))


@bp.delete("/<int:academy_id>/images/<kind>")
def delete_image(academy_id, kind):
    academy = get_academy(academy_id)
    if kind not in IMAGE_KINDS:
        raise NotFound()
    old = getattr(academy, IMAGE_KINDS[kind])
    setattr(academy, IMAGE_KINDS[kind], None)
    db.session.commit()
    uploads.delete_file(old)
    return ok(_detail(academy))


@bp.post("/<int:academy_id>/api-key")
def reissue_api_key(academy_id):
    academy = get_academy(academy_id)
    key = api_keys.issue(academy)
    db.session.commit()
    return ok({**_detail(academy), "api_key": key})
