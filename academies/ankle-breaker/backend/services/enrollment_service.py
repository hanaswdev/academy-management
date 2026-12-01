"""수강 등록 (19_MEMBERS.md). 지점별.

- 그룹: 그룹 수업의 날짜별 수업(class_sessions)을 골라 등록한다. 정원이 찬 날짜는 못 고른다.
- 개인: 코치・인원・날짜/시간(50분)・코트를 고르면 날짜별 수업(class_kind=private)을 만든다.
  2명 이상은 멤버마다 수강 등록 한 행, 대표 결제 행(payer_enrollment_id IS NULL)이 결제・환불을 맡는다.
- 결제는 수동 확인(2026-11-27 결정, 토스 연동은 나중): 확인하면 결제완료 + 수입(수강료) 등록.
- 회차(enrollment_sessions): 보강・이월・휴강 연장은 원래 행 status를 바꾸고 같은 seq로 새 행(kind)을 만든다.
- 출석은 시간표 수업 창에서 체크한다(2026-11-27 결정). 진행한 회차 = 수업이 끝났거나 출석을 체크한 회차 + 소멸 회차.
"""
import calendar
import math
from datetime import date, datetime, time, timedelta

from flask import g

from handler.db_handler import get_db
from handler.response_handler import ApiError, iso
from services import file_service, finance_service, group_class_service, member_service, message_service, pricing_service
from services.menu_service import is_owner
from utils.clock import KST, now as kst_now, today as kst_today
from utils.forms import Form

STATUSES = {"waiting_payment": "입금대기", "paid": "결제완료", "completed": "수강완료", "refunded": "환불", "cancelled": "취소"}
PAYMENT_METHODS = {"online": "온라인", "transfer": "계좌이체", "card": "카드", "cash": "현금"}
PAID_METHODS = {"toss": "토스(온라인)", "transfer": "계좌이체", "card": "카드", "cash": "현금"}
STUDENTS = (1, 2, 3, 5, 10)
PRIVATE_MINUTES = 50
PENALTY_RATE = 10
MAKEUP_NOTICE = timedelta(hours=24)
MAKEUP_DAYS = 7
WEEKDAYS = "월화수목금토일"
ATTENDANCE = {"present": "출석", "late": "지각", "absent": "결석"}
ATTENDED = ("present", "late")   # 지각은 출석으로 센다(24)
SOURCE = "enrollment"


def _d(v):
    return v.isoformat() if v else None


def _hm(t):
    return t.strftime("%H:%M") if t else None


def _when(day, start):
    return f"{day.month}.{day.day}({WEEKDAYS[day.weekday()]}) {_hm(start)}"


def _start_dt(day, start):
    return datetime.combine(day, start, KST)


def _actor():
    return (getattr(g, "current_user", None) or {}).get("id")


def is_manager(branch_id):
    """원장・개발자・지점의 매니저(예외 처리 권한)"""
    user = getattr(g, "current_user", None)
    if not user:
        return False
    if is_owner(user):
        return True
    with get_db() as cur:
        cur.execute("SELECT role FROM ankle_breaker.staff_branches WHERE staff_id = %s AND branch_id = %s", (user["id"], branch_id))
        r = cur.fetchone()
    return bool(r and r["role"] in ("branch_manager", "manager"))


def _add_month(d):
    return _add_months(d, 1)


def _add_months(d, n):
    """n달 뒤 같은 날(그 달에 없으면 말일)"""
    y, m = divmod(d.month - 1 + n, 12)
    y, m = d.year + y, m + 1
    return date(y, m, min(d.day, calendar.monthrange(y, m)[1]))


def month_counts(days):
    """첫 수업일부터 한 달씩(첫날 11/28이면 11/28~12/27, 12/28~1/27 …) 나눠 기간마다 세션 수를 센다(14 세션 할인)."""
    days = sorted(days)
    if not days:
        return []
    start, k, counts = days[0], 0, [0]
    for d in days:
        while d >= _add_months(start, k + 1):
            k += 1
            counts.append(0)
        counts[k] += 1
    return counts


# ── 회차 요약 ────────────────────────────────────────────────────────────

_ENR_SELECT = """
SELECT e.*, gc.name AS class_name, gc.level, gc.class_type, gc.age_min, gc.age_max, gc.capacity,
       st.name AS coach_name, m.name AS member_name
  FROM ankle_breaker.enrollments e
  JOIN ankle_breaker.members m ON m.id = e.member_id
  LEFT JOIN ankle_breaker.group_classes gc ON gc.id = e.group_class_id
  LEFT JOIN ankle_breaker.staff st ON st.id = e.coach_id
"""

_ES_SELECT = """
SELECT es.*, s.session_date, s.start_time, s.end_time, s.status AS session_status, s.group_class_id, s.slot_id,
       s.coach_id AS session_coach_id, s.court_id, c.name AS court_name, gc.name AS class_name, gc.level
  FROM ankle_breaker.enrollment_sessions es
  LEFT JOIN ankle_breaker.class_sessions s ON s.id = es.session_id
  LEFT JOIN ankle_breaker.courts c ON c.id = s.court_id
  LEFT JOIN ankle_breaker.group_classes gc ON gc.id = s.group_class_id
"""


def label(e):
    if e["class_kind"] == "private":
        return f"개인-{e['coach_name']} {e['students_per_coach']}:1"
    return group_class_service.short_name(e["class_name"], e["level"])


def _done(r, now):
    """진행한 회차인지(수업이 끝났거나 출석을 체크함)"""
    if r["status"] != "active" or r["session_date"] is None:
        return False
    return r["attendance"] is not None or datetime.combine(r["session_date"], r["end_time"], KST) <= now


def _started(r, now):
    return r["status"] == "active" and r["session_date"] is not None and _start_dt(r["session_date"], r["start_time"]) <= now


def _calc(e, rows, now):
    ended = e["status"] in ("refunded", "cancelled")
    used = {r["seq"] for r in rows if _done(r, now) or r["status"] == "expired"}
    open_ = {r["seq"] for r in rows if (r["status"] == "active" and not _done(r, now)) or r["status"] in ("carryover_pending", "extend_pending")}
    # 출석률(24) = (출석 + 지각) ÷ (진행한 회차 − 보강・이월로 옮긴 회차), 소수점 버림. 옮긴 회차는 status가 active가 아니라 빠진다.
    held = [r for r in rows if _done(r, now)]
    attended = sum(1 for r in held if r["attendance"] in ATTENDED)
    active = sorted([r for r in rows if r["status"] == "active" and r["session_date"]], key=lambda r: (r["session_date"], r["start_time"]))
    upcoming = [r for r in active if not _done(r, now)]
    ref = upcoming[0] if upcoming else (active[-1] if active else None)
    remaining = 0 if ended else len(open_ - used)
    status = e["status"]
    if status == "paid" and remaining == 0 and not e["is_trial"]:
        status = "completed"
    return {
        "done": len(used), "remaining": remaining,
        "attendance_rate": attended * 100 // len(held) if held else None,
        "time_text": f"{WEEKDAYS[ref['session_date'].weekday()]} {_hm(ref['start_time'])}" if ref else None,
        "end_date": _d(active[-1]["session_date"]) if active else _d(e["end_date"]),
        "display_status": status,
    }


def _rows_by_enrollment(cur, ids):
    if not ids:
        return {}
    cur.execute(_ES_SELECT + " WHERE es.enrollment_id = ANY(%s) ORDER BY es.seq, es.id", (list(ids),))
    out = {}
    for r in cur.fetchall():
        out.setdefault(r["enrollment_id"], []).append(r)
    return out


def summaries(cur, member_ids):
    """멤버 목록용 수강 요약 {member_id: [..]} (최근 등록 먼저)"""
    if not member_ids:
        return {}
    cur.execute(_ENR_SELECT + " WHERE e.member_id = ANY(%s) ORDER BY e.start_date DESC, e.id DESC", (list(member_ids),))
    ens = cur.fetchall()
    rows = _rows_by_enrollment(cur, [e["id"] for e in ens])
    now = kst_now()
    out = {}
    for e in ens:
        c = _calc(e, rows.get(e["id"], []), now)
        out.setdefault(e["member_id"], []).append({
            "id": e["id"], "class_kind": e["class_kind"], "is_trial": e["is_trial"], "status": e["status"],
            "label": label(e) + (" (체험)" if e["is_trial"] else ""), "total": e["session_count"], **c,
        })
    return out


def _row_state(r, by_id, children):
    k, st = r["kind"], r["status"]
    note = None
    child = children.get(r["id"])
    if child and child["session_date"]:
        arrow = {"makeup": "보강", "carryover": "이월", "extended": "연장"}[child["kind"]]
        note = f"→ {_when(child['session_date'], child['start_time'])} {arrow}"
    if st == "active":
        if k == "makeup":
            text = "(결석)보강"
        elif k == "carryover":
            text = "이월"
        elif k == "extended":
            text = "연장"
        else:
            text = None
        src = by_id.get(r["moved_from_id"])
        if src and src["session_date"]:
            note = f"← {_when(src['session_date'], src['start_time'])} " + ("휴강분" if k == "extended" else "결석분")
        return text, note
    text = {
        "makeup_out": "결석(보강)", "carryover_out": "결석(이월)", "carryover_pending": "이월 대기",
        "cancelled_out": "휴강(연장)", "extend_pending": "휴강(연장 대기)", "expired": "소멸", "cancelled": "취소",
    }[st]
    if st == "carryover_pending" and r["carryover_deadline"]:
        note = f"{r['carryover_deadline'].isoformat()}까지 날짜 지정"
    return text, note


def _session_rows(e, rows, now):
    by_id = {r["id"]: r for r in rows}
    children = {r["moved_from_id"]: r for r in rows if r["moved_from_id"]}
    out = []
    for r in sorted(rows, key=lambda r: (r["session_date"] or date.max, r["start_time"] or time.max, r["id"])):
        text, note = _row_state(r, by_id, children)
        done = _done(r, now)
        if r["status"] == "active" and text is None:
            text = ATTENDANCE.get(r["attendance"], "수업완료") if done else "예정"
        elif r["status"] == "active" and done and r["attendance"]:
            text = f"{text}・{ATTENDANCE[r['attendance']]}"
        start = _start_dt(r["session_date"], r["start_time"]) if r["session_date"] else None
        movable = (r["status"] == "active" and not e["is_trial"] and not done
                   and r["attendance"] is None and e["status"] in ("waiting_payment", "paid"))
        out.append({
            "id": r["id"], "seq": r["seq"], "kind": r["kind"], "status": r["status"], "state": text, "note": note,
            "date": _d(r["session_date"]), "weekday": WEEKDAYS[r["session_date"].weekday()] if r["session_date"] else None,
            "start_time": _hm(r["start_time"]), "end_time": _hm(r["end_time"]), "court_name": r["court_name"],
            "session_id": r["session_id"], "class_name": group_class_service.short_name(r["class_name"], r["level"]) if r["class_name"] else label(e),
            "attendance": r["attendance"], "done": done, "carryover_deadline": _d(r["carryover_deadline"]),
            "can_makeup": movable and start is not None and start > now,
            "can_carryover": movable or (r["status"] == "active" and not e["is_trial"]
                                         and r["attendance"] not in ATTENDED and r["session_date"] and r["session_date"] >= kst_today() - timedelta(days=1)
                                         and e["status"] in ("waiting_payment", "paid")),
            "can_schedule_carryover": r["status"] == "carryover_pending" and e["status"] in ("waiting_payment", "paid"),
        })
    return out


