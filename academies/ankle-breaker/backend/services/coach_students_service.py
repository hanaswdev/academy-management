"""수강생 (24_COACH_STUDENTS.md). 지점별, 코치마다 자기 수업만(매니저 이상은 코치를 고른다).

- 수업 카드: 그날 코치가 맡은 날짜별 수업(class_sessions.coach_id — 그룹 + 개인).
- 출석부: 그 수업의 회차(enrollment_sessions). 출석 값 present・late・absent・NULL(미체크), 지각은 출석으로 센다.
  수업 시작 30분 전부터 체크, 수업 날이 지나면 매니저 이상만 사유를 받아 바꾼다(attendance_reason).
  보강・이월로 빠진 회차는 흐리게 보여주고 체크하지 않는다.
- 레슨 기록: 회차 × 과목(lesson_records) + 그날 신체 기록(member_body_records). 과목별 현재 step은 member_subject_progress.
- 클래스 체크리스트(13) 확인: 코치별 하루 한 번(class_guideline_reads).
- unchecked(): 끝나고 2시간이 지나도록 미체크 학생이 있는 수업(운영현황 30이 쓴다).
"""
import unicodedata
from datetime import date, datetime, timedelta

from flask import g

from handler.db_handler import get_db
from handler.response_handler import ApiError, iso
from services import class_schedule_service as sched, curriculum_service, enrollment_service, member_service, pricing_service
from utils.clock import KST, now as kst_now, today as kst_today
from utils.forms import Form

OPEN_BEFORE = timedelta(minutes=30)
UNCHECKED_AFTER = timedelta(hours=2)
BODY_STALE_DAYS = 30
WEEKDAYS = "월화수목금토일"
ATTENDANCE = ("present", "late", "absent")
MOVED = {"makeup_out": "결석(보강)", "carryover_out": "결석(이월)", "carryover_pending": "결석(이월 대기)", "expired": "결석(이월 소멸)",
         "cancelled_out": "휴강(연장)", "extend_pending": "휴강(연장 대기)"}
KIND_BADGE = {"makeup": "보강", "carryover": "이월", "extended": "연장"}
MOVE_ARROW = {"makeup": "보강", "carryover": "이월", "extended": "연장"}
SOURCE = "enrollment_session"


def _nfc(v):
    return unicodedata.normalize("NFC", v) if isinstance(v, str) else v


def _hm(t):
    return t.strftime("%H:%M") if t else None


def _when(day, start):
    return f"{day.month}.{day.day}({WEEKDAYS[day.weekday()]}) {_hm(start)}"


def _me():
    return (getattr(g, "current_user", None) or {}).get("id")


def _num(v):
    return float(v) if v is not None else None


def _check_coach(branch_id, coach_id):
    """보는 코치를 정한다. 다른 코치는 매니저 이상만 볼 수 있다."""
    me = _me()
    manager = enrollment_service.is_manager(branch_id)
    if coach_id and coach_id != me and not manager:
        raise ApiError(403, "FORBIDDEN", "다른 코치의 수업은 볼 수 없습니다.")
    return coach_id or me, manager


def _session_row(cur, branch_id, sid, manager):
    r = sched._get_session(cur, branch_id, sid)
    if r["coach_id"] != _me() and not manager:
        raise ApiError(403, "FORBIDDEN", "담당 수업만 볼 수 있습니다.")
    return r


def _times(r):
    start = datetime.combine(r["session_date"], r["start_time"], KST)
    end = datetime.combine(r["session_date"], r["end_time"], KST)
    return start, end


def _check_state(r, manager, now=None):
    """출석 체크 가능 여부 (can_check, need_reason, lock_message, 막힌 이유의 HTTP 상태)"""
    now = now or kst_now()
    start, _ = _times(r)
    if r["status"] == "cancelled":
        return False, False, "휴강한 수업은 출석을 체크할 수 없습니다.", 409
    if now < start - OPEN_BEFORE:
        return False, False, f"{_hm((start - OPEN_BEFORE).time())}부터 출석을 체크할 수 있습니다.", 409
    if now.date() > r["session_date"]:
        if manager:
            return True, True, None, None
        return False, False, "수업 날이 지나 출석을 바꿀 수 없습니다. 매니저에게 요청하세요.", 403
    return True, False, None, None


# ── 미체크 (운영현황 30) ─────────────────────────────────────────────────

