"""스태프 관리 (docs/specs/03_STAFF.md).

- 학원 공통 메뉴. 스태프는 하나 이상의 지점에 소속되고 지점마다 역할(staff_branches.role)이 다르다.
- staff.role은 대표 역할: 원장은 owner, 개발자는 developer, 그 밖에는 주 소속 지점의 역할.
- 원장은 학원 관리 시스템에서 정한 단 한 명(학원 이메일)이다. 학원 이메일로 처음 로그인할 때 만들어지고(auth_service),
  이 화면에서 만들거나 다른 사람을 원장으로 바꿀 수 없다. 원장의 이메일도 여기서 바꿀 수 없다.
- 개발자: 원장처럼 모든 지점・메뉴에 접근한다. 소속 지점 없이 둘 수 있다. 개발자 지정・해제와 개발자 계정 수정은 원장・개발자만.
- 권한 규칙(00_COMMON.md §7): 원장 계정 수정과 branch_manager 역할 부여는 원장(・개발자)만, 자기 자신은 비활성화할 수 없다.
- 로그인 허용이면 비밀번호 설정 링크(24시간)를 메일로 보낸다. 관리자는 비밀번호를 정하거나 볼 수 없다.
"""
import re

import psycopg2

from config import BRANCH_ROLES, SUPER_ROLES
from handler.db_handler import get_db
from handler.response_handler import ApiError, iso
from services import password_service
from services.branch_service import get_head_branch_id
from utils import uploads
from utils.validators import is_valid_email, normalize_email

_COLOR = re.compile(r"^#[0-9a-fA-F]{6}$")
_PHONE_CHARS = re.compile(r"^[0-9-]+$")

_LIST_SQL = """
SELECT s.id, s.name, s.nickname, s.email, s.phone, s.role, s.color, s.profile_image_path,
       s.password_hash IS NOT NULL AS has_password, s.login_allowed, s.is_active,
       s.last_login_at, s.created_at,
       COALESCE(
           json_agg(json_build_object(
               'branch_id', sb.branch_id, 'branch_name', b.name, 'branch_active', b.status = 'active',
               'role', sb.role, 'is_primary', sb.is_primary
           ) ORDER BY sb.is_primary DESC, b.created_at, b.id) FILTER (WHERE b.id IS NOT NULL),
           '[]'
       ) AS memberships
  FROM ankle_breaker.staff s
  LEFT JOIN ankle_breaker.staff_branches sb ON sb.staff_id = s.id
  LEFT JOIN admin.branches b ON b.id = sb.branch_id AND b.academy_id = %(academy)s
 WHERE (%(all)s OR s.is_active) AND (%(id)s::bigint IS NULL OR s.id = %(id)s)
 GROUP BY s.id
 ORDER BY (s.role = 'owner') DESC, (s.role = 'developer') DESC, s.name, s.id
"""


# ── 조회 ────────────────────────────────────────────────────────────────

def academy_branches(academy_id):
    """활성 지점(본점 먼저, 이후 등록순). 화면의 지점 그룹・소속 지점 선택에 쓴다."""
    head_id = get_head_branch_id()
    with get_db() as cur:
        cur.execute(
            """
            SELECT id, name FROM admin.branches
             WHERE academy_id = %s AND status = 'active'
             ORDER BY (id = %s) DESC, created_at, id
            """,
            (academy_id, head_id),
        )
        return [{"id": r["id"], "name": r["name"], "is_head": r["id"] == head_id} for r in cur.fetchall()]


def _serialize(row, head_id, actor_id):
    return {
        "id": row["id"],
        "name": row["name"],
        "nickname": row["nickname"],
        "email": row["email"],
        "phone": row["phone"],
        "role": row["role"],
        "color": row["color"],
        "profile_image_url": uploads.public_url(row["profile_image_path"]),
        "has_password": row["has_password"],
        "login_allowed": row["login_allowed"],
        "is_active": row["is_active"],
        "is_self": row["id"] == actor_id,
        "last_login_at": iso(row["last_login_at"]),
        "created_at": iso(row["created_at"]),
        "memberships": [{**m, "is_head": m["branch_id"] == head_id} for m in row["memberships"]],
    }