def pay_amount(cur, payer_id):
    cur.execute(
        "SELECT COALESCE(sum(total_amount), 0) AS n FROM ankle_breaker.enrollments WHERE id = %s OR payer_enrollment_id = %s",
        (payer_id, payer_id),
    )
    return int(cur.fetchone()["n"])


def _enrollment_out(cur, e, rows, now):
    payer_id = e["payer_enrollment_id"] or e["id"]
    cur.execute(
        """SELECT e.id, e.member_id, m.name FROM ankle_breaker.enrollments e JOIN ankle_breaker.members m ON m.id = e.member_id
            WHERE (e.id = %s OR e.payer_enrollment_id = %s) ORDER BY (e.payer_enrollment_id IS NULL) DESC, e.id""",
        (payer_id, payer_id),
    )
    group = cur.fetchall()
    cur.execute("SELECT * FROM ankle_breaker.refunds WHERE enrollment_id = %s", (payer_id,))
    refund = cur.fetchone()
    if e["payer_enrollment_id"]:
        cur.execute("SELECT status, paid_on, paid_method, payment_method FROM ankle_breaker.enrollments WHERE id = %s", (payer_id,))
        p = cur.fetchone()
    else:
        p = e
    c = _calc({**e, "status": p["status"]}, rows, now)
    return {
        "id": e["id"], "member_id": e["member_id"], "payer_enrollment_id": e["payer_enrollment_id"], "is_payer": e["payer_enrollment_id"] is None,
        "class_kind": e["class_kind"], "class_type": e["class_type"] if e["class_kind"] == "group" else "private",
        "group_class_id": e["group_class_id"], "coach_id": e["coach_id"], "coach_name": e["coach_name"],
        "students_per_coach": e["students_per_coach"], "is_trial": e["is_trial"], "label": label(e) + (" (체험)" if e["is_trial"] else ""),
        "start_date": _d(e["start_date"]), "end_date": _d(e["end_date"]), "session_count": e["session_count"],
        "unit_price": e["unit_price"], "list_amount": e["list_amount"],
        "session_discount_rate": float(e["session_discount_rate"]), "session_discount_amount": e["session_discount_amount"],
        "prepay_applied": e["prepay_applied"], "family_discount_amount": e["family_discount_amount"],
        "manual_discount_amount": e["manual_discount_amount"], "manual_discount_reason": e["manual_discount_reason"],
        "total_amount": e["total_amount"], "pay_amount": pay_amount(cur, payer_id),
        "payment_method": p["payment_method"], "paid_on": _d(p["paid_on"]), "paid_method": p["paid_method"],
        "status": p["status"], "memo": e["memo"],
        "members": [{"enrollment_id": x["id"], "member_id": x["member_id"], "name": x["name"]} for x in group],
        "refund": {k: (_d(v) if isinstance(v, date) else v) for k, v in refund.items() if k not in ("created_at",)} if refund else None,
        "sessions": _session_rows(e, rows, now),
        **c,
    }


def member_enrollments(cur, branch_id, mid):
    cur.execute(_ENR_SELECT + " WHERE e.member_id = %s AND e.branch_id = %s ORDER BY e.start_date DESC, e.id DESC", (mid, branch_id))
    ens = cur.fetchall()
    rows = _rows_by_enrollment(cur, [e["id"] for e in ens])
    now = kst_now()
    from services import renewal_service

    renewals = renewal_service.last_requests(cur, [e["id"] for e in ens])
    out = []
    for e in ens:
        x = _enrollment_out(cur, e, rows.get(e["id"], []), now)
        # 재등록 안내: 대표 등록, 입금대기・결제완료, 마지막 수업일이 아직 안 지남(19 "결제로 재등록")
        x["can_renew"] = (x["is_payer"] and not e["is_trial"] and x["status"] in ("waiting_payment", "paid")
                          and bool(x["end_date"]) and x["end_date"] >= _d(kst_today()))
        x["renewal"] = renewals.get(e["id"])
        out.append(x)
    return out


def member_totals(cur, mid):
    cur.execute(
        """SELECT
             COALESCE(sum(e.total_amount) FILTER (WHERE e.status <> 'cancelled' AND NOT e.is_trial), 0) AS tuition,
             count(*) FILTER (WHERE e.status <> 'cancelled' AND NOT e.is_trial) AS enroll_count,
             COALESCE(sum(e.session_count) FILTER (WHERE e.status <> 'cancelled' AND NOT e.is_trial), 0) AS session_total
           FROM ankle_breaker.enrollments e WHERE e.member_id = %s""",
        (mid,),
    )
    t = cur.fetchone()
    cur.execute(
        """SELECT COALESCE(sum((SELECT sum(x.total_amount) FROM ankle_breaker.enrollments x WHERE x.id = e.id OR x.payer_enrollment_id = e.id)), 0) AS paid,
                  COALESCE(sum((SELECT r.refund_amount FROM ankle_breaker.refunds r WHERE r.enrollment_id = e.id)), 0) AS refunded
             FROM ankle_breaker.enrollments e
            WHERE e.member_id = %s AND e.payer_enrollment_id IS NULL AND e.paid_on IS NOT NULL""",
        (mid,),
    )
    p = cur.fetchone()
    cur.execute(
        """SELECT count(*) FILTER (WHERE es.kind = 'makeup') AS makeup, count(*) FILTER (WHERE es.kind = 'carryover') AS carryover
             FROM ankle_breaker.enrollment_sessions es JOIN ankle_breaker.enrollments e ON e.id = es.enrollment_id
            WHERE e.member_id = %s""",
        (mid,),
    )
    m = cur.fetchone()
    return {
        "paid_amount": int(p["paid"]) - int(p["refunded"]), "tuition_amount": int(t["tuition"]),
        "enroll_count": t["enroll_count"], "session_total": int(t["session_total"]),
        "makeup_count": m["makeup"], "carryover_count": m["carryover"],
    }


# ── 시간표(17) 훅 ────────────────────────────────────────────────────────

def enrolled_counts(cur, session_ids):
    if not session_ids:
        return {}
    cur.execute(
        """SELECT session_id, count(*) AS n FROM ankle_breaker.enrollment_sessions
            WHERE session_id = ANY(%s) AND status = 'active' GROUP BY session_id""",
        (list(session_ids),),
    )
    return {r["session_id"]: r["n"] for r in cur.fetchall()}


def students(cur, sid):
    cur.execute(
        """SELECT es.id, es.kind, es.attendance, es.status, es.seq, e.id AS enrollment_id, e.is_trial, e.session_count, e.created_at AS enrolled_at,
                  e.memo, COALESCE(p.status, e.status) AS enrollment_status,
                  m.id AS member_id, m.name, m.birth_date, m.phone, m.memo AS member_memo, gd.phone AS guardian_phone
             FROM ankle_breaker.enrollment_sessions es
             JOIN ankle_breaker.enrollments e ON e.id = es.enrollment_id
             LEFT JOIN ankle_breaker.enrollments p ON p.id = e.payer_enrollment_id
             JOIN ankle_breaker.members m ON m.id = e.member_id
             LEFT JOIN ankle_breaker.member_guardians gd ON gd.member_id = m.id AND gd.is_primary
            WHERE es.session_id = %s AND es.status IN ('active', 'cancelled_out', 'extend_pending')
            ORDER BY m.name, es.id""",
        (sid,),
    )
    kinds = {"regular": None, "makeup": "보강", "carryover": "이월", "extended": "연장"}
    return [{
        "enrollment_session_id": r["id"], "member_id": r["member_id"], "name": r["name"], "age": member_service.age(r["birth_date"]),
        "kind": r["kind"], "kind_label": "체험" if r["is_trial"] else kinds[r["kind"]], "attendance": r["attendance"],
        "status": r["status"], "waiting_payment": r["enrollment_status"] == "waiting_payment",
        "phone": r["phone"] or r["guardian_phone"], "seq": r["seq"], "session_count": r["session_count"],
        "enrolled_on": r["enrolled_at"].astimezone(KST).date().isoformat(), "note": r["member_memo"],
    } for r in cur.fetchall()]


def slot_has_students(cur, slot_id, after=None):
    cur.execute(
        """SELECT 1 FROM ankle_breaker.enrollment_sessions es JOIN ankle_breaker.class_sessions s ON s.id = es.session_id
            WHERE s.slot_id = %s AND es.status = 'active' AND (%s::date IS NULL OR s.session_date > %s) LIMIT 1""",
        (slot_id, after, after),
    )
    return cur.fetchone() is not None


def cancel_recipients(cur, sid):
    cur.execute(
        """SELECT DISTINCT m.id, m.name, m.phone, m.birth_date, gd.phone AS guardian_phone
             FROM ankle_breaker.enrollment_sessions es
             JOIN ankle_breaker.enrollments e ON e.id = es.enrollment_id
             JOIN ankle_breaker.members m ON m.id = e.member_id
             LEFT JOIN ankle_breaker.member_guardians gd ON gd.member_id = m.id AND gd.is_primary
            WHERE es.session_id = %s AND es.status IN ('active', 'cancelled_out', 'extend_pending')""",
        (sid,),
    )
    return [member_service.recipient(r) for r in cur.fetchall() if member_service.contact(r)]


def _full(cur, sid, capacity):
    return capacity is not None and enrolled_counts(cur, [sid]).get(sid, 0) >= capacity


def _member_on(cur, member_id, sid):
    cur.execute(
        """SELECT 1 FROM ankle_breaker.enrollment_sessions es JOIN ankle_breaker.enrollments e ON e.id = es.enrollment_id
            WHERE e.member_id = %s AND es.session_id = %s AND es.status = 'active' LIMIT 1""",
        (member_id, sid),
    )
    return cur.fetchone() is not None