def unchecked(branch_id, until_dt=None, coach_id=None, since=None):
    """until_dt(기본 지금) 기준으로 끝나고 2시간이 지났는데 미체크 학생이 있는 수업.
    since(날짜, 기본 until_dt − 14일)부터. [{session_id, date, start_time, end_time, title, coach_id, coach_name, court_name, unchecked}]"""
    until_dt = until_dt or kst_now()
    if until_dt.tzinfo is None:
        until_dt = until_dt.replace(tzinfo=KST)
    limit = (until_dt - UNCHECKED_AFTER).astimezone(KST)
    since = since or (limit.date() - timedelta(days=14))
    with get_db() as cur:
        cur.execute(
            """SELECT s.id, s.session_date, s.start_time, s.end_time, s.class_kind, s.coach_id, st.name AS coach_name, c.name AS court_name,
                      gc.name AS class_name, gc.level, count(es.id) AS unchecked
                 FROM ankle_breaker.class_sessions s
                 JOIN ankle_breaker.enrollment_sessions es ON es.session_id = s.id AND es.status = 'active' AND es.attendance IS NULL
                 JOIN ankle_breaker.staff st ON st.id = s.coach_id
                 LEFT JOIN ankle_breaker.group_classes gc ON gc.id = s.group_class_id
                 LEFT JOIN ankle_breaker.courts c ON c.id = s.court_id
                WHERE s.branch_id = %(b)s AND s.status <> 'cancelled' AND s.session_date BETWEEN %(since)s AND %(day)s
                  AND (s.session_date + s.end_time) <= %(limit)s
                  AND (%(coach)s::bigint IS NULL OR s.coach_id = %(coach)s)
                GROUP BY s.id, st.name, c.name, gc.name, gc.level
                ORDER BY s.session_date, s.start_time, s.id""",
            {"b": branch_id, "since": since, "day": limit.date(), "limit": limit.replace(tzinfo=None), "coach": coach_id},
        )
        rows = cur.fetchall()
    from services import group_class_service

    return [{
        "session_id": r["id"], "date": r["session_date"].isoformat(), "start_time": _hm(r["start_time"]), "end_time": _hm(r["end_time"]),
        "title": group_class_service.short_name(r["class_name"], r["level"]) if r["class_kind"] == "group" else f"개인-{r['coach_name']}",
        "coach_id": r["coach_id"], "coach_name": r["coach_name"], "court_name": r["court_name"], "unchecked": r["unchecked"],
    } for r in rows]


# ── 하루 화면 ────────────────────────────────────────────────────────────

def _attendance_counts(cur, sids):
    if not sids:
        return {}
    cur.execute(
        """SELECT session_id, count(*) AS active, count(attendance) AS checked,
                  count(*) FILTER (WHERE attendance IN ('present', 'late')) AS attended
             FROM ankle_breaker.enrollment_sessions WHERE session_id = ANY(%s) AND status = 'active' GROUP BY session_id""",
        (list(sids),),
    )
    return {r["session_id"]: r for r in cur.fetchall()}


def _subjects_out(rows):
    return [{"subject_id": x["subject_id"], "name": x["name"], "step_id": x["step_id"], "step_name": x["step_name"]} for x in rows]


def day(branch_id, on, coach_id=None):
    coach_id, manager = _check_coach(branch_id, coach_id)
    today = kst_today()
    if on > today:
        sched.extend(branch_id, max(on, sched._horizon()))
    now = kst_now()
    with get_db() as cur:
        cur.execute(sched._SESSION_SELECT + " WHERE s.branch_id = %s AND s.session_date = %s AND s.coach_id = %s ORDER BY s.start_time, s.id",
                    (branch_id, on, coach_id))
        rows = cur.fetchall()
        sids = [r["id"] for r in rows]
        counts = enrollment_service.enrolled_counts(cur, sids)
        att = _attendance_counts(cur, sids)
        sessions = []
        for r in rows:
            out = sched._session(r, counts)
            a = att.get(r["id"]) or {"active": 0, "checked": 0, "attended": 0}
            start, end = _times(r)
            out.update({
                "subjects": _subjects_out(sched._session_subjects(cur, r)),
                "active": a["active"], "checked": a["checked"], "attended": a["attended"],
                "started": now >= start, "ended": now >= end,
                "unchecked_alert": r["status"] != "cancelled" and a["checked"] < a["active"] and now >= end + UNCHECKED_AFTER,
            })
            sessions.append(out)
        cur.execute("SELECT 1 FROM ankle_breaker.class_guideline_reads WHERE staff_id = %s AND read_on = %s", (_me(), today))
        read = cur.fetchone() is not None
    return {
        "date": on.isoformat(), "today": today.isoformat(), "coach_id": coach_id, "is_manager": manager,
        "coaches": [{"id": c["id"], "name": c["name"]} for c in pricing_service.coaches(branch_id)] if manager else [],
        "guidelines": [{"id": x["id"], "content": x["content"]} for x in curriculum_service.list_guidelines(active_only=True)],
        "guideline_read": read,
        "sessions": sessions,
        "unchecked": unchecked(branch_id, now, coach_id=coach_id),
    }


