import logging
import re

from config import SUPER_ROLES
from handler.db_handler import get_db
from handler.response_handler import ApiError, iso
from services import admin_api

logger = logging.getLogger(__name__)

_PHONE_CHARS = re.compile(r"^[0-9-]+$")

# 본점 이름: admin.academies(학원 정보)가 본점이고, 지점 선택 등에는 "본점"으로 보인다.
# admin.branches의 본점 행 이름도 이 값으로 맞춘다(나머지 지점은 admin.branches의 이름 그대로).
HEAD_BRANCH_NAME = "본점"


def list_accessible_branches(staff, academy_id):
    """원장・개발자는 학원의 모든 활성 지점, 그 외는 소속 지점만 돌려준다. 주 소속 지점이 먼저 온다."""
    with get_db() as cur:
        cur.execute(
            """
            SELECT b.id, CASE WHEN b.id = s.head_branch_id THEN %(head_name)s ELSE b.name END AS name,
                   b.address, b.phone, b.business_hours,
                   COALESCE(sb.is_primary, false) AS is_primary
              FROM admin.branches b
              LEFT JOIN ankle_breaker.academy_settings s ON s.id = 1
              LEFT JOIN ankle_breaker.staff_branches sb
                     ON sb.branch_id = b.id AND sb.staff_id = %(staff_id)s
             WHERE b.academy_id = %(academy_id)s
               AND b.status = 'active'
               AND (%(all)s OR sb.staff_id IS NOT NULL)
             ORDER BY is_primary DESC, (b.id = s.head_branch_id) DESC NULLS LAST, b.id
            """,
            {"staff_id": staff["id"], "academy_id": academy_id, "all": staff["role"] in SUPER_ROLES,
             "head_name": HEAD_BRANCH_NAME},
        )
        return cur.fetchall()


def resolve_branch_id(branches, requested_id):
    """X-Branch-Id 요청값을 검증한다. 값이 없으면 첫 번째(주 소속) 지점을 쓴다."""
    if requested_id is None:
        return branches[0]["id"] if branches else None
    if not any(b["id"] == requested_id for b in branches):
        raise ApiError(403, "FORBIDDEN", "접근할 수 없는 지점입니다.")
    return requested_id


# ── 지점 관리 (01_BRANCH.md) ───────────────────────────────────────────────

def get_head_branch_id():
    with get_db() as cur:
        cur.execute("SELECT head_branch_id FROM ankle_breaker.academy_settings WHERE id = 1")
        row = cur.fetchone()
    return row["head_branch_id"] if row else None


def _academy_head_values(academy_id):
    """본점 정보의 출처: admin.academies (화면에는 늘 이 값을 보여준다). 이름만 "본점"."""
    with get_db() as cur:
        cur.execute(
            """
            SELECT %s AS name, address, address_detail, phone, representative AS manager, email AS manager_email,
                   mobile AS manager_phone, created_at
              FROM admin.academies WHERE id = %s
            """,
            (HEAD_BRANCH_NAME, academy_id),
        )
        return cur.fetchone()


_SYNC_KEYS = ("name", "address", "address_detail", "phone", "manager", "manager_email", "manager_phone")


def _head_payload(values):
    return {k: values[k] for k in _SYNC_KEYS if values[k]}


def ensure_head_branch(academy_id):
    """본점용 admin.branches 행이 없으면 admin 지점 등록 API로 한 번 만든다. 본점 행 id를 돌려준다."""
    head_id = get_head_branch_id()
    if head_id:
        return head_id
    branch = admin_api.create_branch(_head_payload(_academy_head_values(academy_id)))
    with get_db() as cur:
        cur.execute(
            "UPDATE ankle_breaker.academy_settings SET head_branch_id = %s WHERE id = 1 AND head_branch_id IS NULL",
            (branch["id"],),
        )
    logger.info("head branch created: id=%s", branch["id"])
    return branch["id"]


def try_ensure_head_branch(academy_id):
    """로그인·목록 조회처럼 실패해도 멈추면 안 되는 곳에서 쓴다."""
    try:
        return ensure_head_branch(academy_id)
    except ApiError as e:
        logger.warning("head branch not ensured: %s", e.code)
        return get_head_branch_id()


def _sync_head_branch(head_row, academy_values):
    """학원 정보가 바뀌었으면 본점 행을 admin 지점 수정 API로 맞춘다 (실패해도 목록은 보여준다)."""
    diff = {k: academy_values[k] for k in _SYNC_KEYS if academy_values[k] and head_row[k] != academy_values[k]}
    if not diff:
        return
    try:
        admin_api.update_branch(head_row["id"], diff)
    except ApiError as e:
        logger.warning("head branch sync failed: %s", e.code)


def _serialize(row, head_id):
    return {
        "id": row["id"],
        "name": row["name"],
        "address": row["address"],
        "address_detail": row["address_detail"],
        "phone": row["phone"],
        "manager": row["manager"],
        "manager_email": row["manager_email"],
        "manager_phone": row["manager_phone"],
        "status": row["status"],
        "is_head": row["id"] == head_id,
        "created_at": iso(row["created_at"]),
    }


_BRANCH_COLUMNS = "id, name, address, address_detail, phone, manager, manager_email, manager_phone, status, created_at"