def on_session_cancelled(cur, sid):
    """휴강: 그 수업의 회차를 같은 배치의 다음 수업으로 자동 연장한다(17). 연장할 날짜가 없으면 연장 대기."""
    cur.execute(
        """SELECT es.*, e.member_id, s.slot_id, s.session_date, gc.capacity
             FROM ankle_breaker.enrollment_sessions es
             JOIN ankle_breaker.enrollments e ON e.id = es.enrollment_id
             JOIN ankle_breaker.class_sessions s ON s.id = es.session_id
             LEFT JOIN ankle_breaker.group_classes gc ON gc.id = s.group_class_id
            WHERE es.session_id = %s AND es.status = 'active' FOR UPDATE OF es""",
        (sid,),
    )
    for r in cur.fetchall():
        target = None
        if r["slot_id"]:
            cur.execute(
                """SELECT max(s.session_date) AS last FROM ankle_breaker.enrollment_sessions es JOIN ankle_breaker.class_sessions s ON s.id = es.session_id
                    WHERE es.enrollment_id = %s AND es.status = 'active'""",
                (r["enrollment_id"],),
            )
            last = max(cur.fetchone()["last"] or r["session_date"], r["session_date"])
            cur.execute(
                """SELECT id FROM ankle_breaker.class_sessions WHERE slot_id = %s AND session_date > %s AND status = 'scheduled'
                    ORDER BY session_date LIMIT 5""",
                (r["slot_id"], last),
            )
            for c in cur.fetchall():
                if not _full(cur, c["id"], r["capacity"]) and not _member_on(cur, r["member_id"], c["id"]):
                    target = c["id"]
                    break
        if target:
            cur.execute("UPDATE ankle_breaker.enrollment_sessions SET status = 'cancelled_out' WHERE id = %s", (r["id"],))
            cur.execute(
                """INSERT INTO ankle_breaker.enrollment_sessions (enrollment_id, session_id, seq, kind, moved_from_id)
                   VALUES (%s, %s, %s, 'extended', %s)""",
                (r["enrollment_id"], target, r["seq"], r["id"]),
            )
            cur.execute("UPDATE ankle_breaker.enrollments SET end_date = GREATEST(end_date, (SELECT session_date FROM ankle_breaker.class_sessions WHERE id = %s)) WHERE id = %s",
                        (target, r["enrollment_id"]))
        else:
            cur.execute("UPDATE ankle_breaker.enrollment_sessions SET status = 'extend_pending' WHERE id = %s", (r["id"],))


def on_session_restored(cur, sid):
    """휴강 되돌리기: 연장한 회차를 아직 안 했으면 지우고 원래 회차를 살린다."""
    now = kst_now()
    cur.execute(
        "SELECT * FROM ankle_breaker.enrollment_sessions WHERE session_id = %s AND status IN ('cancelled_out', 'extend_pending') FOR UPDATE",
        (sid,),
    )
    for r in cur.fetchall():
        if r["status"] == "cancelled_out":
            cur.execute(
                _ES_SELECT + " WHERE es.moved_from_id = %s AND es.kind = 'extended' AND es.status = 'active'",
                (r["id"],),
            )
            child = cur.fetchone()
            if not child or _started(child, now) or child["attendance"]:
                continue
            cur.execute("DELETE FROM ankle_breaker.enrollment_sessions WHERE id = %s", (child["id"],))
        cur.execute("UPDATE ankle_breaker.enrollment_sessions SET status = 'active' WHERE id = %s", (r["id"],))


def set_attendance(branch_id, sid, items):
    if not isinstance(items, list) or not items:
        raise ApiError(400, "VALIDATION_ERROR", "출석을 체크할 수강생이 없습니다.")
    with get_db() as cur:
        cur.execute("SELECT * FROM ankle_breaker.class_sessions WHERE id = %s AND branch_id = %s", (sid, branch_id))
        s = cur.fetchone()
        if not s:
            raise ApiError(404, "NOT_FOUND", "수업을 찾을 수 없습니다.")
        if s["status"] == "cancelled":
            raise ApiError(409, "CONFLICT", "휴강한 수업은 출석을 체크할 수 없습니다.")
        if s["session_date"] > kst_today():
            raise ApiError(409, "CONFLICT", "수업 날짜가 되면 출석을 체크할 수 있습니다.")
        for it in items:
            att = it.get("attendance") if isinstance(it, dict) else None
            if att not in ("present", "late", "absent", None):
                raise ApiError(400, "VALIDATION_ERROR", "출석 값이 올바르지 않습니다.")
            cur.execute(
                """UPDATE ankle_breaker.enrollment_sessions SET attendance = %s, attendance_at = CASE WHEN %s::text IS NULL THEN NULL ELSE now() END,
                          attendance_by = %s
                    WHERE id = %s AND session_id = %s AND status = 'active'""",
                (att, att, _actor(), it.get("enrollment_session_id"), sid),
            )
        return students(cur, sid)


# ── 등록 화면 선택지 ─────────────────────────────────────────────────────

def options(branch_id):
    today = kst_today()
    with get_db() as cur:
        cur.execute(
            """SELECT gc.*, st.name AS coach_name FROM ankle_breaker.group_classes gc JOIN ankle_breaker.staff st ON st.id = gc.coach_id
                WHERE gc.branch_id = %s AND gc.is_active ORDER BY gc.class_type, gc.age_min, gc.name, gc.level NULLS FIRST""",
            (branch_id,),
        )
        classes = cur.fetchall()
    out_classes = []
    for c in classes:
        out_classes.append({
            "id": c["id"], "title": group_class_service.title(c["name"], c["level"], c["coach_name"]),
            "short_name": group_class_service.short_name(c["name"], c["level"]), "class_type": c["class_type"],
            "age_min": c["age_min"], "age_max": c["age_max"], "capacity": c["capacity"], "coach_name": c["coach_name"],
            "duration_min": c["duration_min"],
            "unit_price": pricing_service.plan_price(c["price_plan_id"], today) if c["price_plan_id"] else None,
        })
    coaches = []
    for c in pricing_service.coaches(branch_id):
        prices = {n: pricing_service.private_price(branch_id, c["id"], n, today) for n in STUDENTS}
        coaches.append({"id": c["id"], "name": c["name"], "color": c["color"], "prices": {str(n): p for n, p in prices.items()}})
    disc = pricing_service.get_discounts(branch_id)
    from services import court_service, class_schedule_service

    return {
        "classes": out_classes, "coaches": coaches,
        "policies": [p for p in disc["policies"] if p["is_active"]],
        "courts": court_service.list_courts(branch_id, False),
        "settings": class_schedule_service.get_settings(branch_id),
        "is_manager": is_manager(branch_id),
    }


def group_sessions(branch_id, class_id, start, end, member_id=None):
    if not class_id or not start or not end or (end - start).days > 400:
        raise ApiError(400, "VALIDATION_ERROR", "수업과 기간을 확인하세요.")
    with get_db() as cur:
        cur.execute(
            """SELECT s.id, s.session_date, s.start_time, s.end_time, gc.capacity
                 FROM ankle_breaker.class_sessions s JOIN ankle_breaker.group_classes gc ON gc.id = s.group_class_id
                WHERE s.branch_id = %s AND s.group_class_id = %s AND s.status = 'scheduled' AND s.session_date BETWEEN %s AND %s
                ORDER BY s.session_date, s.start_time""",
            (branch_id, class_id, max(start, kst_today()), end),
        )
        rows = cur.fetchall()
        counts = enrolled_counts(cur, [r["id"] for r in rows])
        mine = set()
        if member_id and rows:
            cur.execute(
                """SELECT es.session_id FROM ankle_breaker.enrollment_sessions es JOIN ankle_breaker.enrollments e ON e.id = es.enrollment_id
                    WHERE e.member_id = %s AND es.status = 'active' AND es.session_id = ANY(%s)""",
                (member_id, [r["id"] for r in rows]),
            )
            mine = {r["session_id"] for r in cur.fetchall()}
    now = kst_now()
    return [{
        "id": r["id"], "date": _d(r["session_date"]), "start_time": _hm(r["start_time"]), "end_time": _hm(r["end_time"]),
        "enrolled": counts.get(r["id"], 0), "capacity": r["capacity"],
        "full": r["capacity"] is not None and counts.get(r["id"], 0) >= r["capacity"], "mine": r["id"] in mine,
        "started": _start_dt(r["session_date"], r["start_time"]) <= now,
    } for r in rows]


def coach_busy(branch_id, coach_id, start, end):
    """개인 수업 시간 고르기: 그 주의 코치 수업(휴강 제외)"""
    if not coach_id or not start or not end or (end - start).days > 42:
        raise ApiError(400, "VALIDATION_ERROR", "코치와 기간을 확인하세요.")
    with get_db() as cur:
        cur.execute(
            """SELECT s.id, s.session_date, s.start_time, s.end_time, s.class_kind, gc.name, gc.level, c.name AS court_name
                 FROM ankle_breaker.class_sessions s
                 LEFT JOIN ankle_breaker.group_classes gc ON gc.id = s.group_class_id
                 LEFT JOIN ankle_breaker.courts c ON c.id = s.court_id
                WHERE s.branch_id = %s AND s.coach_id = %s AND s.status <> 'cancelled' AND s.session_date BETWEEN %s AND %s
                ORDER BY s.session_date, s.start_time""",
            (branch_id, coach_id, start, end),
        )
        return [{
            "id": r["id"], "date": _d(r["session_date"]), "start_time": _hm(r["start_time"]), "end_time": _hm(r["end_time"]),
            "title": group_class_service.short_name(r["name"], r["level"]) if r["class_kind"] == "group" else "개인 수업",
            "court_name": r["court_name"],
        } for r in cur.fetchall()]


# ── 계산・등록 ───────────────────────────────────────────────────────────

def _time(v):
    try:
        t = time.fromisoformat(str(v))
    except ValueError:
        return None
    return t if t.second == 0 else None