def read_guidelines():
    with get_db() as cur:
        cur.execute(
            "INSERT INTO ankle_breaker.class_guideline_reads (staff_id, read_on) VALUES (%s, %s) ON CONFLICT DO NOTHING",
            (_me(), kst_today()),
        )
    return {"read_on": kst_today().isoformat()}


# ── 출석부 ──────────────────────────────────────────────────────────────

_ROSTER_SQL = """
SELECT es.id, es.kind, es.status, es.seq, es.attendance, es.attendance_note, es.attendance_reason, es.attendance_at,
       ab.name AS attendance_by_name, e.id AS enrollment_id, e.is_trial, e.session_count, COALESCE(p.status, e.status) AS enrollment_status,
       m.id AS member_id, m.name, m.birth_date, m.phone, gd.phone AS guardian_phone, gd.name AS guardian_name, gd.relation AS guardian_relation,
       ch.kind AS child_kind, ch.session_date AS child_date, ch.start_time AS child_start,
       src.session_date AS src_date, src.start_time AS src_start,
       (SELECT count(*) FROM ankle_breaker.lesson_records lr WHERE lr.enrollment_session_id = es.id) AS record_count
  FROM ankle_breaker.enrollment_sessions es
  JOIN ankle_breaker.enrollments e ON e.id = es.enrollment_id
  LEFT JOIN ankle_breaker.enrollments p ON p.id = e.payer_enrollment_id
  JOIN ankle_breaker.members m ON m.id = e.member_id
  LEFT JOIN ankle_breaker.member_guardians gd ON gd.member_id = m.id AND gd.is_primary
  LEFT JOIN ankle_breaker.staff ab ON ab.id = es.attendance_by
  LEFT JOIN LATERAL (
      SELECT c.kind, cs.session_date, cs.start_time FROM ankle_breaker.enrollment_sessions c
        LEFT JOIN ankle_breaker.class_sessions cs ON cs.id = c.session_id
       WHERE c.moved_from_id = es.id ORDER BY c.id DESC LIMIT 1) ch ON true
  LEFT JOIN LATERAL (
      SELECT cs.session_date, cs.start_time FROM ankle_breaker.enrollment_sessions o
        JOIN ankle_breaker.class_sessions cs ON cs.id = o.session_id
       WHERE o.id = es.moved_from_id) src ON true
 WHERE es.session_id = %s AND es.status IN ('active', 'makeup_out', 'carryover_out', 'carryover_pending', 'expired', 'cancelled_out', 'extend_pending')
"""


def _student(r, body_last):
    active = r["status"] == "active"
    badges = []
    if r["is_trial"]:
        badges.append("체험")
    if r["kind"] in KIND_BADGE:
        badges.append(KIND_BADGE[r["kind"]])
    move_note = None
    if not active:
        if r["child_date"]:
            move_note = f"→ {_when(r['child_date'], r['child_start'])} {MOVE_ARROW.get(r['child_kind'], '')}".strip()
    elif r["src_date"]:
        move_note = f"← {_when(r['src_date'], r['src_start'])} " + ("휴강분" if r["kind"] == "extended" else "결석분")
    last = body_last.get(r["member_id"])
    return {
        "enrollment_session_id": r["id"], "member_id": r["member_id"], "name": r["name"], "age": member_service.age(r["birth_date"]),
        "seq": r["seq"], "session_count": r["session_count"], "kind": r["kind"], "badges": badges, "is_trial": r["is_trial"],
        "status": r["status"], "checkable": active, "moved_label": None if active else MOVED[r["status"]], "move_note": move_note,
        "waiting_payment": r["enrollment_status"] == "waiting_payment",
        "attendance": r["attendance"], "note": r["attendance_note"], "reason": r["attendance_reason"],
        "checked_at": iso(r["attendance_at"]), "checked_by": r["attendance_by_name"],
        "call_phone": r["guardian_phone"] or r["phone"], "guardian_name": r["guardian_name"], "guardian_relation": r["guardian_relation"],
        "record_count": r["record_count"],
        "body_stale": not last or (kst_today() - last).days > BODY_STALE_DAYS,
    }


