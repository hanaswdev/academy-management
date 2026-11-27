import logging

from flask import current_app
from werkzeug.security import check_password_hash, generate_password_hash

from handler.db_handler import get_db
from handler.response_handler import ApiError, iso

logger = logging.getLogger(__name__)

STAFF_COLUMNS = (
    "id, name, nickname, email, phone, role, profile_image_path, is_active, "
    "last_login_at, password_changed_at, created_at"
)

_dummy_hash = None


def hash_password(password):
    """werkzeug.security 기본값(scrypt). academy-management admin 백엔드와 같다."""
    return generate_password_hash(password)


def check_password(password, password_hash):
    try:
        return check_password_hash(password_hash, password)
    except ValueError:
        # werkzeug 형식이 아닌 해시(예: v0.1의 bcrypt)는 검증할 수 없다 → reset-staff-password로 다시 설정
        return False


def _equalize_timing(password):
    global _dummy_hash
    if _dummy_hash is None:
        _dummy_hash = hash_password("timing-equalizer")
    check_password(password, _dummy_hash)


def get_staff(staff_id):
    with get_db() as cur:
        cur.execute(f"SELECT {STAFF_COLUMNS} FROM ankle_breaker.staff WHERE id = %s", (staff_id,))
        return cur.fetchone()


def _academy_owner_login(email):
    """admin.academies의 원장 로그인 정보 (학원 이메일 = 원장 로그인 ID, 비밀번호는 학원 등록 때 admin에서 입력)."""
    with get_db() as cur:
        cur.execute(
            """
            SELECT id, representative, mobile, email, owner_password_hash, owner_password_changed_at
              FROM admin.academies
             WHERE slug = %s AND lower(email) = %s AND owner_password_hash IS NOT NULL
            """,
            (current_app.config["ACADEMY_SLUG"], email),
        )
        return cur.fetchone()


def _sync_academy_owner(staff, email, password):
    """학원 이메일과 admin에서 정한 원장 비밀번호로 로그인하면 원장 스태프를 만들거나 비밀번호를 맞춘다.

    - 원장 스태프가 없으면 별도 등록 없이 만든다(이름=대표자, 연락처=대표 휴대폰).
    - 이미 있으면, admin에서 비밀번호를 바꾼 시각이 스태프 비밀번호 변경 시각보다 나중일 때만 admin 비밀번호로 맞춘다.
      (학원 서비스에서 원장이 직접 바꾼 더 새 비밀번호가 있으면 그쪽이 이긴다.)
    - 같은 이메일을 원장이 아닌 스태프가 쓰고 있으면 아무것도 하지 않는다.
    """
    owner = _academy_owner_login(email)
    if not owner or not check_password(password, owner["owner_password_hash"]):
        return staff
    changed_at = owner["owner_password_changed_at"]
    if staff is None:
        with get_db() as cur:
            cur.execute(
                f"""
                INSERT INTO ankle_breaker.staff (name, email, phone, role, password_hash, password_changed_at, login_allowed)
                VALUES (%s, %s, %s, 'owner', %s, %s, true)
                RETURNING {STAFF_COLUMNS}, password_hash
                """,
                (
                    owner["representative"] or "원장",
                    email,
                    "".join(ch for ch in (owner["mobile"] or "") if ch.isdigit()) or None,
                    owner["owner_password_hash"],
                    changed_at,
                ),
            )
            row = cur.fetchone()
            logger.info("academy owner staff created from admin.academies: id=%s", row["id"])
            return row
    if staff["role"] != "owner":
        return staff
    if staff["password_changed_at"] is None or (changed_at and changed_at > staff["password_changed_at"]):
        with get_db() as cur:
            cur.execute(
                f"""
                UPDATE ankle_breaker.staff
                   SET password_hash = %s, password_changed_at = %s, login_allowed = true
                 WHERE id = %s
                RETURNING {STAFF_COLUMNS}, password_hash
                """,
                (owner["owner_password_hash"], changed_at, staff["id"]),
            )
            return cur.fetchone()
    return staff


def authenticate(email, password):
    """자격증명이 맞으면 스태프를, 아니면 None을 돌려준다.

    학원 이메일(admin.academies.email)은 원장 로그인 ID다. admin에서 정한 원장 비밀번호로 처음 로그인하면
    원장 스태프를 자동으로 만든다(ANKLE-BREAKER.md §3.5).
    """
    with get_db() as cur:
        cur.execute(
            f"SELECT {STAFF_COLUMNS}, password_hash FROM ankle_breaker.staff WHERE lower(email) = %s",
            (email,),
        )
        staff = cur.fetchone()
    staff = _sync_academy_owner(staff, email, password)
    if not staff or not staff["password_hash"]:
        _equalize_timing(password)
        return None
    if not check_password(password, staff.pop("password_hash")):
        return None
    if not staff["is_active"]:
        raise ApiError(403, "FORBIDDEN", "비활성화된 계정입니다.")
    with get_db() as cur:
        cur.execute(
            "UPDATE ankle_breaker.staff SET last_login_at = now() WHERE id = %s RETURNING last_login_at",
            (staff["id"],),
        )
        staff["last_login_at"] = cur.fetchone()["last_login_at"]
    return staff


def serialize_staff(staff):
    return {
        "id": staff["id"],
        "name": staff["name"],
        "nickname": staff["nickname"],
        "email": staff["email"],
        "phone": staff["phone"],
        "role": staff["role"],
        "profile_image_path": staff["profile_image_path"],
        "last_login_at": iso(staff["last_login_at"]),
        "created_at": iso(staff["created_at"]),
    }