def list_branches(academy_id, include_inactive=False):
    """맨 위가 본점(admin.academies 값), 나머지는 등록일 순."""
    head_id = try_ensure_head_branch(academy_id)
    with get_db() as cur:
        cur.execute(
            f"SELECT {_BRANCH_COLUMNS} FROM admin.branches WHERE academy_id = %s ORDER BY created_at, id",
            (academy_id,),
        )
        rows = cur.fetchall()
    academy_values = _academy_head_values(academy_id)
    head, others = None, []
    for row in rows:
        if row["id"] == head_id:
            _sync_head_branch(row, academy_values)
            head = {**_serialize(row, head_id), **{k: academy_values[k] for k in _SYNC_KEYS}, "status": "active"}
            head["created_at"] = iso(academy_values["created_at"])
        elif include_inactive or row["status"] == "active":
            others.append(_serialize(row, head_id))
    if head is None:
        # 본점 행을 아직 만들지 못했어도(admin 연동 전) 본점 정보는 보여준다
        head = {"id": None, **{k: academy_values[k] for k in _SYNC_KEYS}, "status": "active",
                "is_head": True, "created_at": iso(academy_values["created_at"])}
    return [head] + others


def get_branch(academy_id, branch_id):
    with get_db() as cur:
        cur.execute(
            f"SELECT {_BRANCH_COLUMNS} FROM admin.branches WHERE academy_id = %s AND id = %s",
            (academy_id, branch_id),
        )
        row = cur.fetchone()
    if not row:
        raise ApiError(404, "NOT_FOUND", "지점을 찾을 수 없습니다.")
    return row


def _reject_head(branch_id):
    if branch_id == get_head_branch_id():
        raise ApiError(403, "HEAD_BRANCH_LOCKED", "본점은 학원 관리 시스템에서 수정합니다.")


def clean_branch_input(body, partial=False):
    """입력 검증 (01_BRANCH.md 입력 검증). 전화번호는 숫자만 남겨 저장한다 (00_COMMON.md §4)."""
    out, fields = {}, {}

    def text(key, label, required=None, max_len=None):
        if partial and key not in body:
            return
        value = body.get(key)
        value = value.strip() if isinstance(value, str) else ""
        if required and not value:
            fields[key] = required
        elif max_len and len(value) > max_len:
            fields[key] = f"{max_len}자 이내로 입력하세요."
        else:
            out[key] = value or None

    def phone(key):
        if partial and key not in body:
            return
        value = body.get(key)
        value = value.strip() if isinstance(value, str) else ""
        if value and not _PHONE_CHARS.match(value):
            fields[key] = "숫자와 하이픈(-)만 입력하세요."
            return
        digits = value.replace("-", "")
        if digits and not 7 <= len(digits) <= 20:
            fields[key] = "전화번호 형식이 올바르지 않습니다."
            return
        out[key] = digits or None

    text("name", "지점명", required="지점명을 입력하세요.", max_len=100)
    text("address", "주소", required="주소를 입력하세요.", max_len=255)
    text("address_detail", "세부 주소", max_len=255)
    phone("phone")
    text("manager", "관리자", max_len=50)
    text("manager_email", "관리자 이메일", max_len=255)
    if out.get("manager_email") and not re.match(r"^[^@\s]+@[^@\s]+\.[^@\s]+$", out["manager_email"]):
        fields["manager_email"] = "이메일 형식이 올바르지 않습니다."
    phone("manager_phone")
    if fields:
        raise ApiError(400, "VALIDATION_ERROR", "입력값을 확인하세요.", fields)
    return out


def _add_membership(staff_id, branch_id):
    """관리자로 지정한 스태프를 그 지점 소속으로 추가한다(이미 소속이면 그대로)."""
    with get_db() as cur:
        cur.execute(
            """
            INSERT INTO ankle_breaker.staff_branches (staff_id, branch_id, is_primary)
            SELECT %(staff)s, %(branch)s, NOT EXISTS (
                       SELECT 1 FROM ankle_breaker.staff_branches WHERE staff_id = %(staff)s AND is_primary)
             WHERE EXISTS (SELECT 1 FROM ankle_breaker.staff WHERE id = %(staff)s AND is_active)
            ON CONFLICT (staff_id, branch_id) DO NOTHING
            """,
            {"staff": staff_id, "branch": branch_id},
        )


def _manager_staff_id(body):
    value = body.get("add_membership_staff_id")
    return value if isinstance(value, int) and not isinstance(value, bool) else None


def create_branch(academy_id, body):
    try_ensure_head_branch(academy_id)
    branch = admin_api.create_branch(clean_branch_input(body))
    if staff_id := _manager_staff_id(body):
        _add_membership(staff_id, branch["id"])
    return _serialize(get_branch(academy_id, branch["id"]), get_head_branch_id())


def update_branch(academy_id, branch_id, body):
    get_branch(academy_id, branch_id)
    _reject_head(branch_id)
    admin_api.update_branch(branch_id, clean_branch_input(body))
    if staff_id := _manager_staff_id(body):
        _add_membership(staff_id, branch_id)
    return _serialize(get_branch(academy_id, branch_id), get_head_branch_id())


def set_branch_status(academy_id, branch_id, status):
    if status not in ("active", "inactive"):
        raise ApiError(400, "VALIDATION_ERROR", "입력값을 확인하세요.", {"status": "active 또는 inactive여야 합니다."})
    get_branch(academy_id, branch_id)
    _reject_head(branch_id)
    admin_api.set_branch_status(branch_id, status)
    return _serialize(get_branch(academy_id, branch_id), get_head_branch_id())


def deactivation_impact(academy_id, branch_id):
    """비활성화 전에 보여줄 경고 건수. 수강 등록(19)·렌탈 예약(10) 테이블이 생기면 채운다."""
    get_branch(academy_id, branch_id)
    return {"active_enrollments": 0, "future_reservations": 0}