def _body_last(cur, member_ids):
    if not member_ids:
        return {}
    cur.execute(
        "SELECT member_id, max(measured_on) AS last FROM ankle_breaker.member_body_records WHERE member_id = ANY(%s) GROUP BY member_id",
        (list(member_ids),),
    )
    return {r["member_id"]: r["last"] for r in cur.fetchall()}


def _roster(cur, branch_id, r, manager):
    cur.execute(_ROSTER_SQL, (r["id"],))
    rows = cur.fetchall()
    body = _body_last(cur, {x["member_id"] for x in rows})
    students = sorted((_student(x, body) for x in rows), key=lambda s: (not s["checkable"], s["name"], s["enrollment_session_id"]))
    can_check, need_reason, lock, _ = _check_state(r, manager)
    start, end = _times(r)
    now = kst_now()
    out = sched._session(r, enrollment_service.enrolled_counts(cur, [r["id"]]))
    out.update({
        "weekday_name": WEEKDAYS[r["session_date"].weekday()],
        "subjects": _subjects_out(sched._session_subjects(cur, r)),
    })
    return {
        "session": out, "students": students, "is_manager": manager,
        "can_check": can_check, "need_reason": need_reason, "lock_message": lock,
        "can_record": r["status"] != "cancelled" and now >= start, "ended": now >= end,
    }


def roster(branch_id, sid):
    manager = enrollment_service.is_manager(branch_id)
    with get_db() as cur:
        r = _session_row(cur, branch_id, sid, manager)
        return _roster(cur, branch_id, r, manager)


def set_attendance(branch_id, sid, data):
    """items: [{enrollment_session_id, attendance(present・late・absent・null), note?}], reason(지난 수업을 바꿀 때)"""
    data = data if isinstance(data, dict) else {}
    items = data.get("items")
    if not isinstance(items, list) or not items:
        raise ApiError(400, "VALIDATION_ERROR", "출석을 체크할 수강생이 없습니다.")
    manager = enrollment_service.is_manager(branch_id)
    with get_db() as cur:
        r = _session_row(cur, branch_id, sid, manager)
        can_check, need_reason, lock, status = _check_state(r, manager)
        if not can_check:
            raise ApiError(status, "FORBIDDEN" if status == 403 else "CONFLICT", lock)
        reason = _nfc(Form(data).text("reason", "수정 사유", 255))
        if need_reason and not reason:
            raise ApiError(400, "VALIDATION_ERROR", "입력값을 확인하세요.", {"reason": "지난 수업의 출석을 바꾸는 사유를 입력하세요."})
        cur.execute("SELECT id, attendance FROM ankle_breaker.enrollment_sessions WHERE session_id = %s AND status = 'active' FOR UPDATE", (sid,))
        current = {x["id"]: x["attendance"] for x in cur.fetchall()}
        newly_absent = []
        for it in items:
            if not isinstance(it, dict):
                raise ApiError(400, "VALIDATION_ERROR", "출석 값이 올바르지 않습니다.")
            es_id = it.get("enrollment_session_id")
            att = it.get("attendance")
            if att not in ATTENDANCE and att is not None:
                raise ApiError(400, "VALIDATION_ERROR", "출석 값이 올바르지 않습니다.")
            if es_id not in current:
                raise ApiError(409, "CONFLICT", "체크할 수 없는 수강생입니다(보강・이월로 옮긴 회차).")
            sets = ["attendance = %s", "attendance_at = CASE WHEN %s::text IS NULL THEN NULL ELSE now() END", "attendance_by = %s"]
            params = [att, att, _me()]
            if "note" in it:
                note = it.get("note")
                note = _nfc(note.strip()) if isinstance(note, str) else None
                if note and len(note) > 200:
                    raise ApiError(400, "VALIDATION_ERROR", "메모는 200자 이내로 입력하세요.")
                sets.append("attendance_note = %s")
                params.append(note or None)
            if need_reason:
                sets.append("attendance_reason = %s")
                params.append(reason)
            cur.execute(f"UPDATE ankle_breaker.enrollment_sessions SET {', '.join(sets)} WHERE id = %s", (*params, es_id))
            if att == "absent" and current[es_id] != "absent":
                newly_absent.append(es_id)
        out = _roster(cur, branch_id, r, manager)
    out["newly_absent"] = [s for s in out["students"] if s["enrollment_session_id"] in newly_absent]
    return out


