"""비대면 동의 (19_MEMBERS.md "비대면 동의").

- 동의 방법이 "메시지"인 멤버에게 동의 링크를 알림톡(MEMBER_WELCOME, 변수 동의코드)으로 보낸다.
  링크: https://{학원}.sports-academy.net/app/agree/{동의코드}
- 동의코드는 16바이트 랜덤(urlsafe)이고 DB에는 SHA-256만 둔다. 14일 동안 한 번만 쓴다.
  새로 보내면 이전 코드는 무효가 된다.
- 링크 화면(로그인 없음)에서 개인정보 수집・이용(필수), 만 14세 미만은 법정대리인 동의(필수),
  마케팅 수신(선택)에 동의하면 멤버의 동의 일시를 기록하고, 동의한 IP・브라우저를 남긴다.
"""
import hashlib
import secrets
from datetime import timedelta

from flask import g

from handler.db_handler import get_db
from handler.response_handler import ApiError, iso
from services import member_service
from services.academy_service import get_academy

TTL = timedelta(days=14)
TRIGGER = "MEMBER_WELCOME"
# 알림톡 검수용 예시 코드: 언제나 열리고, 예시 멤버(홍*동, 만 14세 미만)를 보여 주며 동의해도 저장하지 않는다.
SAMPLE_CODE = "sample"


def _hash(code):
    return hashlib.sha256(code.encode()).hexdigest()


def _mask(name):
    name = name or ""
    if len(name) <= 1:
        return name
    if len(name) == 2:
        return name[0] + "*"
    return name[0] + "*" * (len(name) - 2) + name[-1]


def pending(member_row):
    """동의 대기: 메시지 동의인데 아직 개인정보 동의 일시가 없다."""
    return member_row["privacy_agree_method"] == "message" and not member_row["privacy_agreed_at"]


def last_request(cur, member_id):
    cur.execute(
        """SELECT created_at, expires_at, used_at, agreed FROM ankle_breaker.member_consent_requests
            WHERE member_id = %s ORDER BY created_at DESC LIMIT 1""",
        (member_id,),
    )
    r = cur.fetchone()
    if not r:
        return None
    return {"sent_at": iso(r["created_at"]), "expires_at": iso(r["expires_at"]), "agreed": r["agreed"]}


def _create(cur, member_id):
    cur.execute(
        "UPDATE ankle_breaker.member_consent_requests SET used_at = now() WHERE member_id = %s AND used_at IS NULL",
        (member_id,),
    )
    code = secrets.token_urlsafe(16)
    cur.execute(
        """INSERT INTO ankle_breaker.member_consent_requests (member_id, token_hash, expires_at, created_by)
           VALUES (%s, %s, now() + %s, %s)""",
        (member_id, _hash(code), TTL, (getattr(g, "current_user", None) or {}).get("id")),
    )
    return code


def send_request(branch_id, mid, soft=False):
    """동의 요청 알림톡을 보낸다. soft면 발송 설정 오류를 돌려주고 멤버 저장은 그대로 둔다."""
    with get_db() as cur:
        r = member_service.get_member_row(cur, branch_id, mid)
        if r["privacy_agree_method"] != "message":
            raise ApiError(409, "CONFLICT", "동의 방법이 메시지인 멤버만 동의 요청을 보낼 수 있습니다.")
        if r["privacy_agreed_at"]:
            raise ApiError(409, "CONFLICT", "이미 개인정보 동의를 받은 멤버입니다.")
        if not member_service.contact(r):
            raise ApiError(400, "VALIDATION_ERROR", "연락처가 없어 보낼 수 없습니다.")
        code = _create(cur, mid)
    return member_service.notify(branch_id, r, TRIGGER, {"동의코드": code}, automatic=False, soft=soft, source=("member_consent", mid))


def _find(cur, code, lock=False):
    if not code or len(code) > 64:
        return None
    cur.execute(
        """SELECT c.id, c.member_id, c.expires_at, c.used_at, m.branch_id, m.name, m.birth_date, m.privacy_agreed_at,
                  m.marketing_agreed_at, b.name AS branch_name, s.head_branch_id
             FROM ankle_breaker.member_consent_requests c
             JOIN ankle_breaker.members m ON m.id = c.member_id
             JOIN admin.branches b ON b.id = m.branch_id
             LEFT JOIN ankle_breaker.academy_settings s ON true
            WHERE c.token_hash = %s""" + (" FOR UPDATE OF c, m" if lock else ""),
        (_hash(code),),
    )
    r = cur.fetchone()
    if not r or r["used_at"]:
        return None
    cur.execute("SELECT now() > %s AS expired", (r["expires_at"],))
    return None if cur.fetchone()["expired"] else r


def _needs_guardian(r):
    a = member_service.age(r["birth_date"])
    return a is None or a < member_service.GUARDIAN_CONSENT_AGE


def _sample():
    academy = get_academy() or {}
    return {
        "valid": True, "demo": True, "academy_name": academy.get("name", ""), "branch_name": "본점",
        "member_name": "홍*동", "needs_guardian": True, "expires_at": None,
    }


def verify(code):
    if code == SAMPLE_CODE:
        return _sample()
    with get_db() as cur:
        r = _find(cur, code)
    if not r:
        return {"valid": False}
    academy = get_academy() or {}
    head = r["branch_id"] == r["head_branch_id"]
    return {
        "valid": True,
        "academy_name": academy.get("name", ""),
        "branch_name": "본점" if head else r["branch_name"],
        "member_name": _mask(r["name"]),
        "needs_guardian": _needs_guardian(r),
        "expires_at": iso(r["expires_at"]),
    }


def agree(code, data, ip=None, ua=None):
    data = data if isinstance(data, dict) else {}
    if code == SAMPLE_CODE:
        errors = {}
        if data.get("privacy") is not True:
            errors["privacy"] = "개인정보 수집・이용에 동의해야 등록할 수 있습니다."
        if data.get("guardian") is not True:
            errors["guardian"] = "만 14세 미만은 법정대리인(보호자) 동의가 필요합니다."
        if errors:
            raise ApiError(400, "VALIDATION_ERROR", "입력값을 확인하세요.", errors)
        return {"agreed": True, "marketing": data.get("marketing") is True, "demo": True}
    with get_db() as cur:
        r = _find(cur, code, lock=True)
        if not r:
            raise ApiError(400, "INVALID_TOKEN", "링크가 만료되었거나 이미 사용되었습니다.")
        errors = {}
        if data.get("privacy") is not True:
            errors["privacy"] = "개인정보 수집・이용에 동의해야 등록할 수 있습니다."
        guardian = _needs_guardian(r)
        if guardian and data.get("guardian") is not True:
            errors["guardian"] = "만 14세 미만은 법정대리인(보호자) 동의가 필요합니다."
        if errors:
            raise ApiError(400, "VALIDATION_ERROR", "입력값을 확인하세요.", errors)
        marketing = data.get("marketing") is True
        cur.execute(
            """UPDATE ankle_breaker.members
                  SET privacy_agreed_at = now(),
                      guardian_consent_at = CASE WHEN %s THEN now() ELSE guardian_consent_at END,
                      marketing_agreed_at = CASE WHEN %s THEN COALESCE(marketing_agreed_at, now()) ELSE NULL END
                WHERE id = %s""",
            (guardian, marketing, r["member_id"]),
        )
        cur.execute(
            """UPDATE ankle_breaker.member_consent_requests
                  SET used_at = now(), agreed = true, agreed_ip = %s, agreed_ua = %s WHERE id = %s""",
            (ip, (ua or "")[:512] or None, r["id"]),
        )
    return {"agreed": True, "marketing": marketing}