def _build(branch_id, member, data):
    """등록 값 검증 + 금액 계산. 저장하지 않는다."""
    f = Form(data)
    kind = f.choice("class_kind", "클래스 타입", ("group", "private"))
    method = f.choice("payment_method", "결제 방법", tuple(PAYMENT_METHODS))
    manual_rate = f.decimal("manual_rate", "추가 할인율", lo=0, hi=100)
    manual_amount = f.integer("manual_amount", "추가 할인 금액", lo=0, hi=100_000_000)
    manual_policy = f.ref("manual_policy_id", "추가 할인")
    manual_reason = f.text("manual_discount_reason", "추가 할인 사유", 255)
    memo = f.text("memo", "메모", 255)
    now = kst_now()
    v = {"class_kind": kind, "payment_method": method, "memo": memo, "manual_policy_id": manual_policy,
         "manual_discount_reason": manual_reason}
    if (manual_rate or manual_amount) and not manual_policy and not manual_reason:
        f.errors["manual_discount_reason"] = "추가 할인 사유를 입력하세요."
    if kind == "group":
        class_id = f.ref("group_class_id", "클래스", required=True)
        ids = data.get("session_ids") if isinstance(data, dict) else None
        if not isinstance(ids, list) or not ids or len(ids) > 200 or not all(isinstance(x, int) for x in ids) or len(set(ids)) != len(ids):
            f.errors["session_ids"] = "수업 날짜를 선택하세요."
        family = f.ref("family_policy_id", "가족 할인")
        prepay = f.flag("prepay", False)
        f.check()
        with get_db() as cur:
            cur.execute("SELECT * FROM ankle_breaker.group_classes WHERE id = %s AND branch_id = %s AND is_active", (class_id, branch_id))
            gc = cur.fetchone()
            if not gc:
                raise ApiError(400, "VALIDATION_ERROR", "입력값을 확인하세요.", {"group_class_id": "클래스를 확인하세요."})
            cur.execute(
                """SELECT id, session_date, start_time, end_time, status FROM ankle_breaker.class_sessions
                    WHERE id = ANY(%s) AND group_class_id = %s AND branch_id = %s ORDER BY session_date, start_time""",
                (ids, class_id, branch_id),
            )
            sessions = cur.fetchall()
            bad = len(sessions) != len(ids) or any(s["status"] != "scheduled" or _start_dt(s["session_date"], s["start_time"]) <= now for s in sessions)
            if bad:
                raise ApiError(400, "VALIDATION_ERROR", "입력값을 확인하세요.", {"session_ids": "지났거나 휴강한 날짜가 있습니다. 날짜를 다시 고르세요."})
            counts = enrolled_counts(cur, ids)
            full = [s for s in sessions if gc["capacity"] is not None and counts.get(s["id"], 0) >= gc["capacity"]]
            if full:
                raise ApiError(409, "CONFLICT", "정원이 찬 날짜가 있습니다: " + ", ".join(_when(s["session_date"], s["start_time"]) for s in full))
            if member and any(_member_on(cur, member["id"], s["id"]) for s in sessions):
                raise ApiError(409, "CONFLICT", "이미 등록한 날짜가 있습니다.")
        if not gc["price_plan_id"]:
            raise ApiError(400, "VALIDATION_ERROR", "이 클래스에 가격표가 없습니다. 그룹 수업에서 가격표를 정하세요.")
        unit = pricing_service.plan_price(gc["price_plan_id"], sessions[0]["session_date"])
        if unit is None:
            raise ApiError(400, "VALIDATION_ERROR", "가격표에 첫 수업 날짜의 가격이 없습니다.")
        calc = pricing_service.calculate(
            branch_id, "group", unit, month_counts=month_counts([s["session_date"] for s in sessions]), prepay=prepay,
            family_policy_id=family, manual_rate=manual_rate, manual_amount=manual_amount,
            discount_table_id=pricing_service.plan_discount_table(gc["price_plan_id"]),
        )
        age = member_service.age(date.fromisoformat(member["birth_date"])) if member and member.get("birth_date") else None
        warn = None
        if age is not None and (age < gc["age_min"] or (gc["age_max"] is not None and age > gc["age_max"])):
            warn = f"나이(만 {age}세)가 클래스 연령({group_class_service.age_text(gc['age_min'], gc['age_max'])})을 벗어납니다."
        v.update({
            "group_class_id": class_id, "coach_id": None, "students_per_coach": None, "co_member_ids": [],
            "sessions": [{"id": s["id"], "date": s["session_date"], "start": s["start_time"], "end": s["end_time"]} for s in sessions],
            "calc": calc, "students": 1, "age_warning": warn,
        })
        return v
    # private
    coach_id = f.ref("coach_id", "코치", required=True)
    students = f.integer("students_per_coach", "수업 인원", lo=1, hi=10, required=True)
    if students is not None and students not in STUDENTS:
        f.errors["students_per_coach"] = "수업 인원을 선택하세요."
    co = data.get("co_member_ids") if isinstance(data, dict) else None
    co = co if isinstance(co, list) else []
    if students and students > 1 and (len(co) != students - 1 or len(set(co)) != len(co) or not all(isinstance(x, int) for x in co)
                                      or (member and member["id"] in co)):
        f.errors["co_member_ids"] = f"함께 듣는 멤버 {students - 1}명을 선택하세요."
    slots = data.get("slots") if isinstance(data, dict) else None
    parsed = []
    if not isinstance(slots, list) or not slots or len(slots) > 100:
        f.errors["slots"] = "수업 날짜・시간을 선택하세요."
    else:
        for s in slots:
            try:
                day = date.fromisoformat(str(s.get("date")))
            except (ValueError, AttributeError):
                day = None
            st = _time(s.get("start_time")) if isinstance(s, dict) else None
            court = s.get("court_id") if isinstance(s, dict) else None
            if not day or not st or not isinstance(court, int):
                f.errors["slots"] = "수업 날짜・시간・코트를 확인하세요."
                break
            end = (datetime.combine(day, st) + timedelta(minutes=PRIVATE_MINUTES))
            if end.date() != day:
                f.errors["slots"] = "자정을 넘는 수업은 만들 수 없습니다."
                break
            if _start_dt(day, st) <= now:
                f.errors["slots"] = "지난 시간은 고를 수 없습니다."
                break
            parsed.append({"date": day, "start": st, "end": end.time(), "court_id": court})
        keys = [(p["date"], p["start"]) for p in parsed]
        if len(set(keys)) != len(keys):
            f.errors["slots"] = "같은 시간을 두 번 골랐습니다."
    f.check()
    parsed.sort(key=lambda p: (p["date"], p["start"]))
    coach_ids = {c["id"] for c in pricing_service.coaches(branch_id)}
    if coach_id not in coach_ids:
        raise ApiError(400, "VALIDATION_ERROR", "입력값을 확인하세요.", {"coach_id": "코치를 확인하세요."})
    with get_db() as cur:
        if co:
            cur.execute("SELECT id FROM ankle_breaker.members WHERE id = ANY(%s) AND branch_id = %s AND is_active", (co, branch_id))
            if len(cur.fetchall()) != len(co):
                raise ApiError(400, "VALIDATION_ERROR", "입력값을 확인하세요.", {"co_member_ids": "함께 듣는 멤버를 확인하세요."})
        cur.execute("SELECT id FROM ankle_breaker.courts WHERE id = ANY(%s) AND branch_id = %s", (list({p["court_id"] for p in parsed}), branch_id))
        if len(cur.fetchall()) != len({p["court_id"] for p in parsed}):
            raise ApiError(400, "VALIDATION_ERROR", "입력값을 확인하세요.", {"slots": "코트를 확인하세요."})
    unit = pricing_service.private_price(branch_id, coach_id, students, parsed[0]["date"])
    if unit is None:
        raise ApiError(400, "VALIDATION_ERROR", "입력값을 확인하세요.", {"students_per_coach": "이 코치는 이 인원 수업 가격이 없습니다(가격에서 등록)."})
    calc = pricing_service.calculate(
        branch_id, "private", unit, sessions=len(parsed), coach_id=coach_id, students_per_coach=students,
        manual_rate=manual_rate, manual_amount=manual_amount,
    )
    v.update({"group_class_id": None, "coach_id": coach_id, "students_per_coach": students, "co_member_ids": co,
              "slots": parsed, "calc": calc, "students": students, "age_warning": None})
    # 코치 일정(23): 불가 시간은 막고, 레슨 가능 시간 밖은 경고만(2026-11-27 결정)
    from services import coach_schedule_service

    checks = [coach_schedule_service.check_slot(branch_id, coach_id, p["date"], p["start"], p["end"]) for p in parsed]
    v["slot_blocked"] = [c["blocked"] for c in checks if c["blocked"]]
    v["slot_warnings"] = [c["warning"] for c in checks if c["warning"]]
    return v


def _quote_out(v):
    c = v["calc"]
    days = v["sessions"] if v["class_kind"] == "group" else v["slots"]
    return {
        **c, "students": v["students"], "pay_amount": c["total_amount"] * v["students"],
        "start_date": _d(days[0]["date"]), "end_date": _d(days[-1]["date"]), "age_warning": v["age_warning"],
        "slot_blocked": v.get("slot_blocked", []), "slot_warnings": v.get("slot_warnings", []),
    }


def quote(branch_id, mid, data):
    with get_db() as cur:
        m = member_service.get_member_row(cur, branch_id, mid) if mid else None
    return _quote_out(_build(branch_id, _m(m), data))


def _m(r):
    return {"id": r["id"], "name": r["name"], "birth_date": _d(r["birth_date"])} if r else None


def _insert_enrollment(cur, branch_id, member_id, v, payer_id, start, end):
    c = v["calc"]
    cur.execute(
        """INSERT INTO ankle_breaker.enrollments
               (branch_id, member_id, payer_enrollment_id, class_kind, group_class_id, coach_id, students_per_coach, session_count,
                unit_price, list_amount, session_discount_rate, session_discount_amount, prepay_applied, family_policy_id,
                family_discount_amount, manual_policy_id, manual_discount_amount, manual_discount_reason, total_amount,
                payment_method, start_date, end_date, memo, created_by)
           VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s) RETURNING id""",
        (branch_id, member_id, payer_id, v["class_kind"], v["group_class_id"], v["coach_id"], v["students_per_coach"], c["sessions"],
         c["unit_price"], c["list_amount"], c["session_discount_rate"], c["session_discount_amount"], c["prepay_applied"],
         c["family_policy_id"], c["family_discount_amount"], v["manual_policy_id"], c["manual_discount_amount"],
         v["manual_discount_reason"], c["total_amount"], v["payment_method"] if payer_id is None else None, start, end, v["memo"], _actor()),
    )
    return cur.fetchone()["id"]


def _counsel_status(cur, member_id, status):
    order = ("consulting", "trial_scheduled", "registered")
    cur.execute(
        "UPDATE ankle_breaker.counsels SET status = %s WHERE member_id = %s AND status = ANY(%s)",
        (status, member_id, list(order[: order.index(status)])),
    )