def notify_absent(branch_id, sid, data):
    """결석 알림(ATTENDANCE_ABSENT, 선택) — 보낼지 코치가 정한다. 설정 오류는 돌려주고 출석은 그대로."""
    ids = (data or {}).get("enrollment_session_ids") if isinstance(data, dict) else None
    if not isinstance(ids, list) or not ids:
        raise ApiError(400, "VALIDATION_ERROR", "보낼 수강생을 선택하세요.")
    manager = enrollment_service.is_manager(branch_id)
    with get_db() as cur:
        r = _session_row(cur, branch_id, sid, manager)
        title = sched._session(r, {})["short_name"] if r["class_kind"] == "group" else f"개인 수업({r['coach_name']})"
        cur.execute(
            """SELECT es.id AS es_id, m.id, m.name, m.phone, gd.phone AS guardian_phone
                 FROM ankle_breaker.enrollment_sessions es
                 JOIN ankle_breaker.enrollments e ON e.id = es.enrollment_id
                 JOIN ankle_breaker.members m ON m.id = e.member_id
                 LEFT JOIN ankle_breaker.member_guardians gd ON gd.member_id = m.id AND gd.is_primary
                WHERE es.session_id = %s AND es.id = ANY(%s) AND es.attendance = 'absent'""",
            (sid, [i for i in ids if isinstance(i, int)]),
        )
        targets = cur.fetchall()
    if not targets:
        raise ApiError(409, "CONFLICT", "결석으로 체크한 수강생이 없습니다.")
    when = _when(r["session_date"], r["start_time"])
    results = []
    for t in targets:
        res = member_service.notify(branch_id, t, "ATTENDANCE_ABSENT", {"수업명": title, "일시": when},
                                    automatic=False, soft=True, source=(SOURCE, t["es_id"])) or {}
        results.append({"enrollment_session_id": t["es_id"], "name": t["name"], **res})
    sent = sum(1 for x in results if x.get("count"))
    return {"sent": sent, "results": results, "error": next((x["error"] for x in results if x.get("error")), None)}


# ── 레슨 기록 ────────────────────────────────────────────────────────────

def _es_row(cur, branch_id, es_id, manager):
    cur.execute(
        """SELECT es.id, es.status, es.session_id, es.attendance, e.member_id, e.class_kind, m.name, m.birth_date
             FROM ankle_breaker.enrollment_sessions es
             JOIN ankle_breaker.enrollments e ON e.id = es.enrollment_id
             JOIN ankle_breaker.members m ON m.id = e.member_id
            WHERE es.id = %s AND e.branch_id = %s AND es.session_id IS NOT NULL""",
        (es_id, branch_id),
    )
    x = cur.fetchone()
    if not x:
        raise ApiError(404, "NOT_FOUND", "회차를 찾을 수 없습니다.")
    return x, _session_row(cur, branch_id, x["session_id"], manager)


def _subject_catalog(cur):
    cur.execute(
        """SELECT s.id AS subject_id, s.name AS subject_name, st.id, st.seq, COALESCE(st.name, 'Step' || st.seq) AS name
             FROM ankle_breaker.curriculum_subjects s
             LEFT JOIN ankle_breaker.curriculum_steps st ON st.subject_id = s.id AND st.is_active
            WHERE s.is_active ORDER BY s.sort_order, s.id, st.seq"""
    )
    out = {}
    for r in cur.fetchall():
        subj = out.setdefault(r["subject_id"], {"id": r["subject_id"], "name": r["subject_name"], "steps": []})
        if r["id"]:
            subj["steps"].append({"id": r["id"], "seq": r["seq"], "name": r["name"]})
    return list(out.values())


def _progress_map(cur, member_id):
    cur.execute("SELECT subject_id, current_step_id FROM ankle_breaker.member_subject_progress WHERE member_id = %s", (member_id,))
    return {r["subject_id"]: r["current_step_id"] for r in cur.fetchall()}


