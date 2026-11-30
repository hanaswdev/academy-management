"""결제로 재등록 (19_MEMBERS.md "결제로 재등록").

- 직원이 수강 등록에서 "재등록 안내"를 보내면 브랜드 메시지(ENROLLMENT_RENEWAL)에 [재등록] 버튼이 달린다.
  링크: https://{학원}.sports-academy.net/app/renew/{재등록코드}
- 다음 수강 = 같은 수업・같은 배치(요일・시간)에서 지금 수강의 마지막 회차 다음 날짜부터 같은 회차 수.
  휴강일은 건너뛰고, 정원이 찬 날짜가 하나라도 있으면 자동 연장하지 않고 학원 문의로 안내한다.
- 금액은 다음 수강 첫 날짜의 가격표로 다시 계산한다. 회차(선등록) 할인・가족 할인은 다시 적용하고 추가 할인은 잇지 않는다.
- 개인 레슨은 코치・코트 일정을 새로 잡아야 해서 자동 연장하지 않는다(링크 화면은 학원 문의 안내).
- 코드는 16바이트 랜덤(urlsafe), DB에는 SHA-256만 둔다. 지금 수강의 마지막 수업일까지 쓰고, 한 번만 쓴다.
  새로 보내면 이전 코드는 무효가 된다.
- 링크 화면에서 [결제]를 누르면 정원・금액을 다시 확인해 입금대기(온라인) 수강 등록을 만든다.
  결제 화면(토스페이먼츠)은 토스 연동 때 붙이고, 그 전에는 직원이 "결제 확인"으로 마무리한다.
"""
import hashlib
import secrets
from datetime import datetime, time, timedelta

from flask import g

from handler.db_handler import get_db
from handler.response_handler import ApiError, iso
from services import enrollment_service as enr
from services import member_service, message_service
from services.academy_service import get_academy
from utils.clock import KST, now as kst_now

TRIGGER = "ENROLLMENT_RENEWAL"
SOURCE = "enrollment_renewal"

REASONS = {
    "private": "개인 레슨은 코치・코트 일정을 새로 잡아야 해서 학원에서 직접 재등록을 도와드립니다.",
    "full": "다음 수업 날짜 중 정원이 찬 날이 있어 자동으로 이어서 등록할 수 없습니다.",
    "short": "다음 수업 일정이 아직 충분히 잡혀 있지 않아 자동으로 이어서 등록할 수 없습니다.",
    "price": "다음 수강의 가격이 정해지지 않아 자동으로 이어서 등록할 수 없습니다.",
    "taken": "다음 수업 날짜에 이미 등록한 수업이 있습니다.",
}


def _hash(code):
    return hashlib.sha256(code.encode()).hexdigest()


def _mask(name):
    name = name or ""
    if len(name) <= 1:
        return name
    if len(name) == 2:
        return name[0] + "*"
    return name[0] + "*" * (len(name) - 2) + name[-1]


def _active_rows(cur, eid):
    cur.execute(enr._ES_SELECT + " WHERE es.enrollment_id = %s AND es.status = 'active' AND es.session_id IS NOT NULL", (eid,))
    return sorted(cur.fetchall(), key=lambda r: (r["session_date"], r["start_time"]))


def _last_day(cur, e):
    rows = _active_rows(cur, e["id"])
    return rows[-1]["session_date"] if rows else e["end_date"]


def plan(cur, e):
    """다음 수강 계획: {"ok": True, "data": {..등록 값}} 또는 {"ok": False, "reason": 코드}"""
    if e["class_kind"] != "group":
        return {"ok": False, "reason": "private"}
    rows = _active_rows(cur, e["id"])
    slots = sorted({r["slot_id"] for r in rows if r["kind"] == "regular" and r["slot_id"]})
    if not rows or not slots:
        return {"ok": False, "reason": "short"}
    last = rows[-1]
    now = kst_now()
    cur.execute(
        """SELECT id, session_date, start_time FROM ankle_breaker.class_sessions
            WHERE slot_id = ANY(%s) AND group_class_id = %s AND status = 'scheduled'
              AND (session_date, start_time) > (%s, %s)
            ORDER BY session_date, start_time LIMIT %s""",
        (slots, e["group_class_id"], last["session_date"], last["start_time"], e["session_count"]),
    )
    nxt = [s for s in cur.fetchall() if enr._start_dt(s["session_date"], s["start_time"]) > now]
    if len(nxt) < e["session_count"]:
        return {"ok": False, "reason": "short"}
    ids = [s["id"] for s in nxt]
    counts = enr.enrolled_counts(cur, ids)
    if e["capacity"] is not None and any(counts.get(i, 0) >= e["capacity"] for i in ids):
        return {"ok": False, "reason": "full"}
    if any(enr._member_on(cur, e["member_id"], i) for i in ids):
        return {"ok": False, "reason": "taken"}
    family = None
    if e["family_policy_id"]:
        cur.execute(
            "SELECT 1 FROM ankle_breaker.discount_policies WHERE id = %s AND discount_type = 'family' AND is_active",
            (e["family_policy_id"],),
        )
        family = e["family_policy_id"] if cur.fetchone() else None
    return {"ok": True, "data": {
        "class_kind": "group", "group_class_id": e["group_class_id"], "session_ids": ids, "payment_method": "online",
        "family_policy_id": family, "prepay": bool(e["prepay_applied"]), "memo": "결제로 재등록",
    }}


