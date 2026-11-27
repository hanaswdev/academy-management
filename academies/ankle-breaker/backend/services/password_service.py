"""비밀번호 설정・재설정 토큰 (ANKLE-BREAKER.md §3.2~3.3, 03_STAFF.md 로그인 계정 발급).

- 토큰은 32바이트 랜덤(urlsafe)이고 DB에는 SHA-256 hex만 둔다. 한 번만 쓴다.
- setup: 스태프 등록・재발송(24시간), reset: 로그인 화면 비밀번호 찾기(30분).
- 링크・토큰은 메일로만 보내고 API 응답이나 로그에 남기지 않는다.
"""
import hashlib
import logging
import secrets
import threading
from datetime import timedelta

from config import Config
from handler.db_handler import get_db
from handler.response_handler import ApiError
from services.auth_service import check_password, hash_password
from utils import mailer
from utils.validators import password_policy_error

logger = logging.getLogger(__name__)

TTL = {"setup": timedelta(hours=24), "reset": timedelta(minutes=30)}
RESET_COOLDOWN = timedelta(minutes=1)


def _hash(token):
    return hashlib.sha256(token.encode()).hexdigest()


def build_link(token):
    base = (Config.FRONTEND_URL_PATTERN or Config.BASE_URL + "/app").replace("{slug}", Config.ACADEMY_SLUG)
    return f"{base.rstrip('/')}/reset-password?token={token}"


def create_token(cur, staff_id, purpose):
    """이전에 쓰지 않은 토큰은 모두 무효로 하고 새 토큰(평문)을 돌려준다. 호출한 트랜잭션 안에서 실행된다."""
    cur.execute(
        "UPDATE ankle_breaker.password_tokens SET used_at = now() WHERE staff_id = %s AND used_at IS NULL",
        (staff_id,),
    )
    token = secrets.token_urlsafe(32)
    cur.execute(
        """
        INSERT INTO ankle_breaker.password_tokens (staff_id, token_hash, purpose, expires_at)
        VALUES (%s, %s, %s, now() + %s)
        """,
        (staff_id, _hash(token), purpose, TTL[purpose]),
    )
    return token


def revoke_tokens(cur, staff_id):
    cur.execute(
        "UPDATE ankle_breaker.password_tokens SET used_at = now() WHERE staff_id = %s AND used_at IS NULL",
        (staff_id,),
    )


def _mail_setup(staff, token, academy_name):
    link = build_link(token)
    subject = f"[{academy_name}] 비밀번호 설정 안내"
    text = (
        f"{staff['name']}님, {academy_name} 학원 관리 서비스 계정이 등록되었습니다.\n\n"
        f"아래 링크에서 비밀번호를 설정하세요. 링크는 24시간 동안 한 번만 쓸 수 있습니다.\n\n{link}\n\n"
        f"로그인 ID: {staff['email']}\n"
    )
    return mailer.send_mail(staff["email"], subject, text, _html(subject, text, link, "비밀번호 설정"))


def _mail_reset(staff, token, academy_name):
    link = build_link(token)
    subject = f"[{academy_name}] 비밀번호 재설정 안내"
    text = (
        f"{staff['name']}님, 비밀번호 재설정을 요청하셨습니다.\n\n"
        f"아래 링크에서 새 비밀번호를 설정하세요. 링크는 30분 동안 한 번만 쓸 수 있습니다.\n\n{link}\n\n"
        "요청하지 않으셨다면 이 메일을 무시하세요. 비밀번호는 바뀌지 않습니다.\n"
    )
    return mailer.send_mail(staff["email"], subject, text, _html(subject, text, link, "비밀번호 재설정"))


def _html(subject, text, link, button):
    from html import escape

    body = "".join(f"<p>{escape(p).replace(chr(10), '<br>')}</p>" for p in text.replace(link, "").split("\n\n") if p.strip())
    return (
        f"<!doctype html><html><body style=\"font-family:sans-serif;line-height:1.6\">"
        f"<h2>{escape(subject)}</h2>{body}"
        f"<p><a href=\"{escape(link)}\" style=\"display:inline-block;padding:10px 18px;background:#2384f5;"
        f"color:#fff;border-radius:6px;text-decoration:none\">{escape(button)}</a></p>"
        f"</body></html>"
    )


def issue_setup_link(cur, staff, academy_name):
    """setup 토큰을 만든다. 메일은 트랜잭션이 끝난 뒤 send()로 보낸다 → (send 함수)."""
    token = create_token(cur, staff["id"], "setup")
    return lambda: _mail_setup(staff, token, academy_name)


# ── 비로그인 흐름 ─────────────────────────────────────────────────────────

def request_reset(email, academy_name):
    """등록 여부와 관계없이 같은 결과. 메일은 응답 시간 차이가 나지 않게 백그라운드로 보낸다."""
    with get_db() as cur:
        cur.execute(
            """
            SELECT id, name, email FROM ankle_breaker.staff
             WHERE lower(email) = %s AND is_active AND login_allowed
            """,
            (email,),
        )
        staff = cur.fetchone()
        if not staff:
            return
        cur.execute(
            """
            SELECT 1 FROM ankle_breaker.password_tokens
             WHERE staff_id = %s AND purpose = 'reset' AND used_at IS NULL AND created_at > now() - %s
            """,
            (staff["id"], RESET_COOLDOWN),
        )
        if cur.fetchone():
            return  # 연속 요청은 무시(메일 폭주 방지)
        token = create_token(cur, staff["id"], "reset")
    threading.Thread(target=_mail_reset, args=(dict(staff), token, academy_name), daemon=True).start()


def _find_valid(cur, token, lock=False):
    if not isinstance(token, str) or not 20 <= len(token) <= 128:
        return None
    cur.execute(
        f"""
        SELECT t.id AS token_id, t.purpose, s.id AS staff_id, s.email, s.password_hash
          FROM ankle_breaker.password_tokens t
          JOIN ankle_breaker.staff s ON s.id = t.staff_id
         WHERE t.token_hash = %s AND t.used_at IS NULL AND t.expires_at > now()
           AND s.is_active AND s.login_allowed
         {"FOR UPDATE OF t, s" if lock else ""}
        """,
        (_hash(token),),
    )
    return cur.fetchone()


def verify(token):
    with get_db() as cur:
        row = _find_valid(cur, token)
    if not row:
        return {"valid": False, "purpose": None, "email": None}
    return {"valid": True, "purpose": row["purpose"], "email": mailer.mask_email(row["email"])}


def reset_password(token, password):
    with get_db() as cur:
        row = _find_valid(cur, token, lock=True)
        if not row:
            raise ApiError(400, "INVALID_TOKEN", "링크가 만료되었거나 이미 사용되었습니다. 링크를 다시 요청하세요.")
        message = password_policy_error(password)
        if message:
            raise ApiError(400, "VALIDATION_ERROR", message, {"password": message})
        if row["password_hash"] and check_password(password, row["password_hash"]):
            message = "현재 비밀번호와 다른 비밀번호를 입력하세요."
            raise ApiError(400, "VALIDATION_ERROR", message, {"password": message})
        cur.execute(
            """
            UPDATE ankle_breaker.staff SET password_hash = %s, password_changed_at = now() WHERE id = %s
            """,
            (hash_password(password), row["staff_id"]),
        )
        revoke_tokens(cur, row["staff_id"])
    logger.info("password %s completed for staff id=%s", row["purpose"], row["staff_id"])
    return {"purpose": row["purpose"]}