def create_enrollment(branch_id, mid, data, send_payment=True, before_save=None):
    """수강 등록. send_payment=False면 온라인 결제 안내를 보내지 않는다(결제로 재등록: 링크 화면에서 바로 결제).
    before_save(cur, v)는 같은 트랜잭션에서 저장 직전에 부른다(재등록 금액 확인)."""
    from services import class_schedule_service as sched

    with get_db() as cur:
        m = member_service.get_member_row(cur, branch_id, mid)
    v = _build(branch_id, _m(m), data)
    if v.get("slot_blocked"):
        raise ApiError(409, "CONFLICT", "코치 불가 시간에는 개인 레슨을 등록할 수 없습니다. " + v["slot_blocked"][0])
    with get_db() as cur:
        member_service.get_member_row(cur, branch_id, mid)
        if v["class_kind"] == "group":
            ids = [s["id"] for s in v["sessions"]]
            cur.execute("SELECT id FROM ankle_breaker.class_sessions WHERE id = ANY(%s) FOR UPDATE", (ids,))
            cur.execute("SELECT capacity FROM ankle_breaker.group_classes WHERE id = %s", (v["group_class_id"],))
            cap = cur.fetchone()["capacity"]
            counts = enrolled_counts(cur, ids)
            if cap is not None and any(counts.get(i, 0) >= cap for i in ids):
                raise ApiError(409, "CONFLICT", "그 사이 정원이 찬 날짜가 있습니다. 날짜를 다시 고르세요.")
            days = [(s["id"], s["date"]) for s in v["sessions"]]
            if before_save:
                before_save(cur, v)
        else:
            days = []
            for p in v["slots"]:
                msg = sched.session_conflict(cur, branch_id, p["date"], p["start"], p["end"], p["court_id"], v["coach_id"]) \
                    or sched._rental_conflict(cur, branch_id, p["date"], p["start"], p["end"], p["court_id"])
                if msg:
                    raise ApiError(409, "CONFLICT", f"{_when(p['date'], p['start'])}: {msg}")
                cur.execute(
                    """INSERT INTO ankle_breaker.class_sessions (branch_id, class_kind, coach_id, court_id, session_date, start_time, end_time)
                       VALUES (%s, 'private', %s, %s, %s, %s, %s) RETURNING id""",
                    (branch_id, v["coach_id"], p["court_id"], p["date"], p["start"], p["end"]),
                )
                days.append((cur.fetchone()["id"], p["date"]))
        start, end = days[0][1], days[-1][1]
        payer = _insert_enrollment(cur, branch_id, mid, v, None, start, end)
        ids = [payer] + [_insert_enrollment(cur, branch_id, co, v, payer, start, end) for co in v["co_member_ids"]]
        for eid in ids:
            for seq, (sid, _day) in enumerate(days, start=1):
                cur.execute(
                    "INSERT INTO ankle_breaker.enrollment_sessions (enrollment_id, session_id, seq) VALUES (%s, %s, %s)",
                    (eid, sid, seq),
                )
        for member_id in [mid] + v["co_member_ids"]:
            _counsel_status(cur, member_id, "registered")
    sent = None
    if v["payment_method"] == "online" and send_payment:
        sent = _payment_message(branch_id, payer, automatic=True)
    return {"enrollment_id": payer, "sent": sent, "age_warning": v["age_warning"], "slot_warnings": v.get("slot_warnings", [])}


def _tel(p):
    """숫자만 저장한 번호 → 010-1234-5678"""
    d = "".join(c for c in (p or "") if c.isdigit())
    if len(d) == 11:
        return f"{d[:3]}-{d[3:7]}-{d[7:]}"
    if len(d) == 10:
        return f"{d[:2]}-{d[2:6]}-{d[6:]}" if d.startswith("02") else f"{d[:3]}-{d[3:6]}-{d[6:]}"
    return p or ""


def create_trial(branch_id, mid, data):
    f = Form(data)
    sid = f.ref("session_id", "체험 수업", required=True)
    exception = f.text("exception_reason", "예외 사유", 255)
    send = f.flag("send_message", False)
    f.check()
    now = kst_now()
    with get_db() as cur:
        m = member_service.get_member_row(cur, branch_id, mid)
        cur.execute(
            """SELECT s.*, gc.capacity, gc.name, gc.level, st.name AS coach_name, st.phone AS coach_phone
                 FROM ankle_breaker.class_sessions s JOIN ankle_breaker.group_classes gc ON gc.id = s.group_class_id
                 LEFT JOIN ankle_breaker.staff st ON st.id = s.coach_id
                WHERE s.id = %s AND s.branch_id = %s FOR UPDATE OF s""",
            (sid, branch_id),
        )
        s = cur.fetchone()
        if not s or s["status"] != "scheduled" or _start_dt(s["session_date"], s["start_time"]) <= now:
            raise ApiError(400, "VALIDATION_ERROR", "입력값을 확인하세요.", {"session_id": "예정된 그룹 수업을 고르세요."})
        if _full(cur, sid, s["capacity"]):
            raise ApiError(409, "CONFLICT", "정원이 찬 수업입니다.")
        if _member_on(cur, mid, sid):
            raise ApiError(409, "CONFLICT", "이미 등록한 수업입니다.")
        cur.execute("SELECT 1 FROM ankle_breaker.enrollments WHERE member_id = %s AND is_trial AND status <> 'cancelled' LIMIT 1", (mid,))
        if cur.fetchone():
            if not exception:
                raise ApiError(409, "CONFLICT", "체험은 멤버당 1회입니다. 예외로 허용하려면 사유를 적으세요(원장・매니저).")
            if not is_manager(branch_id):
                raise ApiError(403, "FORBIDDEN", "체험 예외 허용은 원장・매니저만 할 수 있습니다.")
        cur.execute(
            """INSERT INTO ankle_breaker.enrollments (branch_id, member_id, class_kind, group_class_id, is_trial, session_count, status,
                                                      start_date, end_date, memo, created_by)
               VALUES (%s, %s, 'group', %s, true, 1, 'paid', %s, %s, %s, %s) RETURNING id""",
            (branch_id, mid, s["group_class_id"], s["session_date"], s["session_date"], f"체험 예외: {exception}" if exception else None, _actor()),
        )
        eid = cur.fetchone()["id"]
        cur.execute("INSERT INTO ankle_breaker.enrollment_sessions (enrollment_id, session_id, seq) VALUES (%s, %s, 1)", (eid, sid))
        _counsel_status(cur, mid, "trial_scheduled")
    sent = None
    if send:
        sent = member_service.notify(branch_id, m, "TRIAL_CONFIRMED", {
            "수업명": group_class_service.short_name(s["name"], s["level"]),
            "일시": f"{s['session_date'].isoformat()}({WEEKDAYS[s['session_date'].weekday()]}) {_hm(s['start_time'])}", "준비물": "",
            # 코치 연락처가 없으면 지점 연락처로 보낸다(빈 변수는 발송 실패)
            "코치명": s["coach_name"] or "담당 코치",
            "코치연락처": _tel(s["coach_phone"]) or message_service.branch_phone(branch_id),
        }, automatic=False, soft=True, source=(SOURCE, eid))
    return {"enrollment_id": eid, "sent": sent}


# ── 결제 ────────────────────────────────────────────────────────────────

def _get(cur, branch_id, eid, lock=False):
    cur.execute(_ENR_SELECT + " WHERE e.id = %s AND e.branch_id = %s" + (" FOR UPDATE OF e" if lock else ""), (eid, branch_id))
    e = cur.fetchone()
    if not e:
        raise ApiError(404, "NOT_FOUND", "수강 등록을 찾을 수 없습니다.")
    return e


def _payer(cur, branch_id, eid, lock=True):
    e = _get(cur, branch_id, eid)
    return _get(cur, branch_id, e["payer_enrollment_id"] or e["id"], lock=lock)


def _set_group_status(cur, payer_id, status):
    cur.execute("UPDATE ankle_breaker.enrollments SET status = %s WHERE id = %s OR payer_enrollment_id = %s", (status, payer_id, payer_id))


def _payment_vars(cur, e):
    return {"수업명": label(e), "기간": f"{e['start_date'].isoformat()} ~ {e['end_date'].isoformat()}", "회차": f"{e['session_count']}회",
            "금액": f"{pay_amount(cur, e['id']):,}원", "결제링크": ""}


def _payment_message(branch_id, payer_id, automatic):
    with get_db() as cur:
        e = _get(cur, branch_id, payer_id)
        m = member_service.get_member_row(cur, branch_id, e["member_id"])
        variables = _payment_vars(cur, e)
    return member_service.notify(branch_id, m, "ENROLLMENT_PAYMENT_REQUEST", variables, automatic=automatic, soft=automatic,
                                 source=(SOURCE, payer_id))


def payment_message(branch_id, eid):
    with get_db() as cur:
        e = _payer(cur, branch_id, eid, lock=False)
        if e["status"] != "waiting_payment":
            raise ApiError(409, "CONFLICT", "입금대기인 수강 등록에만 결제 안내를 보낼 수 있습니다.")
    return _payment_message(branch_id, e["id"], automatic=False)


def confirm_payment(branch_id, eid, data):
    f = Form(data)
    paid_on = f.day("paid_on", "결제일", required=True)
    method = f.choice("method", "결제 수단", tuple(PAID_METHODS))
    f.check()
    if paid_on > kst_today():
        raise ApiError(400, "VALIDATION_ERROR", "입력값을 확인하세요.", {"paid_on": "오늘 이후 날짜는 입력할 수 없습니다."})
    with get_db() as cur:
        e = _payer(cur, branch_id, eid)
        if e["is_trial"] or e["status"] != "waiting_payment":
            raise ApiError(409, "CONFLICT", "입금대기인 수강 등록만 결제를 확인할 수 있습니다.")
        cur.execute("UPDATE ankle_breaker.enrollments SET paid_on = %s, paid_method = %s WHERE id = %s", (paid_on, method, e["id"]))
        _set_group_status(cur, e["id"], "paid")
        finance_service.sync_source(cur, "enrollment_payment", e["id"])
        m = member_service.get_member_row(cur, branch_id, e["member_id"])
        amount = pay_amount(cur, e["id"])
    sent = member_service.notify(branch_id, m, "ENROLLMENT_PAID", {"수업명": label(e), "금액": f"{amount:,}원"},
                                 automatic=True, soft=True, source=(SOURCE, e["id"]))
    return {"enrollment_id": e["id"], "sent": sent}