def _fetch(academy_id, staff_id=None, include_inactive=True):
    with get_db() as cur:
        cur.execute(_LIST_SQL, {"academy": academy_id, "all": include_inactive, "id": staff_id})
        return cur.fetchall()


def list_staff(academy_id, actor, include_inactive=False):
    head_id = get_head_branch_id()
    return [_serialize(r, head_id, actor["id"]) for r in _fetch(academy_id, None, include_inactive)]


def get_staff(academy_id, actor, staff_id):
    rows = _fetch(academy_id, staff_id)
    if not rows:
        raise ApiError(404, "NOT_FOUND", "스태프를 찾을 수 없습니다.")
    return _serialize(rows[0], get_head_branch_id(), actor["id"])


def options(academy_id, branch_id, role=None, all_staff=False):
    """다른 화면의 선택 목록용 활성 스태프.

    기본은 현재 지점 소속(role을 주면 그 지점 역할만). 원장은 소속과 관계없이 전 지점이라 role이 없을 때 함께 넣는다.
    all_staff면 학원의 모든 활성 스태프(role은 대표 역할).
    """
    if role is not None and role not in BRANCH_ROLES:
        raise ApiError(400, "VALIDATION_ERROR", "역할이 올바르지 않습니다.", {"role": "역할이 올바르지 않습니다."})
    with get_db() as cur:
        cur.execute(
            """
            SELECT s.id, s.name, s.nickname, s.email, s.phone, s.color,
                   CASE WHEN %(all)s OR s.role IN ('owner', 'developer') THEN s.role ELSE cur.role END AS role,
                   COALESCE(array_agg(sb.branch_id ORDER BY sb.is_primary DESC, sb.branch_id)
                            FILTER (WHERE b.id IS NOT NULL), '{}') AS branch_ids
              FROM ankle_breaker.staff s
              LEFT JOIN ankle_breaker.staff_branches cur ON cur.staff_id = s.id AND cur.branch_id = %(branch)s
              LEFT JOIN ankle_breaker.staff_branches sb ON sb.staff_id = s.id
              LEFT JOIN admin.branches b ON b.id = sb.branch_id AND b.academy_id = %(academy)s
             WHERE s.is_active
               AND (
                    %(all)s
                 OR (%(role)s::text IS NULL AND (cur.staff_id IS NOT NULL OR s.role IN ('owner', 'developer')))
                 OR (%(role)s::text IS NOT NULL AND cur.role = %(role)s)
               )
             GROUP BY s.id, cur.role
             ORDER BY (s.role = 'owner') DESC, (s.role = 'developer') DESC, s.name, s.id
            """,
            {"all": all_staff, "branch": branch_id, "role": role, "academy": academy_id},
        )
        return cur.fetchall()


# ── 입력 검증 ────────────────────────────────────────────────────────────

def _text(body, key, fields, required=None, max_len=None):
    value = body.get(key)
    value = value.strip() if isinstance(value, str) else ""
    if required and not value:
        fields[key] = required
    elif max_len and len(value) > max_len:
        fields[key] = f"{max_len}자 이내로 입력하세요."
    return value or None


def _clean_memberships(raw, allowed_branch_ids, fields, allow_empty=False):
    if not isinstance(raw, list) or (not raw and not allow_empty):
        fields["memberships"] = "소속 지점을 하나 이상 추가하세요."
        return []
    out, seen = [], set()
    for m in raw:
        if not isinstance(m, dict):
            fields["memberships"] = "소속 지점 정보가 올바르지 않습니다."
            return []
        branch_id, role, primary = m.get("branch_id"), m.get("role"), m.get("is_primary")
        if not isinstance(branch_id, int) or isinstance(branch_id, bool) or branch_id not in allowed_branch_ids:
            fields["memberships"] = "선택할 수 없는 지점이 있습니다."
            return []
        if branch_id in seen:
            fields["memberships"] = "같은 지점을 두 번 추가할 수 없습니다."
            return []
        if role not in BRANCH_ROLES:
            fields["memberships"] = "지점별 역할을 선택하세요."
            return []
        seen.add(branch_id)
        out.append({"branch_id": branch_id, "role": role, "is_primary": primary is True})
    if out and sum(m["is_primary"] for m in out) != 1:
        fields["memberships"] = "주 소속 지점을 하나 지정하세요."
    return out