def _quote(branch_id, e, data):
    """금액 계산(저장 안 함). 가격이 없으면 None"""
    try:
        return enr._quote_out(enr._build(branch_id, {"id": e["member_id"], "name": e["member_name"], "birth_date": None}, data))
    except ApiError:
        return None


def _expires(day):
    return datetime.combine(day + timedelta(days=1), time(0, 0), KST)


# ── 직원: 재등록 안내 보내기 ─────────────────────────────────────────────

def send(branch_id, eid):
    with get_db() as cur:
        e = enr._payer(cur, branch_id, eid, lock=False)
        if e["is_trial"] or e["status"] not in ("waiting_payment", "paid"):
            raise ApiError(409, "CONFLICT", "입금대기・결제완료인 수강 등록에만 재등록 안내를 보낼 수 있습니다.")
        last = _last_day(cur, e)
        if not last or _expires(last) <= kst_now():
            raise ApiError(409, "CONFLICT", "수업이 모두 끝난 수강 등록입니다. 재등록은 새로 등록하세요.")
        m = member_service.get_member_row(cur, branch_id, e["member_id"])
        if not member_service.contact(m):
            raise ApiError(400, "VALIDATION_ERROR", "연락처가 없어 보낼 수 없습니다.")
    if message_service._ad_quiet_now():
        raise ApiError(409, "CONFLICT", "재등록 안내는 광고성 메시지라 21:00 ~ 08:00에는 보낼 수 없습니다.")
    with get_db() as cur:
        rows = enr._rows_by_enrollment(cur, [e["id"]]).get(e["id"], [])
        remaining = enr._calc(e, rows, kst_now())["remaining"]
        cur.execute(
            "UPDATE ankle_breaker.enrollment_renewal_requests SET used_at = now() WHERE enrollment_id = %s AND used_at IS NULL",
            (e["id"],),
        )
        code = secrets.token_urlsafe(16)
        cur.execute(
            """INSERT INTO ankle_breaker.enrollment_renewal_requests (enrollment_id, token_hash, expires_at, created_by)
               VALUES (%s, %s, %s, %s)""",
            (e["id"], _hash(code), _expires(last), (getattr(g, "current_user", None) or {}).get("id")),
        )
    variables = {"수업명": enr.label(e), "남은회차": f"{remaining}회", "재등록코드": code}
    return member_service.notify(branch_id, m, TRIGGER, variables, automatic=False, source=(SOURCE, e["id"]))


def last_requests(cur, enrollment_ids):
    """수강 등록별 마지막 재등록 안내 {enrollment_id: {...}}"""
    if not enrollment_ids:
        return {}
    cur.execute(
        """SELECT DISTINCT ON (enrollment_id) enrollment_id, created_at, expires_at, used_at, new_enrollment_id
             FROM ankle_breaker.enrollment_renewal_requests WHERE enrollment_id = ANY(%s)
            ORDER BY enrollment_id, created_at DESC""",
        (list(enrollment_ids),),
    )
    return {r["enrollment_id"]: {"sent_at": iso(r["created_at"]), "expires_at": iso(r["expires_at"]),
                                 "new_enrollment_id": r["new_enrollment_id"]} for r in cur.fetchall()}


# ── 링크 화면(로그인 없음) ──────────────────────────────────────────────

def _find(cur, code, lock=False):
    if not code or len(code) > 64:
        return None
    cur.execute(
        "SELECT * FROM ankle_breaker.enrollment_renewal_requests WHERE token_hash = %s" + (" FOR UPDATE" if lock else ""),
        (_hash(code),),
    )
    return cur.fetchone()


def _enrollment(cur, eid):
    cur.execute(enr._ENR_SELECT + " WHERE e.id = %s", (eid,))
    return cur.fetchone()


def _branch_name(cur, branch_id):
    cur.execute(
        """SELECT b.name, (b.id = s.head_branch_id) AS head FROM admin.branches b
             LEFT JOIN ankle_breaker.academy_settings s ON true WHERE b.id = %s""",
        (branch_id,),
    )
    r = cur.fetchone()
    return "본점" if r and r["head"] else (r["name"] if r else "")