def undo_payment(branch_id, eid):
    with get_db() as cur:
        e = _payer(cur, branch_id, eid)
        if e["status"] != "paid" or e["is_trial"]:
            raise ApiError(409, "CONFLICT", "결제완료인 수강 등록만 결제 확인을 되돌릴 수 있습니다.")
        cur.execute("UPDATE ankle_breaker.enrollments SET paid_on = NULL, paid_method = NULL WHERE id = %s", (e["id"],))
        _set_group_status(cur, e["id"], "waiting_payment")
        finance_service.sync_source(cur, "enrollment_payment", e["id"])
    return {"enrollment_id": e["id"]}


def _release(cur, payer_id, from_dt):
    """from_dt 뒤 회차를 취소하고, 수강생이 남지 않은 개인 수업은 시간표에서 지운다."""
    cur.execute(
        _ES_SELECT + """ WHERE es.enrollment_id IN (SELECT id FROM ankle_breaker.enrollments WHERE id = %s OR payer_enrollment_id = %s)
                          AND es.status IN ('active', 'carryover_pending', 'extend_pending')""",
        (payer_id, payer_id),
    )
    private_ids = set()
    for r in cur.fetchall():
        if r["status"] == "active" and (r["attendance"] is not None or _start_dt(r["session_date"], r["start_time"]) <= from_dt):
            continue
        cur.execute("UPDATE ankle_breaker.enrollment_sessions SET status = 'cancelled' WHERE id = %s", (r["id"],))
        if r["session_id"] and r["group_class_id"] is None:
            private_ids.add(r["session_id"])
    for sid in private_ids:
        cur.execute("SELECT 1 FROM ankle_breaker.enrollment_sessions WHERE session_id = %s AND status <> 'cancelled' LIMIT 1", (sid,))
        if cur.fetchone():
            continue
        cur.execute("UPDATE ankle_breaker.enrollment_sessions SET session_id = NULL WHERE session_id = %s", (sid,))
        cur.execute("DELETE FROM ankle_breaker.class_session_subjects WHERE session_id = %s", (sid,))
        cur.execute("DELETE FROM ankle_breaker.class_sessions WHERE id = %s", (sid,))


def cancel_enrollment(branch_id, eid):
    """결제 전 취소(체험은 수업 전 취소)"""
    with get_db() as cur:
        e = _payer(cur, branch_id, eid)
        if not (e["status"] == "waiting_payment" or (e["is_trial"] and e["status"] == "paid")):
            raise ApiError(409, "CONFLICT", "결제 전 수강 등록만 취소할 수 있습니다. 결제했으면 환불하세요.")
        now = kst_now()
        _release(cur, e["id"], now)
        _set_group_status(cur, e["id"], "cancelled")
    return {"enrollment_id": e["id"]}


# ── 환불 ────────────────────────────────────────────────────────────────

def _refund_calc(cur, e):
    now = kst_now()
    cur.execute(_ENR_SELECT + " WHERE e.id = %s OR e.payer_enrollment_id = %s", (e["id"], e["id"]))
    group = cur.fetchall()
    rows = _rows_by_enrollment(cur, [x["id"] for x in group])
    used_sessions, used_amount = 0, 0
    for x in group:
        n = len({r["seq"] for r in rows.get(x["id"], []) if _started(r, now) or r["status"] == "expired"})
        used_sessions += n
        used_amount += n * x["unit_price"]
    paid = pay_amount(cur, e["id"])
    penalty = math.floor(paid * PENALTY_RATE / 100)
    return {"paid_amount": paid, "penalty_amount": penalty, "penalty_rate": PENALTY_RATE, "used_sessions": used_sessions,
            "unit_price": e["unit_price"], "used_amount": used_amount, "calc_amount": max(0, paid - penalty - used_amount)}


def refund_preview(branch_id, eid):
    with get_db() as cur:
        e = _payer(cur, branch_id, eid, lock=False)
        if e["status"] != "paid" or e["is_trial"]:
            raise ApiError(409, "CONFLICT", "결제완료인 수강 등록만 환불할 수 있습니다.")
        return {**_refund_calc(cur, e), "paid_method": e["paid_method"], "label": label(e)}


def refund(branch_id, eid, data):
    f = Form(data)
    amount = f.integer("refund_amount", "환불 금액", lo=0, hi=100_000_000, required=True)
    reason = f.text("adjust_reason", "조정 사유", 255)
    method = f.choice("method", "환불 방법", tuple(PAID_METHODS))
    refunded_on = f.day("refunded_on", "환불일", required=True)
    send = f.flag("send_message", False)
    f.check()
    if refunded_on > kst_today():
        raise ApiError(400, "VALIDATION_ERROR", "입력값을 확인하세요.", {"refunded_on": "오늘 이후 날짜는 입력할 수 없습니다."})
    with get_db() as cur:
        e = _payer(cur, branch_id, eid)
        if e["status"] != "paid" or e["is_trial"]:
            raise ApiError(409, "CONFLICT", "결제완료인 수강 등록만 환불할 수 있습니다.")
        c = _refund_calc(cur, e)
        if amount > c["paid_amount"]:
            raise ApiError(400, "VALIDATION_ERROR", "입력값을 확인하세요.", {"refund_amount": "결제 금액보다 많이 환불할 수 없습니다."})
        if amount != c["calc_amount"] and not reason:
            raise ApiError(400, "VALIDATION_ERROR", "입력값을 확인하세요.", {"adjust_reason": "계산과 다른 금액이면 사유를 적으세요."})
        cur.execute(
            """INSERT INTO ankle_breaker.refunds (enrollment_id, paid_amount, penalty_amount, used_sessions, used_amount, calc_amount,
                                                  refund_amount, adjust_reason, method, refunded_on, created_by)
               VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s) RETURNING id""",
            (e["id"], c["paid_amount"], c["penalty_amount"], c["used_sessions"], c["used_amount"], c["calc_amount"],
             amount, reason, method, refunded_on, _actor()),
        )
        rid = cur.fetchone()["id"]
        _release(cur, e["id"], kst_now())
        _set_group_status(cur, e["id"], "refunded")
        finance_service.sync_source(cur, "enrollment_refund", rid)
        m = member_service.get_member_row(cur, branch_id, e["member_id"])
    sent = None
    if send:
        sent = member_service.notify(branch_id, m, "REFUND_COMPLETED", {"환불금액": f"{amount:,}원"}, automatic=False, soft=True,
                                     source=(SOURCE, e["id"]))
    return {"enrollment_id": e["id"], "sent": sent}


# ── 보강・이월 ───────────────────────────────────────────────────────────

def _es(cur, branch_id, es_id, lock=False):
    cur.execute(_ES_SELECT + " WHERE es.id = %s" + (" FOR UPDATE OF es" if lock else ""), (es_id,))
    r = cur.fetchone()
    if not r:
        raise ApiError(404, "NOT_FOUND", "회차를 찾을 수 없습니다.")
    e = _get(cur, branch_id, r["enrollment_id"])
    if e["is_trial"]:
        raise ApiError(409, "CONFLICT", "체험 수강은 보강・이월할 수 없습니다.")
    payer = _get(cur, branch_id, e["payer_enrollment_id"] or e["id"])
    if payer["status"] not in ("waiting_payment", "paid"):
        raise ApiError(409, "CONFLICT", "진행 중인 수강 등록이 아닙니다.")
    return r, e


def _origin_session(cur, r):
    cur.execute(
        """SELECT s.*, gc.level, gc.class_type, gc.age_min, gc.age_max FROM ankle_breaker.class_sessions s
             LEFT JOIN ankle_breaker.group_classes gc ON gc.id = s.group_class_id WHERE s.id = %s""",
        (r["session_id"],),
    )
    return cur.fetchone()


# ── 개인 레슨 보강・이월 (2026-11-27 결정) ──
# 규칙(신청 기한・기간・증빙・소멸)은 그룹과 같고, 새 시간은 같은 코치로 직접 잡는다.
# 코치 불가 시간・코트/대관/코치 겹침은 막고, 레슨 가능 시간 밖은 경고만.
# 2명 이상 함께 듣는 레슨은 "모두 옮기기"(수업 자체를 옮김) 또는 "이 멤버만 따로"(추가 요금 없음)를 고른다.

def _private_window(kind, orig):
    """새 날짜로 고를 수 있는 범위"""
    if kind == "makeup":
        return max(kst_today(), orig["session_date"]), orig["session_date"] + timedelta(days=MAKEUP_DAYS)
    return max(kst_today(), orig["session_date"] + timedelta(days=1)), _add_month(orig["session_date"])


def _companions(cur, r, e, status="active"):
    """같은 개인 레슨 회차를 함께 듣는(아직 옮기지 않은) 다른 멤버 회차. 이월 대기 날짜 지정은 status=carryover_pending"""
    payer = e["payer_enrollment_id"] or e["id"]
    cur.execute(
        """SELECT es.*, m.name AS member_name, en.member_id FROM ankle_breaker.enrollment_sessions es
             JOIN ankle_breaker.enrollments en ON en.id = es.enrollment_id
             JOIN ankle_breaker.members m ON m.id = en.member_id
            WHERE es.session_id = %s AND es.id <> %s AND es.status = %s AND es.attendance IS NULL
              AND (en.id = %s OR en.payer_enrollment_id = %s)
            ORDER BY m.name""",
        (r["session_id"], r["id"], status, payer, payer),
    )
    return cur.fetchall()