def _clean_input(body, allowed_branch_ids, is_owner_target=False):
    """is_owner_target: 원장 수정. 원장・개발자는 소속 지점 없이 둘 수 있다."""
    fields = {}
    out = {
        "name": _text(body, "name", fields, required="성명을 입력하세요.", max_len=50),
        "nickname": _text(body, "nickname", fields, max_len=50),
    }

    email = normalize_email(body.get("email"))
    if not email:
        fields["email"] = "이메일을 입력하세요."
    elif not is_valid_email(email):
        fields["email"] = "이메일 형식이 올바르지 않습니다."
    out["email"] = email

    phone = body.get("phone")
    phone = phone.strip() if isinstance(phone, str) else ""
    digits = phone.replace("-", "")
    if not phone:
        fields["phone"] = "연락처를 입력하세요."
    elif not _PHONE_CHARS.match(phone):
        fields["phone"] = "숫자와 하이픈(-)만 입력하세요."
    elif not 7 <= len(digits) <= 20:
        fields["phone"] = "전화번호 형식이 올바르지 않습니다."
    out["phone"] = digits

    color = body.get("color")
    color = color.strip() if isinstance(color, str) else ""
    if color and not _COLOR.match(color):
        fields["color"] = "#RRGGBB 형식으로 입력하세요."
    out["color"] = color.lower() or None

    login_allowed = body.get("login_allowed", True)
    if not isinstance(login_allowed, bool):
        fields["login_allowed"] = "로그인 허용 값이 올바르지 않습니다."
    out["login_allowed"] = login_allowed is True

    if body.get("role") == "owner":
        fields["role"] = "원장은 학원 관리 시스템에서 정합니다."
    developer = body.get("developer", False)
    if not isinstance(developer, bool):
        fields["developer"] = "개발자 값이 올바르지 않습니다."
    out["developer"] = developer is True and not is_owner_target

    out["memberships"] = _clean_memberships(
        body.get("memberships"), allowed_branch_ids, fields, allow_empty=is_owner_target or out["developer"]
    )
    if fields:
        raise ApiError(400, "VALIDATION_ERROR", "입력값을 확인하세요.", fields)
    return out


def _active_branch_ids(academy_id):
    return {b["id"] for b in academy_branches(academy_id)}


def _is_owner(staff):
    return staff["role"] == "owner"


def _is_super(staff):
    return staff["role"] in SUPER_ROLES


def _guard_owner_target(actor, target):
    if _is_owner(target) and not _is_super(actor):
        raise ApiError(403, "FORBIDDEN", "원장 계정은 원장・개발자만 수정할 수 있습니다.")
    if target["role"] == "developer" and not _is_super(actor):
        raise ApiError(403, "FORBIDDEN", "개발자 계정은 원장・개발자만 수정할 수 있습니다.")


def _guard_developer(actor, developer, was_developer=False):
    """개발자 지정・해제는 원장・개발자만."""
    if developer != was_developer and not _is_super(actor):
        raise ApiError(403, "FORBIDDEN", "개발자 지정은 원장・개발자만 할 수 있습니다.",
                       {"developer": "개발자 지정은 원장・개발자만 할 수 있습니다."})


def _guard_branch_manager(actor, new_memberships, old_memberships=()):
    """branch_manager 역할 부여는 원장・개발자만. 이미 그 지점에서 지점장인 소속을 그대로 두는 것은 부여가 아니다."""
    if _is_super(actor):
        return
    before = {m["branch_id"] for m in old_memberships if m["role"] == "branch_manager"}
    if any(m["role"] == "branch_manager" and m["branch_id"] not in before for m in new_memberships):
        raise ApiError(403, "FORBIDDEN", "지점장 역할은 원장만 지정할 수 있습니다.",
                       {"memberships": "지점장 역할은 원장만 지정할 수 있습니다."})