def _body(cur, member_id, on):
    cur.execute(
        "SELECT measured_on, height_cm, weight_kg FROM ankle_breaker.member_body_records WHERE member_id = %s AND measured_on = %s",
        (member_id, on),
    )
    today_row = cur.fetchone()
    cur.execute(
        """SELECT measured_on, height_cm, weight_kg FROM ankle_breaker.member_body_records
            WHERE member_id = %s AND measured_on <= %s ORDER BY measured_on DESC LIMIT 1""",
        (member_id, max(on, kst_today())),
    )
    last = cur.fetchone()
    return today_row, last


def record(branch_id, es_id):
    manager = enrollment_service.is_manager(branch_id)
    with get_db() as cur:
        x, r = _es_row(cur, branch_id, es_id, manager)
        catalog = _subject_catalog(cur)
        progress = _progress_map(cur, x["member_id"])
        cur.execute(
            """SELECT subject_id, step_id, score, note FROM ankle_breaker.lesson_records WHERE enrollment_session_id = %s ORDER BY id""",
            (es_id,),
        )
        entries = cur.fetchall()
        is_default = not entries
        if is_default:
            first_step = {c["id"]: (c["steps"][0]["id"] if c["steps"] else None) for c in catalog}
            entries = [{
                "subject_id": s["subject_id"], "step_id": progress.get(s["subject_id"]) or s["step_id"] or first_step.get(s["subject_id"]),
                "score": None, "note": None,
            } for s in sched._session_subjects(cur, r)]
        today_row, last = _body(cur, x["member_id"], r["session_date"])
    start, _ = _times(r)
    return {
        "enrollment_session_id": es_id, "member_id": x["member_id"], "name": x["name"], "age": member_service.age(x["birth_date"]),
        "class_kind": x["class_kind"], "date": r["session_date"].isoformat(), "start_time": _hm(r["start_time"]), "end_time": _hm(r["end_time"]),
        "title": sched._session(r, {})["short_name"],
        "can_edit": x["status"] == "active" and r["status"] != "cancelled" and kst_now() >= start,
        "is_default": is_default,
        "entries": [{"subject_id": e["subject_id"], "step_id": e["step_id"], "score": e["score"], "note": e["note"]} for e in entries],
        "body": {"height_cm": _num(today_row["height_cm"]), "weight_kg": _num(today_row["weight_kg"])} if today_row else None,
        "last_body": {"measured_on": last["measured_on"].isoformat(), "height_cm": _num(last["height_cm"]), "weight_kg": _num(last["weight_kg"])} if last else None,
        "body_stale": not last or (kst_today() - last["measured_on"]).days > BODY_STALE_DAYS,
        "subjects": catalog, "progress": {str(k): v for k, v in progress.items()},
    }