def _private_slot(cur, branch_id, kind, orig, data, move_all):
    """새 시간 확인. (날짜, 시작, 끝, 코트, 오류 글, 경고 글)"""
    from services import class_schedule_service as sched
    from services import coach_schedule_service

    slot = data.get("slot") if isinstance(data, dict) else None
    slot = slot if isinstance(slot, dict) else {}
    try:
        day = date.fromisoformat(str(slot.get("date")))
    except ValueError:
        day = None
    st = _time(slot.get("start_time"))
    court = slot.get("court_id")
    if not day or not st or not isinstance(court, int):
        raise ApiError(400, "VALIDATION_ERROR", "입력값을 확인하세요.", {"slot": "새 날짜・시간・코트를 선택하세요."})
    lo, hi = _private_window(kind, orig)
    if not lo <= day <= hi:
        raise ApiError(400, "VALIDATION_ERROR", "입력값을 확인하세요.", {"slot": f"{lo.isoformat()}부터 {hi.isoformat()}까지 고를 수 있습니다."})
    minutes = int((datetime.combine(orig["session_date"], orig["end_time"]) - datetime.combine(orig["session_date"], orig["start_time"])).total_seconds() // 60)
    end_dt = datetime.combine(day, st) + timedelta(minutes=minutes)
    if end_dt.date() != day:
        raise ApiError(400, "VALIDATION_ERROR", "입력값을 확인하세요.", {"slot": "자정을 넘는 수업은 만들 수 없습니다."})
    if _start_dt(day, st) <= kst_now():
        raise ApiError(400, "VALIDATION_ERROR", "입력값을 확인하세요.", {"slot": "지난 시간은 고를 수 없습니다."})
    end = end_dt.time()
    cur.execute("SELECT id FROM ankle_breaker.courts WHERE id = %s AND branch_id = %s", (court, branch_id))
    if not cur.fetchone():
        raise ApiError(400, "VALIDATION_ERROR", "입력값을 확인하세요.", {"slot": "코트를 확인하세요."})
    check = coach_schedule_service.check_slot(branch_id, orig["coach_id"], day, st, end)
    error = check["blocked"] \
        or sched.session_conflict(cur, branch_id, day, st, end, court, orig["coach_id"], exclude_session_id=orig["id"] if move_all else None) \
        or sched._rental_conflict(cur, branch_id, day, st, end, court)
    return day, st, end, court, error, check["warning"]


def private_slot_check(branch_id, es_id, kind, data):
    """새 시간을 고를 때 미리 확인(저장하지 않음)"""
    if kind not in ("makeup", "carryover"):
        raise ApiError(400, "VALIDATION_ERROR", "종류를 확인하세요.")
    with get_db() as cur:
        r, e = _es(cur, branch_id, es_id)
        orig = _origin_session(cur, r)
        if not orig or orig["group_class_id"] is not None:
            raise ApiError(409, "CONFLICT", "개인 레슨 회차가 아닙니다.")
        *_, error, warning = _private_slot(cur, branch_id, kind, orig, data, bool(data.get("move_all")) if isinstance(data, dict) else False)
        return {"error": error, "warning": warning}


def _private_move(cur, branch_id, kind, r, e, orig, data, out_status, from_status="active"):
    """개인 레슨 회차를 새 시간으로 옮긴다. 옮긴 회차 목록과 새 수업 id"""
    move_all = bool(data.get("move_all")) if isinstance(data, dict) else False
    movers = [r] + (_companions(cur, r, e, from_status) if move_all else [])
    day, st, end, court, error, _warning = _private_slot(cur, branch_id, kind, orig, data, move_all)
    if error:
        raise ApiError(409, "CONFLICT", error)
    cur.execute(
        """INSERT INTO ankle_breaker.class_sessions (branch_id, class_kind, coach_id, court_id, session_date, start_time, end_time)
           VALUES (%s, 'private', %s, %s, %s, %s, %s) RETURNING id""",
        (branch_id, orig["coach_id"], court, day, st, end),
    )
    sid = cur.fetchone()["id"]
    for x in movers:
        cur.execute("UPDATE ankle_breaker.enrollment_sessions SET status = %s, attendance = NULL WHERE id = %s", (out_status, x["id"]))
        _move(cur, x, kind, sid)
    _drop_empty_private(cur, orig["id"])
    return movers, sid


def _drop_empty_private(cur, session_id):
    """수강생이 모두 빠진 개인 레슨은 시간표에서 뺀다(휴강 처리, 회차 기록은 남김)"""
    cur.execute("SELECT 1 FROM ankle_breaker.enrollment_sessions WHERE session_id = %s AND status = 'active' LIMIT 1", (session_id,))
    if not cur.fetchone():
        cur.execute("UPDATE ankle_breaker.class_sessions SET status = 'cancelled' WHERE id = %s AND class_kind = 'private'", (session_id,))


def _candidates(cur, branch_id, kind, r, e, orig):
    now = kst_now()
    if kind == "makeup":
        cur.execute(
            """SELECT s.id, s.session_date, s.start_time, s.end_time, gc.capacity, gc.name, gc.level, st.name AS coach_name
                 FROM ankle_breaker.class_sessions s JOIN ankle_breaker.group_classes gc ON gc.id = s.group_class_id
                 JOIN ankle_breaker.staff st ON st.id = s.coach_id
                WHERE s.branch_id = %(b)s AND s.status = 'scheduled' AND s.id <> %(sid)s AND s.session_date BETWEEN %(from)s AND %(to)s
                  AND gc.class_type = %(type)s AND gc.level IS NOT DISTINCT FROM %(level)s
                  AND gc.age_min <= COALESCE(%(amax)s, 200) AND COALESCE(gc.age_max, 200) >= %(amin)s
                ORDER BY s.session_date, s.start_time""",
            {"b": branch_id, "sid": orig["id"], "from": kst_today(), "to": orig["session_date"] + timedelta(days=MAKEUP_DAYS),
             "type": orig["class_type"], "level": orig["level"], "amin": orig["age_min"], "amax": orig["age_max"]},
        )
    else:
        cur.execute(
            """SELECT s.id, s.session_date, s.start_time, s.end_time, gc.capacity, gc.name, gc.level, st.name AS coach_name
                 FROM ankle_breaker.class_sessions s JOIN ankle_breaker.group_classes gc ON gc.id = s.group_class_id
                 JOIN ankle_breaker.staff st ON st.id = s.coach_id
                WHERE s.branch_id = %s AND s.status = 'scheduled' AND s.group_class_id = %s AND s.start_time = %s
                  AND s.session_date > %s AND s.session_date <= %s AND s.session_date >= %s
                ORDER BY s.session_date""",
            (branch_id, orig["group_class_id"], orig["start_time"], orig["session_date"], _add_month(orig["session_date"]), kst_today()),
        )
    rows = cur.fetchall()
    counts = enrolled_counts(cur, [x["id"] for x in rows])
    out = []
    for x in rows:
        if _start_dt(x["session_date"], x["start_time"]) <= now:
            continue
        if x["capacity"] is not None and counts.get(x["id"], 0) >= x["capacity"]:
            continue
        if _member_on(cur, e["member_id"], x["id"]):
            continue
        out.append({"id": x["id"], "date": _d(x["session_date"]), "weekday": WEEKDAYS[x["session_date"].weekday()],
                    "start_time": _hm(x["start_time"]), "end_time": _hm(x["end_time"]),
                    "class_name": group_class_service.short_name(x["name"], x["level"]), "coach_name": x["coach_name"],
                    "enrolled": counts.get(x["id"], 0), "capacity": x["capacity"]})
    return out


def move_options(branch_id, es_id, kind):
    if kind not in ("makeup", "carryover"):
        raise ApiError(400, "VALIDATION_ERROR", "종류를 확인하세요.")
    with get_db() as cur:
        r, e = _es(cur, branch_id, es_id)
        orig = _origin_session(cur, r)
        if not orig:
            raise ApiError(409, "CONFLICT", "원래 수업이 없습니다.")
        start = _start_dt(orig["session_date"], orig["start_time"])
        private = orig["group_class_id"] is None
        out = {
            "original": {"date": _d(orig["session_date"]), "weekday": WEEKDAYS[orig["session_date"].weekday()], "start_time": _hm(orig["start_time"]),
                         "end_time": _hm(orig["end_time"]), "court_id": orig["court_id"]},
            "candidates": [] if private else _candidates(cur, branch_id, kind, r, e, orig),
            "is_manager": is_manager(branch_id),
            "private": private,
        }
        if private:
            from services import court_service

            lo, hi = _private_window(kind, orig)
            cur.execute("SELECT name FROM ankle_breaker.staff WHERE id = %s", (orig["coach_id"],))
            coach = cur.fetchone()
            out.update({
                "coach_id": orig["coach_id"], "coach_name": coach["name"] if coach else None,
                "window": {"min": _d(lo), "max": _d(hi)},
                "companions": [{"id": x["id"], "member_name": x["member_name"]} for x in _companions(cur, r, e, "carryover_pending" if r["status"] == "carryover_pending" else "active")],
                "courts": [{"id": c["id"], "name": c["name"], "parent_id": c.get("parent_id")} for c in court_service.list_courts(branch_id, False)],
            })
        if kind == "makeup":
            out["late"] = start - kst_now() < MAKEUP_NOTICE
            out["deadline"] = iso(start - MAKEUP_NOTICE)
        else:
            out["deadline"] = _d(_add_month(orig["session_date"]))
        return out


def _move(cur, r, kind, target_id):
    cur.execute(
        """INSERT INTO ankle_breaker.enrollment_sessions (enrollment_id, session_id, seq, kind, moved_from_id)
           VALUES (%s, %s, %s, %s, %s) RETURNING id""",
        (r["enrollment_id"], target_id, r["seq"], kind, r["id"]),
    )
    cur.execute(
        "UPDATE ankle_breaker.enrollments SET end_date = GREATEST(end_date, (SELECT session_date FROM ankle_breaker.class_sessions WHERE id = %s)) WHERE id = %s",
        (target_id, r["enrollment_id"]),
    )


def _move_message(branch_id, e, trigger, orig, target_id):
    with get_db() as cur:
        cur.execute("SELECT session_date, start_time FROM ankle_breaker.class_sessions WHERE id = %s", (target_id,))
        t = cur.fetchone()
        m = member_service.get_member_row(cur, branch_id, e["member_id"])
    key = "보강일시" if trigger == "MAKEUP_CONFIRMED" else "이월일시"
    return member_service.notify(branch_id, m, trigger, {"원래일시": _when(orig["session_date"], orig["start_time"]),
                                                         key: _when(t["session_date"], t["start_time"])},
                                 automatic=False, soft=True, source=(SOURCE, e["id"]))


def makeup(branch_id, es_id, data):
    f = Form(data)
    target = f.ref("session_id", "보강 수업")
    exception = f.text("exception_reason", "예외 사유", 255)
    send = f.flag("send_message", False)
    f.check()
    with get_db() as cur:
        r, e = _es(cur, branch_id, es_id, lock=True)
        if r["status"] != "active" or r["attendance"] is not None:
            raise ApiError(409, "CONFLICT", "보강할 수 있는 회차가 아닙니다.")
        orig = _origin_session(cur, r)
        start = _start_dt(orig["session_date"], orig["start_time"])
        if start <= kst_now():
            raise ApiError(409, "CONFLICT", "이미 시작한 수업은 보강할 수 없습니다.")
        late = start - kst_now() < MAKEUP_NOTICE
        if late:
            if not exception:
                raise ApiError(409, "CONFLICT", "수업 시작 24시간 전이 지났습니다. 예외로 처리하려면 사유를 적으세요(원장・매니저).")
            if not is_manager(branch_id):
                raise ApiError(403, "FORBIDDEN", "24시간 이내 보강은 원장・매니저만 예외 처리할 수 있습니다.")
        if orig["group_class_id"] is None:
            movers, target = _private_move(cur, branch_id, "makeup", r, e, orig, data, "makeup_out")
        else:
            if not target:
                raise ApiError(400, "VALIDATION_ERROR", "입력값을 확인하세요.", {"session_id": "보강 수업을 선택하세요."})
            cur.execute("SELECT id FROM ankle_breaker.class_sessions WHERE id = %s FOR UPDATE", (target,))
            if target not in {c["id"] for c in _candidates(cur, branch_id, "makeup", r, e, orig)}:
                raise ApiError(409, "CONFLICT", "보강할 수 없는 수업입니다(정원, 연령・레벨, 기간을 확인하세요).")
            cur.execute("UPDATE ankle_breaker.enrollment_sessions SET status = 'makeup_out' WHERE id = %s", (r["id"],))
            _move(cur, r, "makeup", target)
            movers = [r]
        for x in movers:
            cur.execute(
                """INSERT INTO ankle_breaker.enrollment_changes (enrollment_session_id, change_type, is_exception, exception_reason, created_by)
                   VALUES (%s, 'makeup', %s, %s, %s)""",
                (x["id"], late, exception if late else None, _actor()),
            )
        others = _mover_enrollments(cur, branch_id, movers, e)
    sent = _move_message(branch_id, e, "MAKEUP_CONFIRMED", orig, target) if send else None
    for oe in others if send else []:
        _move_message(branch_id, oe, "MAKEUP_CONFIRMED", orig, target)
    return {"enrollment_id": e["id"], "sent": sent}


def _mover_enrollments(cur, branch_id, movers, e):
    """함께 옮긴 다른 멤버의 수강 등록(알림용)"""
    return [_get(cur, branch_id, x["enrollment_id"]) for x in movers if x["enrollment_id"] != e["id"]]


def carryover(branch_id, es_id, data):
    f = Form(data)
    reason = f.text("reason", "이월 사유", 255, required=True)
    proof = f.ref("proof_file_id", "증빙 서류", required=True)
    target = f.ref("session_id", "이월 수업")
    send = f.flag("send_message", False)
    f.check()
    proof = file_service.check_attachable(proof, "carryover_proof", branch_id)
    with get_db() as cur:
        r, e = _es(cur, branch_id, es_id, lock=True)
        if r["status"] != "active" or r["attendance"] in ATTENDED:
            raise ApiError(409, "CONFLICT", "이월할 수 있는 회차가 아닙니다.")
        orig = _origin_session(cur, r)
        if orig["session_date"] < kst_today() - timedelta(days=1):
            raise ApiError(409, "CONFLICT", "이월은 사유 발생 후 24시간 안에 신청해야 합니다.")
        private = orig["group_class_id"] is None
        has_slot = isinstance(data.get("slot"), dict) and bool(data["slot"].get("date"))
        movers = [r]
        if private and has_slot:
            movers, target = _private_move(cur, branch_id, "carryover", r, e, orig, data, "carryover_out")
        elif private:
            target = None
            movers = [r] + (_companions(cur, r, e) if data.get("move_all") else [])
            for x in movers:
                cur.execute(
                    "UPDATE ankle_breaker.enrollment_sessions SET status = 'carryover_pending', attendance = NULL, carryover_deadline = %s WHERE id = %s",
                    (_add_month(orig["session_date"]), x["id"]),
                )
            _drop_empty_private(cur, orig["id"])
        elif target:
            cur.execute("SELECT id FROM ankle_breaker.class_sessions WHERE id = %s FOR UPDATE", (target,))
            if target not in {c["id"] for c in _candidates(cur, branch_id, "carryover", r, e, orig)}:
                raise ApiError(409, "CONFLICT", "이월할 수 없는 수업입니다(같은 수업・시간, 한 달 안, 정원).")
            cur.execute("UPDATE ankle_breaker.enrollment_sessions SET status = 'carryover_out', attendance = NULL WHERE id = %s", (r["id"],))
            _move(cur, r, "carryover", target)
        else:
            cur.execute(
                "UPDATE ankle_breaker.enrollment_sessions SET status = 'carryover_pending', attendance = NULL, carryover_deadline = %s WHERE id = %s",
                (_add_month(orig["session_date"]), r["id"]),
            )
        for x in movers:
            cur.execute(
                """INSERT INTO ankle_breaker.enrollment_changes (enrollment_session_id, change_type, reason, proof_file_id, created_by)
                   VALUES (%s, 'carryover', %s, %s, %s)""",
                (x["id"], reason, proof, _actor()),
            )
        others = _mover_enrollments(cur, branch_id, movers, e)
    sent = _move_message(branch_id, e, "CARRYOVER_CONFIRMED", orig, target) if (send and target) else None
    for oe in others if (send and target) else []:
        _move_message(branch_id, oe, "CARRYOVER_CONFIRMED", orig, target)
    return {"enrollment_id": e["id"], "sent": sent}


def schedule_carryover(branch_id, es_id, data):
    """이월 대기 회차의 날짜를 정한다."""
    f = Form(data)
    target = f.ref("session_id", "이월 수업")
    send = f.flag("send_message", False)
    f.check()
    with get_db() as cur:
        r, e = _es(cur, branch_id, es_id, lock=True)
        if r["status"] != "carryover_pending":
            raise ApiError(409, "CONFLICT", "이월 대기 회차가 아닙니다.")
        if r["carryover_deadline"] and r["carryover_deadline"] < kst_today():
            raise ApiError(409, "CONFLICT", "이월 기한이 지났습니다.")
        orig = _origin_session(cur, r)
        if orig["group_class_id"] is None:
            movers, target = _private_move(cur, branch_id, "carryover", r, e, orig, data, "carryover_out", "carryover_pending")
        else:
            if not target:
                raise ApiError(400, "VALIDATION_ERROR", "입력값을 확인하세요.", {"session_id": "이월 수업을 선택하세요."})
            cur.execute("SELECT id FROM ankle_breaker.class_sessions WHERE id = %s FOR UPDATE", (target,))
            if target not in {c["id"] for c in _candidates(cur, branch_id, "carryover", r, e, orig)}:
                raise ApiError(409, "CONFLICT", "이월할 수 없는 수업입니다(같은 수업・시간, 한 달 안, 정원).")
            cur.execute("UPDATE ankle_breaker.enrollment_sessions SET status = 'carryover_out' WHERE id = %s", (r["id"],))
            _move(cur, r, "carryover", target)
            movers = [r]
        others = _mover_enrollments(cur, branch_id, movers, e)
    sent = _move_message(branch_id, e, "CARRYOVER_CONFIRMED", orig, target) if send else None
    for oe in others if send else []:
        _move_message(branch_id, oe, "CARRYOVER_CONFIRMED", orig, target)
    return {"enrollment_id": e["id"], "sent": sent}


def change_proof(branch_id, es_id):
    """이월 증빙 파일(멤버 상세에서 보기)"""
    with get_db() as cur:
        _es(cur, branch_id, es_id)
        cur.execute(
            """SELECT c.*, f.original_filename FROM ankle_breaker.enrollment_changes c LEFT JOIN ankle_breaker.files f ON f.id = c.proof_file_id
                WHERE c.enrollment_session_id = %s ORDER BY c.id""",
            (es_id,),
        )
        return [{"id": c["id"], "change_type": c["change_type"], "reason": c["reason"], "proof_file_id": c["proof_file_id"],
                 "proof_filename": c["original_filename"], "is_exception": c["is_exception"], "exception_reason": c["exception_reason"],
                 "created_at": iso(c["created_at"])} for c in cur.fetchall()]


def expire_carryovers():
    """이월 기한(원래 날짜 + 한 달)이 지난 이월 대기 회차를 소멸 처리(매일 배치)"""
    with get_db() as cur:
        cur.execute(
            "UPDATE ankle_breaker.enrollment_sessions SET status = 'expired' WHERE status = 'carryover_pending' AND carryover_deadline < %s",
            (kst_today(),),
        )
        return cur.rowcount


# ── 수입・미수금(28) ─────────────────────────────────────────────────────

def _payment_loader(cur, eid):
    cur.execute(_ENR_SELECT + " WHERE e.id = %s AND e.payer_enrollment_id IS NULL", (eid,))
    e = cur.fetchone()
    if not e:
        return None
    if not e["paid_on"] or e["status"] not in ("paid", "completed", "refunded"):
        return e["branch_id"], None
    amount = pay_amount(cur, eid)
    if amount <= 0:
        return e["branch_id"], None
    return e["branch_id"], {
        "category_code": "tuition", "tx_date": e["paid_on"], "amount": amount, "method": e["paid_method"],
        "description": f"{e['member_name']} {label(e)} 수강료"[:200], "counterparty": e["member_name"],
    }


def _refund_loader(cur, rid):
    cur.execute(
        _ENR_SELECT.replace("FROM ankle_breaker.enrollments e", "FROM ankle_breaker.refunds r JOIN ankle_breaker.enrollments e ON e.id = r.enrollment_id")
        .replace("SELECT e.*,", "SELECT e.*, r.refund_amount, r.refunded_on, r.method AS refund_method,") + " WHERE r.id = %s",
        (rid,),
    )
    r = cur.fetchone()
    if not r:
        return None
    if r["refund_amount"] <= 0:
        return r["branch_id"], None
    return r["branch_id"], {
        "category_code": "tuition_refund", "tx_date": r["refunded_on"], "amount": r["refund_amount"], "method": r["refund_method"],
        "description": f"{r['member_name']} {label(r)} 수강료 환불"[:200], "counterparty": r["member_name"],
    }


def _receivables(branches):
    today = kst_today()
    with get_db() as cur:
        cur.execute(
            _ENR_SELECT + """ WHERE e.branch_id = ANY(%s) AND e.payer_enrollment_id IS NULL AND e.status = 'waiting_payment' AND e.start_date <= %s
                              ORDER BY e.start_date""",
            (list(branches), today),
        )
        rows = cur.fetchall()
        return [{
            "key": f"enrollment:{e['id']}", "source": "수강 등록", "target": e["member_name"], "description": label(e),
            "amount": pay_amount(cur, e["id"]), "base_date": e["start_date"].isoformat(), "base_label": "첫 수업일",
            "link": "/member/members",
        } for e in rows]


finance_service.register_source("enrollment_payment", "수강 등록", "/member/members", _payment_loader,
                                "SELECT id FROM ankle_breaker.enrollments WHERE payer_enrollment_id IS NULL")
finance_service.register_source("enrollment_refund", "수강 환불", "/member/members", _refund_loader,
                                "SELECT id FROM ankle_breaker.refunds")
finance_service.RECEIVABLES = finance_service.RECEIVABLES + (_receivables,)