def _days_text(cur, ids):
    cur.execute(
        "SELECT session_date, start_time FROM ankle_breaker.class_sessions WHERE id = ANY(%s) ORDER BY session_date, start_time",
        (ids,),
    )
    rows = cur.fetchall()
    times = sorted({(r["session_date"].weekday(), r["start_time"]) for r in rows})
    return ", ".join(f"{enr.WEEKDAYS[w]} {enr._hm(t)}" for w, t in times)


def verify(code):
    with get_db() as cur:
        rq = _find(cur, code)
        if not rq or (rq["used_at"] and not rq["new_enrollment_id"]):
            return {"valid": False}
        e = _enrollment(cur, rq["enrollment_id"])
        if not e:
            return {"valid": False}
        base = {
            "valid": True, "academy_name": (get_academy() or {}).get("name", ""), "branch_name": _branch_name(cur, e["branch_id"]),
            "member_name": _mask(e["member_name"]), "class_name": enr.label(e),
        }
        if rq["new_enrollment_id"]:
            n = _enrollment(cur, rq["new_enrollment_id"])
            if not n or n["status"] in ("cancelled", "refunded"):
                return {"valid": False}
            return {**base, "status": "requested", "start_date": enr._d(n["start_date"]), "end_date": enr._d(n["end_date"]),
                    "session_count": n["session_count"], "pay_amount": enr.pay_amount(cur, n["id"]), "paid": n["status"] != "waiting_payment"}
        cur.execute("SELECT now() > %s AS expired", (rq["expires_at"],))
        if cur.fetchone()["expired"]:
            return {"valid": False}
        p = plan(cur, e)
    if not p["ok"]:
        return {**base, "status": "unavailable", "reason": REASONS[p["reason"]]}
    q = _quote(e["branch_id"], e, p["data"])
    if not q:
        return {**base, "status": "unavailable", "reason": REASONS["price"]}
    with get_db() as cur:
        times = _days_text(cur, p["data"]["session_ids"])
    return {
        **base, "status": "ready", "times": times, "start_date": q["start_date"], "end_date": q["end_date"],
        "session_count": q["sessions"], "list_amount": q["list_amount"], "session_discount_amount": q["session_discount_amount"],
        "family_discount_amount": q["family_discount_amount"], "pay_amount": q["pay_amount"],
        "until": (rq["expires_at"].astimezone(KST) - timedelta(days=1)).date().isoformat(),
    }


def request(code, data, ip=None, ua=None):
    """[결제]: 정원・금액을 다시 확인하고 입금대기(온라인) 수강 등록을 만든다."""
    data = data if isinstance(data, dict) else {}
    with get_db() as cur:
        rq = _find(cur, code)
        if not rq or rq["used_at"]:
            raise ApiError(400, "INVALID_TOKEN", "링크가 만료되었거나 이미 재등록을 신청했습니다.")
        cur.execute("SELECT now() > %s AS expired", (rq["expires_at"],))
        if cur.fetchone()["expired"]:
            raise ApiError(400, "INVALID_TOKEN", "링크가 만료되었거나 이미 재등록을 신청했습니다.")
        e = _enrollment(cur, rq["enrollment_id"])
        p = plan(cur, e)
    if not p["ok"]:
        raise ApiError(409, "CONFLICT", REASONS[p["reason"]])
    expected = data.get("pay_amount")

    def before_save(cur, v):
        cur.execute(
            "SELECT used_at, now() > expires_at AS expired FROM ankle_breaker.enrollment_renewal_requests WHERE id = %s FOR UPDATE",
            (rq["id"],),
        )
        r = cur.fetchone()
        if r["used_at"] or r["expired"]:
            raise ApiError(400, "INVALID_TOKEN", "링크가 만료되었거나 이미 재등록을 신청했습니다.")
        if expected != v["calc"]["total_amount"] * v["students"]:
            raise ApiError(409, "PRICE_CHANGED", "금액이 바뀌었습니다. 화면을 새로 고쳐 다시 확인해 주세요.")
        cur.execute(
            """UPDATE ankle_breaker.enrollment_renewal_requests SET used_at = now(), requested_ip = %s, requested_ua = %s
                WHERE id = %s""",
            (ip, (ua or "")[:512] or None, rq["id"]),
        )

    try:
        out = enr.create_enrollment(e["branch_id"], e["member_id"], p["data"], send_payment=False, before_save=before_save)
    except ApiError as err:
        if err.code == "CONFLICT":
            raise ApiError(409, "CONFLICT", REASONS["full"]) from err
        raise
    with get_db() as cur:
        cur.execute("UPDATE ankle_breaker.enrollment_renewal_requests SET new_enrollment_id = %s WHERE id = %s",
                    (out["enrollment_id"], rq["id"]))
        n = _enrollment(cur, out["enrollment_id"])
        amount = enr.pay_amount(cur, n["id"])
    return {"requested": True, "start_date": enr._d(n["start_date"]), "end_date": enr._d(n["end_date"]),
            "session_count": n["session_count"], "pay_amount": amount, "order_id": None}