def _representative_role(memberships):
    primary = next((m for m in memberships if m["is_primary"]), None)
    return primary["role"] if primary else "staff"


def _email_taken(cur, email, exclude_id=None):
    cur.execute(
        "SELECT 1 FROM ankle_breaker.staff WHERE lower(email) = %s AND (%s::bigint IS NULL OR id <> %s)",
        (email, exclude_id, exclude_id),
    )
    return cur.fetchone() is not None


_EMAIL_TAKEN = ApiError(409, "CONFLICT", "이미 등록된 이메일입니다.", {"email": "이미 등록된 이메일입니다."})


def _replace_memberships(cur, staff_id, memberships):
    cur.execute("DELETE FROM ankle_breaker.staff_branches WHERE staff_id = %s", (staff_id,))
    for m in memberships:
        cur.execute(
            """
            INSERT INTO ankle_breaker.staff_branches (staff_id, branch_id, role, is_primary)
            VALUES (%s, %s, %s, %s)
            """,
            (staff_id, m["branch_id"], m["role"], m["is_primary"]),
        )


# ── 등록・수정 ───────────────────────────────────────────────────────────

def create_staff(academy, actor, body):
    data = _clean_input(body, _active_branch_ids(academy["id"]))
    _guard_branch_manager(actor, data["memberships"])
    _guard_developer(actor, data["developer"])
    send = None
    try:
        with get_db() as cur:
            if _email_taken(cur, data["email"]):
                raise _EMAIL_TAKEN
            cur.execute(
                """
                INSERT INTO ankle_breaker.staff (name, nickname, email, phone, role, color, login_allowed)
                VALUES (%(name)s, %(nickname)s, %(email)s, %(phone)s, %(role)s, %(color)s, %(login_allowed)s)
                RETURNING id, name, email
                """,
                {**data, "role": "developer" if data["developer"] else _representative_role(data["memberships"])},
            )
            staff = cur.fetchone()
            _replace_memberships(cur, staff["id"], data["memberships"])
            if data["login_allowed"]:
                send = password_service.issue_setup_link(cur, dict(staff), academy["name"])
    except psycopg2.errors.UniqueViolation:
        raise _EMAIL_TAKEN from None
    mail_sent = send() if send else None
    return {**get_staff(academy["id"], actor, staff["id"]), "mail_sent": mail_sent}


def _load_target(academy_id, staff_id):
    rows = _fetch(academy_id, staff_id)
    if not rows:
        raise ApiError(404, "NOT_FOUND", "스태프를 찾을 수 없습니다.")
    return rows[0]