def save_record(branch_id, es_id, data):
    data = data if isinstance(data, dict) else {}
    manager = enrollment_service.is_manager(branch_id)
    f = Form(data)
    height = f.decimal("height_cm", "신장", 50, 250)
    weight = f.decimal("weight_kg", "체중", 5, 200)
    f.check()
    raw = data.get("entries") or []
    if not isinstance(raw, list):
        raise ApiError(400, "VALIDATION_ERROR", "과목 기록이 올바르지 않습니다.")
    entries, errors = [], {}
    for i, it in enumerate(raw):
        ef = Form(it if isinstance(it, dict) else {})
        e = {
            "subject_id": ef.ref("subject_id", "과목", required=True), "step_id": ef.ref("step_id", "step"),
            "score": ef.integer("score", "score", 0, 100), "note": _nfc(ef.text("note", "메모", 500)),
        }
        for k, msg in ef.errors.items():
            errors[f"entries.{i}.{k}"] = msg
        entries.append(e)
    if errors:
        raise ApiError(400, "VALIDATION_ERROR", "입력값을 확인하세요.", errors)
    if len({e["subject_id"] for e in entries}) != len(entries):
        raise ApiError(400, "VALIDATION_ERROR", "같은 과목을 두 번 기록할 수 없습니다.")
    with get_db() as cur:
        x, r = _es_row(cur, branch_id, es_id, manager)
        start, _ = _times(r)
        if x["status"] != "active" or r["status"] == "cancelled":
            raise ApiError(409, "CONFLICT", "옮긴 회차・휴강한 수업은 레슨 기록을 남길 수 없습니다.")
        if kst_now() < start:
            raise ApiError(409, "CONFLICT", "수업이 시작된 뒤 작성할 수 있습니다.")
        for e in entries:
            cur.execute("SELECT 1 FROM ankle_breaker.curriculum_subjects WHERE id = %s", (e["subject_id"],))
            if not cur.fetchone():
                raise ApiError(400, "VALIDATION_ERROR", "과목을 다시 선택하세요.")
            if e["step_id"]:
                cur.execute("SELECT 1 FROM ankle_breaker.curriculum_steps WHERE id = %s AND subject_id = %s", (e["step_id"], e["subject_id"]))
                if not cur.fetchone():
                    raise ApiError(400, "VALIDATION_ERROR", "step을 다시 선택하세요.")
        cur.execute(
            "DELETE FROM ankle_breaker.lesson_records WHERE enrollment_session_id = %s AND NOT (subject_id = ANY(%s))",
            (es_id, [e["subject_id"] for e in entries]),
        )
        for e in entries:
            cur.execute(
                """INSERT INTO ankle_breaker.lesson_records
                       (branch_id, enrollment_session_id, member_id, coach_id, subject_id, step_id, score, note, lesson_date, created_by)
                   VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
                   ON CONFLICT (enrollment_session_id, subject_id) DO UPDATE
                      SET step_id = EXCLUDED.step_id, score = EXCLUDED.score, note = EXCLUDED.note, coach_id = EXCLUDED.coach_id""",
                (branch_id, es_id, x["member_id"], r["coach_id"], e["subject_id"], e["step_id"], e["score"], e["note"], r["session_date"], _me()),
            )
            if e["step_id"]:
                cur.execute(
                    """INSERT INTO ankle_breaker.member_subject_progress (member_id, subject_id, current_step_id, updated_by)
                       VALUES (%s, %s, %s, %s) ON CONFLICT DO NOTHING""",
                    (x["member_id"], e["subject_id"], e["step_id"], _me()),
                )
        if height is None and weight is None:
            cur.execute("DELETE FROM ankle_breaker.member_body_records WHERE member_id = %s AND measured_on = %s", (x["member_id"], r["session_date"]))
        else:
            cur.execute(
                """INSERT INTO ankle_breaker.member_body_records (member_id, measured_on, height_cm, weight_kg, recorded_by)
                   VALUES (%s, %s, %s, %s, %s)
                   ON CONFLICT (member_id, measured_on) DO UPDATE
                      SET height_cm = EXCLUDED.height_cm, weight_kg = EXCLUDED.weight_kg, recorded_by = EXCLUDED.recorded_by""",
                (x["member_id"], r["session_date"], height, weight, _me()),
            )
    return record(branch_id, es_id)


# ── 학생별 진도 ──────────────────────────────────────────────────────────

def _member(cur, branch_id, mid):
    cur.execute("SELECT id, name, birth_date FROM ankle_breaker.members WHERE id = %s AND branch_id = %s", (mid, branch_id))
    m = cur.fetchone()
    if not m:
        raise ApiError(404, "NOT_FOUND", "멤버를 찾을 수 없습니다.")
    return m


def progress(branch_id, mid):
    with get_db() as cur:
        m = _member(cur, branch_id, mid)
        cur.execute(
            """SELECT st.id, st.subject_id, st.seq, COALESCE(st.name, 'Step' || st.seq) AS name, st.content, st.prerequisite
                 FROM ankle_breaker.curriculum_steps st WHERE st.is_active ORDER BY st.subject_id, st.seq"""
        )
        steps = {}
        for s in cur.fetchall():
            steps.setdefault(s["subject_id"], []).append(s)
        cur.execute(
            """SELECT lr.subject_id, lr.lesson_date, lr.score, lr.note, lr.step_id, COALESCE(st.name, 'Step' || st.seq) AS step_name
                 FROM ankle_breaker.lesson_records lr LEFT JOIN ankle_breaker.curriculum_steps st ON st.id = lr.step_id
                WHERE lr.member_id = %s ORDER BY lr.lesson_date, lr.id""",
            (mid,),
        )
        records = {}
        for x in cur.fetchall():
            records.setdefault(x["subject_id"], []).append(x)
        prog = _progress_map(cur, mid)
        cur.execute("SELECT id, name FROM ankle_breaker.curriculum_subjects WHERE id = ANY(%s) ORDER BY sort_order, id",
                    (list(set(records) | set(prog)),))
        subjects = cur.fetchall()
    out = []
    for s in subjects:
        lst = steps.get(s["id"], [])
        recs = records.get(s["id"], [])
        cur_id = prog.get(s["id"]) or next((x["step_id"] for x in reversed(recs) if x["step_id"]), None)
        cur_step = next((x for x in lst if x["id"] == cur_id), None)
        nxt = next((x for x in lst if cur_step and x["seq"] > cur_step["seq"]), None) if cur_step else (lst[0] if lst else None)
        out.append({
            "subject_id": s["id"], "name": s["name"],
            "current_step": {"id": cur_step["id"], "seq": cur_step["seq"], "name": cur_step["name"]} if cur_step else None,
            "step_count": len(lst),
            "next_step": {
                "id": nxt["id"], "seq": nxt["seq"], "name": nxt["name"], "content": nxt["content"],
                "checklist": [line for line in (nxt["prerequisite"] or "").split("\n") if line.strip()],
            } if nxt else None,
            "records": [{"date": x["lesson_date"].isoformat(), "step_name": x["step_name"], "score": x["score"], "note": x["note"]} for x in recs[-20:]],
        })
    return {"member_id": m["id"], "name": m["name"], "age": member_service.age(m["birth_date"]), "subjects": out}