def update_staff(academy, actor, staff_id, body):
    target = _load_target(academy["id"], staff_id)
    _guard_owner_target(actor, target)
    old_memberships = target["memberships"]
    # 이미 소속된 지점은 비활성 지점이어도 그대로 둘 수 있다(새로 추가하는 지점은 활성 지점만)
    allowed = _active_branch_ids(academy["id"]) | {m["branch_id"] for m in old_memberships}
    if "login_allowed" not in body:
        body = {**body, "login_allowed": target["login_allowed"]}
    data = _clean_input(body, allowed, is_owner_target=_is_owner(target))
    _guard_branch_manager(actor, data["memberships"], old_memberships)
    _guard_developer(actor, data["developer"], target["role"] == "developer")
    if _is_owner(target) and data["email"] != normalize_email(target["email"]):
        raise ApiError(400, "VALIDATION_ERROR", "원장 이메일은 학원 관리 시스템의 학원 이메일입니다. 여기서 바꿀 수 없습니다.",
                       {"email": "원장 이메일은 학원 관리 시스템에서 바꿉니다."})
    is_self = target["id"] == actor["id"]
    if is_self and not data["login_allowed"]:
        raise ApiError(400, "VALIDATION_ERROR", "자기 자신의 로그인은 끌 수 없습니다.",
                       {"login_allowed": "자기 자신의 로그인은 끌 수 없습니다."})
    role = (
        "owner" if _is_owner(target)
        else "developer" if data["developer"]
        else _representative_role(data["memberships"])
    )
    turning_off = target["login_allowed"] and not data["login_allowed"]
    turning_on = not target["login_allowed"] and data["login_allowed"]
    # 이메일은 로그인 ID다. 바뀌면 새 주소로 비밀번호를 다시 설정하게 한다
    email_changed = data["login_allowed"] and data["email"] != normalize_email(target["email"])
    send = None
    try:
        with get_db() as cur:
            if _email_taken(cur, data["email"], staff_id):
                raise _EMAIL_TAKEN
            cur.execute(
                """
                UPDATE ankle_breaker.staff
                   SET name = %(name)s, nickname = %(nickname)s, email = %(email)s, phone = %(phone)s,
                       role = %(role)s, color = %(color)s, login_allowed = %(login_allowed)s
                 WHERE id = %(id)s
                RETURNING id, name, email, is_active
                """,
                {**data, "role": role, "id": staff_id},
            )
            staff = cur.fetchone()
            _replace_memberships(cur, staff_id, data["memberships"])
            if turning_off or email_changed:
                # 로그인을 끄거나 이메일(로그인 ID)을 바꾸면 비밀번호를 지우고 발급된 세션・링크도 모두 무효로 한다
                cur.execute(
                    "UPDATE ankle_breaker.staff SET password_hash = NULL, password_changed_at = now() WHERE id = %s",
                    (staff_id,),
                )
                password_service.revoke_tokens(cur, staff_id)
            if (turning_on or email_changed) and staff["is_active"]:
                send = password_service.issue_setup_link(cur, dict(staff), academy["name"])
    except psycopg2.errors.UniqueViolation:
        raise _EMAIL_TAKEN from None
    mail_sent = send() if send else None
    return {**get_staff(academy["id"], actor, staff_id), "mail_sent": mail_sent}


def set_status(academy, actor, staff_id, is_active):
    if not isinstance(is_active, bool):
        raise ApiError(400, "VALIDATION_ERROR", "입력값을 확인하세요.", {"is_active": "true 또는 false여야 합니다."})
    target = _load_target(academy["id"], staff_id)
    _guard_owner_target(actor, target)
    if target["id"] == actor["id"] and not is_active:
        raise ApiError(400, "VALIDATION_ERROR", "자기 자신은 비활성화할 수 없습니다.")
    with get_db() as cur:
        cur.execute("UPDATE ankle_breaker.staff SET is_active = %s WHERE id = %s", (is_active, staff_id))
        if not is_active:
            password_service.revoke_tokens(cur, staff_id)
    return get_staff(academy["id"], actor, staff_id)


def upload_profile_image(academy, actor, staff_id, file):
    target = _load_target(academy["id"], staff_id)
    _guard_owner_target(actor, target)
    path = uploads.save_image(file, "staff", field="file")
    with get_db() as cur:
        cur.execute(
            "SELECT profile_image_path FROM ankle_breaker.staff WHERE id = %s FOR UPDATE", (staff_id,)
        )
        old = cur.fetchone()["profile_image_path"]
        cur.execute("UPDATE ankle_breaker.staff SET profile_image_path = %s WHERE id = %s", (path, staff_id))
    if old and old != path:
        uploads.delete_file(old)
    return get_staff(academy["id"], actor, staff_id)


def resend_setup_link(academy, actor, staff_id):
    target = _load_target(academy["id"], staff_id)
    _guard_owner_target(actor, target)
    if not target["is_active"]:
        raise ApiError(400, "STAFF_INACTIVE", "비활성 스태프에게는 링크를 보낼 수 없습니다.")
    if not target["login_allowed"]:
        raise ApiError(400, "LOGIN_NOT_ALLOWED", "로그인 허용을 먼저 켜세요.")
    with get_db() as cur:
        send = password_service.issue_setup_link(cur, {k: target[k] for k in ("id", "name", "email")}, academy["name"])
    return {"mail_sent": send()}