def set_step(branch_id, mid, data):
    f = Form(data)
    subject_id = f.ref("subject_id", "과목", required=True)
    step_id = f.ref("step_id", "step", required=True)
    f.check()
    with get_db() as cur:
        _member(cur, branch_id, mid)
        cur.execute("SELECT 1 FROM ankle_breaker.curriculum_steps WHERE id = %s AND subject_id = %s AND is_active", (step_id, subject_id))
        if not cur.fetchone():
            raise ApiError(400, "VALIDATION_ERROR", "step을 다시 선택하세요.")
        cur.execute(
            """INSERT INTO ankle_breaker.member_subject_progress (member_id, subject_id, current_step_id, updated_by)
               VALUES (%s, %s, %s, %s)
               ON CONFLICT (member_id, subject_id) DO UPDATE
                  SET current_step_id = EXCLUDED.current_step_id, updated_by = EXCLUDED.updated_by, updated_at = now()""",
            (mid, subject_id, step_id, _me()),
        )
    return progress(branch_id, mid)


# ── 멤버 상세(19) "레슨 상세 정보" ─────────────────────────────────────────

def member_lessons(mid):
    """날짜 내림차순. 그날 신체 기록을 과목 행에 붙이고, 신체 기록만 있는 날도 한 행."""
    with get_db() as cur:
        cur.execute(
            """SELECT lr.id, lr.lesson_date, lr.score, lr.note, cs.name AS subject_name, COALESCE(st.name, 'Step' || st.seq) AS step_name,
                      sf.name AS coach_name
                 FROM ankle_breaker.lesson_records lr
                 JOIN ankle_breaker.curriculum_subjects cs ON cs.id = lr.subject_id
                 LEFT JOIN ankle_breaker.curriculum_steps st ON st.id = lr.step_id
                 LEFT JOIN ankle_breaker.staff sf ON sf.id = lr.coach_id
                WHERE lr.member_id = %s ORDER BY lr.lesson_date DESC, lr.id""",
            (mid,),
        )
        lessons = cur.fetchall()
        cur.execute("SELECT measured_on, height_cm, weight_kg FROM ankle_breaker.member_body_records WHERE member_id = %s", (mid,))
        body = {r["measured_on"]: r for r in cur.fetchall()}
    rows = []
    for x in lessons:
        b = body.get(x["lesson_date"])
        rows.append({
            "id": f"l{x['id']}", "date": x["lesson_date"].isoformat(),
            "height_cm": _num(b["height_cm"]) if b else None, "weight_kg": _num(b["weight_kg"]) if b else None,
            "subject_name": x["subject_name"], "step_name": x["step_name"], "score": x["score"], "note": x["note"], "coach_name": x["coach_name"],
        })
    dates = {x["lesson_date"] for x in lessons}
    for d, b in body.items():
        if d not in dates:
            rows.append({"id": f"b{d.isoformat()}", "date": d.isoformat(), "height_cm": _num(b["height_cm"]), "weight_kg": _num(b["weight_kg"]),
                         "subject_name": None, "step_name": None, "score": None, "note": None, "coach_name": None})
    rows.sort(key=lambda r: r["date"], reverse=True)
    return rows


def parse_day(v):
    try:
        return date.fromisoformat(v) if v else kst_today()
    except ValueError:
        raise ApiError(400, "VALIDATION_ERROR", "날짜가 올바르지 않습니다.")
