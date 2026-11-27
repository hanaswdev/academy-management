"""수업시간표 (17_CLASS_SCHEDULE.md). 지점별.

- 배치(class_slots)는 매주 반복한다. 날짜별 수업(class_sessions)은 오늘부터 HORIZON_DAYS 앞까지 미리 만들고
  매일(classes-extend)과 시간표를 볼 때 늘린다. 공휴일에도 만든다(휴강은 날짜별로 처리).
- 같은 코치의 같은 시간, 같은 코트(상위・하위 코트 포함, 05), 대관 예약(10)과 겹치면 배치할 수 없다.
  대관 예약도 수업과 겹치면 저장할 수 없다(rental_service가 session_conflict를 부른다).
- 시간・요일 변경은 기존 배치를 전날로 끝내고 새 배치를 만든다. 수강생(19)이 생기면 남은 회차를 옮기는 처리를 더한다.
- 휴강: 날짜별 수업을 cancelled로(사유), CLASS_CANCELLED 메시지를 고를 수 있다. 휴강 회차 자동 연장은 수강 등록(19)을 만들 때 더한다.
- 학원일정(29): "그룹 수업"(기본 끔), "휴강"(기본 켬) 종류로 보여준다.
"""
from datetime import date, datetime, time, timedelta

from flask import g

from handler.db_handler import get_db
from handler.response_handler import ApiError, iso
from services import group_class_service, holiday_service, message_service, schedule_service
from utils.clock import today as kst_today
from utils.forms import Form

HORIZON_DAYS = 183
WEEKDAYS = "월화수목금토일"
CANCEL_REASONS = ("공휴일", "휴원", "코치 사정", "시설 문제", "기타")


def _nf(what):
    return ApiError(404, "NOT_FOUND", f"{what}을(를) 찾을 수 없습니다.")


def _hm(t):
    return t.strftime("%H:%M") if t else None


def _time(f, key, label):
    v = f.data.get(key)
    if v in (None, ""):
        f.errors[key] = f"{label}을(를) 선택하세요."
        return None
    try:
        return time.fromisoformat(str(v)[:5])
    except ValueError:
        f.errors[key] = f"{label}이(가) 올바르지 않습니다."
        return None


def _end_time(start, minutes):
    end = (datetime.combine(date.min, start) + timedelta(minutes=minutes)).time()
    if end <= start:
        raise ApiError(400, "VALIDATION_ERROR", "수업이 자정을 넘을 수 없습니다.", {"start_time": "수업이 자정을 넘을 수 없습니다."})
    return end


def _day_text(d):
    return f"{d.isoformat()}({WEEKDAYS[d.weekday()]})"


def _horizon():
    return kst_today() + timedelta(days=HORIZON_DAYS)


# ── 학생 수 (수강 등록 19가 생기면 채운다) ─────────────────────────────

def _enrolled_counts(cur, session_ids):
    """날짜별 수업의 현재 인원(보강・이월・체험 포함, 19 enrollment_sessions)"""
    from services import enrollment_service

    return enrollment_service.enrolled_counts(cur, session_ids)


def _students(cur, session_id):
    from services import enrollment_service

    return enrollment_service.students(cur, session_id)


def _slot_has_students(cur, slot_id, after=None):
    from services import enrollment_service

    return enrollment_service.slot_has_students(cur, slot_id, after)


# ── 설정 ────────────────────────────────────────────────────────────────

def get_settings(branch_id):
    with get_db() as cur:
        cur.execute("SELECT view_start, view_end FROM ankle_breaker.class_schedule_settings WHERE branch_id = %s", (branch_id,))
        r = cur.fetchone()
    return {"view_start": _hm(r["view_start"]) if r else "09:00", "view_end": _hm(r["view_end"]) if r else "23:00"}


def update_settings(branch_id, data):
    f = Form(data)
    start, end = _time(f, "view_start", "시작 시각"), _time(f, "view_end", "종료 시각")
    if start and end and end <= start:
        f.errors["view_end"] = "시작 시각보다 늦어야 합니다."
    f.check()
    with get_db() as cur:
        cur.execute(
            """INSERT INTO ankle_breaker.class_schedule_settings (branch_id, view_start, view_end) VALUES (%s, %s, %s)
               ON CONFLICT (branch_id) DO UPDATE SET view_start = EXCLUDED.view_start, view_end = EXCLUDED.view_end""",
            (branch_id, start, end),
        )
    return get_settings(branch_id)


# ── 겹침 검사 ───────────────────────────────────────────────────────────

def related_courts(cur, court_id):
    """충돌 규칙(05): 자신, 상위 코트, 하위 코트"""
    cur.execute(
        """SELECT id FROM ankle_breaker.courts
            WHERE id = %(c)s OR id = (SELECT parent_id FROM ankle_breaker.courts WHERE id = %(c)s) OR parent_id = %(c)s""",
        {"c": court_id},
    )
    return [r["id"] for r in cur.fetchall()]


def session_conflict(cur, branch_id, day, start, end, court_id=None, coach_id=None, exclude_slot_id=None, exclude_session_id=None):
    """그 시간에 겹치는 날짜별 수업(휴강 제외)이 있으면 설명 글, 없으면 None."""
    courts = related_courts(cur, court_id) if court_id else []
    cur.execute(
        """SELECT s.session_date, s.start_time, s.end_time, s.coach_id, s.court_id, s.class_kind,
                  gc.name, gc.level, st.name AS coach_name, c.name AS court_name
             FROM ankle_breaker.class_sessions s
             JOIN ankle_breaker.staff st ON st.id = s.coach_id
             LEFT JOIN ankle_breaker.group_classes gc ON gc.id = s.group_class_id
             LEFT JOIN ankle_breaker.courts c ON c.id = s.court_id
            WHERE s.branch_id = %(b)s AND s.session_date = %(d)s AND s.status <> 'cancelled'
              AND s.start_time < %(e)s AND s.end_time > %(s)s
              AND (s.court_id = ANY(%(courts)s) OR s.coach_id = %(coach)s)
              AND (%(xslot)s::bigint IS NULL OR s.slot_id IS DISTINCT FROM %(xslot)s)
              AND (%(xs)s::bigint IS NULL OR s.id <> %(xs)s)
            ORDER BY s.start_time LIMIT 1""",
        {"b": branch_id, "d": day, "s": start, "e": end, "courts": courts, "coach": coach_id, "xslot": exclude_slot_id, "xs": exclude_session_id},
    )
    r = cur.fetchone()
    if not r:
        return None
    what = group_class_service.title(r["name"], r["level"], r["coach_name"]) if r["class_kind"] == "group" else f"개인 수업({r['coach_name']})"
    why = "같은 코치" if coach_id and r["coach_id"] == coach_id else f"{r['court_name']} 코트"
    return f"{_day_text(day)} {_hm(r['start_time'])}~{_hm(r['end_time'])} {what}와(과) {why}가 겹칩니다."


def _rental_conflict(cur, branch_id, day, start, end, court_id):
    cur.execute(
        """SELECT r.reservee_name, r.start_time, r.end_time, c.name AS court_name
             FROM ankle_breaker.rental_reservations r JOIN ankle_breaker.courts c ON c.id = r.court_id
            WHERE r.branch_id = %s AND r.rental_date = %s AND r.status <> 'cancelled' AND r.court_id = ANY(%s)
              AND r.start_time < %s AND r.end_time > %s
            LIMIT 1""",
        (branch_id, day, related_courts(cur, court_id), end, start),
    )
    r = cur.fetchone()
    if not r:
        return None
    return f"{_day_text(day)} {_hm(r['start_time'])}~{_hm(r['end_time'])} {r['court_name']} 대관 예약({r['reservee_name']})과 겹칩니다."


def _slot_dates(weekday, start_date, end_date, until):
    """start_date ~ min(end_date, until) 중 그 요일(1 월 ~ 7 일)"""
    last = min(end_date, until) if end_date else until
    d = start_date + timedelta(days=(weekday - start_date.isoweekday()) % 7)
    while d <= last:
        yield d
        d += timedelta(days=7)


def _check_slot(cur, branch_id, weekday, start, end, court_id, coach_id, start_date, end_date, exclude_slot_id=None):
    for d in _slot_dates(weekday, start_date, end_date, _horizon()):
        msg = session_conflict(cur, branch_id, d, start, end, court_id, coach_id, exclude_slot_id=exclude_slot_id) or _rental_conflict(
            cur, branch_id, d, start, end, court_id)
        if msg:
            raise ApiError(409, "CONFLICT", "겹치는 일정이 있어 배치할 수 없습니다.", {"start_time": msg})


# ── 날짜별 수업 만들기 ──────────────────────────────────────────────────

def _generate(cur, slot, until):
    """배치의 날짜별 수업을 until까지 만든다(이미 있는 날짜는 그대로)."""
    cur.execute("SELECT coach_id, duration_min FROM ankle_breaker.group_classes WHERE id = %s", (slot["group_class_id"],))
    gc = cur.fetchone()
    begin = max(slot["start_date"], slot["generated_until"] + timedelta(days=1)) if slot["generated_until"] else slot["start_date"]
    last = min(slot["end_date"], until) if slot["end_date"] else until
    if begin > last:
        return 0
    end = _end_time(slot["start_time"], gc["duration_min"])
    n = 0
    for d in _slot_dates(slot["weekday"], begin, slot["end_date"], until):
        cur.execute(
            """INSERT INTO ankle_breaker.class_sessions
                   (branch_id, class_kind, slot_id, group_class_id, coach_id, court_id, session_date, start_time, end_time)
               VALUES (%s, 'group', %s, %s, %s, %s, %s, %s, %s)
               ON CONFLICT (slot_id, session_date) DO NOTHING""",
            (slot["branch_id"], slot["id"], slot["group_class_id"], gc["coach_id"], slot["court_id"], d, slot["start_time"], end),
        )
        n += cur.rowcount
    cur.execute("UPDATE ankle_breaker.class_slots SET generated_until = %s WHERE id = %s", (last, slot["id"]))
    return n


def extend(branch_id=None, until=None):
    """배치마다 until(기본 오늘 + HORIZON_DAYS)까지 날짜별 수업을 만든다. 만든 수를 돌려준다."""
    until = until or _horizon()
    with get_db() as cur:
        cur.execute(
            """SELECT * FROM ankle_breaker.class_slots
                WHERE (%s::bigint IS NULL OR branch_id = %s) AND (generated_until IS NULL OR generated_until < %s)
                  AND (end_date IS NULL OR generated_until IS NULL OR generated_until < end_date)""",
            (branch_id, branch_id, until),
        )
        return sum(_generate(cur, s, until) for s in cur.fetchall())


def apply_class_change(cur, branch_id, class_id, coach_id, duration_min):
    """그룹 수업의 코치・수업 시간이 바뀌면 오늘 이후 날짜별 수업에 반영한다. 겹치면 ApiError(저장 전체 취소)."""
    cur.execute(
        """SELECT id, session_date, start_time, court_id FROM ankle_breaker.class_sessions
            WHERE group_class_id = %s AND session_date >= %s AND status <> 'cancelled' ORDER BY session_date""",
        (class_id, kst_today()),
    )
    for s in cur.fetchall():
        end = _end_time(s["start_time"], duration_min)
        msg = session_conflict(cur, branch_id, s["session_date"], s["start_time"], end, s["court_id"], coach_id, exclude_session_id=s["id"]) \
            or _rental_conflict(cur, branch_id, s["session_date"], s["start_time"], end, s["court_id"])
        if msg:
            raise ApiError(409, "CONFLICT", "바꾼 코치・수업 시간이 다른 일정과 겹칩니다.", {"coach_id": msg})
        cur.execute("UPDATE ankle_breaker.class_sessions SET coach_id = %s, end_time = %s WHERE id = %s", (coach_id, end, s["id"]))


# ── 배치 ────────────────────────────────────────────────────────────────

def _get_slot(cur, branch_id, slot_id):
    cur.execute("SELECT * FROM ankle_breaker.class_slots WHERE id = %s AND branch_id = %s", (slot_id, branch_id))
    r = cur.fetchone()
    if not r:
        raise _nf("배치")
    return r


def _slot_values(cur, branch_id, data, need_class=True):
    f = Form(data)
    v = {
        "group_class_id": f.ref("group_class_id", "그룹 수업", required=need_class) if need_class else None,
        "weekday": f.integer("weekday", "요일", lo=1, hi=7, required=True),
        "start_time": _time(f, "start_time", "시작 시간"),
        "court_id": f.ref("court_id", "코트", required=True),
        "start_date": f.day("start_date", "시작일", required=need_class),
        "end_date": f.day("end_date", "종료일"),
    }
    if v["start_date"] and v["end_date"] and v["end_date"] < v["start_date"]:
        f.errors["end_date"] = "시작일보다 늦어야 합니다."
    if v["start_time"] and v["start_time"].minute % 5:
        f.errors["start_time"] = "5분 단위로 선택하세요."
    f.check()
    cur.execute("SELECT id FROM ankle_breaker.courts WHERE id = %s AND branch_id = %s AND is_active", (v["court_id"], branch_id))
    if not cur.fetchone():
        raise ApiError(400, "VALIDATION_ERROR", "코트를 선택하세요.", {"court_id": "코트를 선택하세요."})
    return v


def create_slot(branch_id, data):
    with get_db() as cur:
        v = _slot_values(cur, branch_id, data)
        gc = group_class_service.get_class(branch_id, v["group_class_id"], cur)
        if not gc["is_active"]:
            raise ApiError(400, "VALIDATION_ERROR", "사용 중인 그룹 수업을 선택하세요.", {"group_class_id": "비활성 수업입니다."})
        if v["start_date"] < kst_today():
            raise ApiError(400, "VALIDATION_ERROR", "시작일은 오늘 이후로 선택하세요.", {"start_date": "오늘 이후로 선택하세요."})
        end = _end_time(v["start_time"], gc["duration_min"])
        if not next(_slot_dates(v["weekday"], v["start_date"], v["end_date"], date.max), None):
            raise ApiError(400, "VALIDATION_ERROR", "기간 안에 그 요일이 없습니다.", {"end_date": "기간 안에 그 요일이 없습니다."})
        _check_slot(cur, branch_id, v["weekday"], v["start_time"], end, v["court_id"], gc["coach_id"], v["start_date"], v["end_date"])
        cur.execute(
            """INSERT INTO ankle_breaker.class_slots (branch_id, group_class_id, weekday, start_time, court_id, start_date, end_date, created_by)
               VALUES (%s, %s, %s, %s, %s, %s, %s, %s) RETURNING *""",
            (branch_id, gc["id"], v["weekday"], v["start_time"], v["court_id"], v["start_date"], v["end_date"],
             (getattr(g, "current_user", None) or {}).get("id")),
        )
        slot = cur.fetchone()
        _generate(cur, slot, _horizon())
    return get_slot(branch_id, slot["id"])


def get_slot(branch_id, slot_id):
    with get_db() as cur:
        s = _get_slot(cur, branch_id, slot_id)
        cur.execute("SELECT name FROM ankle_breaker.courts WHERE id = %s", (s["court_id"],))
        court = cur.fetchone()
        cur.execute("SELECT min(session_date) AS first, max(session_date) AS last, count(*) AS n FROM ankle_breaker.class_sessions WHERE slot_id = %s", (slot_id,))
        st = cur.fetchone()
    return {
        "id": s["id"], "group_class_id": s["group_class_id"], "weekday": s["weekday"], "weekday_name": WEEKDAYS[s["weekday"] - 1],
        "start_time": _hm(s["start_time"]), "court_id": s["court_id"], "court_name": court["name"] if court else None,
        "start_date": s["start_date"].isoformat(), "end_date": s["end_date"].isoformat() if s["end_date"] else None,
        "first_session": st["first"].isoformat() if st["first"] else None, "last_session": st["last"].isoformat() if st["last"] else None,
        "session_count": st["n"],
    }


def _close_slot(cur, slot, end_date):
    """end_date 뒤의 날짜별 수업을 지우고 배치를 끝낸다. end_date가 시작일 전이면 배치를 지운다."""
    if _slot_has_students(cur, slot["id"], after=end_date):
        raise ApiError(409, "CONFLICT", "끝낼 날짜 뒤에 수강생이 있는 수업이 있습니다. 수강생 회차를 먼저 옮기세요.")
    cur.execute("DELETE FROM ankle_breaker.class_sessions WHERE slot_id = %s AND session_date > %s", (slot["id"], end_date))
    if end_date < slot["start_date"]:
        cur.execute("DELETE FROM ankle_breaker.class_slots WHERE id = %s", (slot["id"],))
        return None
    cur.execute(
        "UPDATE ankle_breaker.class_slots SET end_date = %s, generated_until = LEAST(COALESCE(generated_until, %s), %s) WHERE id = %s",
        (end_date, end_date, end_date, slot["id"]),
    )
    return slot["id"]


def end_slot(branch_id, slot_id, data):
    """배치 종료: end_date(포함)까지만 수업하고 반복을 끝낸다."""
    f = Form(data)
    end_date = f.day("end_date", "마지막 수업일", required=True)
    f.check()
    if end_date < kst_today() - timedelta(days=1):
        raise ApiError(400, "VALIDATION_ERROR", "지난 날짜로는 끝낼 수 없습니다.", {"end_date": "어제 이후 날짜를 선택하세요."})
    with get_db() as cur:
        slot = _get_slot(cur, branch_id, slot_id)
        if slot["end_date"] and end_date > slot["end_date"]:
            raise ApiError(400, "VALIDATION_ERROR", "지금 종료일보다 늦게 끝낼 수 없습니다.", {"end_date": "지금 종료일보다 앞이어야 합니다."})
        kept = _close_slot(cur, slot, end_date)
    return get_slot(branch_id, kept) if kept else {"id": slot_id, "deleted": True}


def change_slot(branch_id, slot_id, data):
    """시간・요일・코트 변경: from_date 전날로 기존 배치를 끝내고 from_date부터 새 배치를 만든다."""
    with get_db() as cur:
        slot = _get_slot(cur, branch_id, slot_id)
        v = _slot_values(cur, branch_id, data, need_class=False)
        f = Form(data)
        from_date = f.day("from_date", "변경 시작일", required=True)
        f.check()
        if from_date < kst_today():
            raise ApiError(400, "VALIDATION_ERROR", "변경 시작일은 오늘 이후로 선택하세요.", {"from_date": "오늘 이후로 선택하세요."})
        if slot["end_date"] and from_date > slot["end_date"]:
            raise ApiError(400, "VALIDATION_ERROR", "배치가 끝난 뒤입니다.", {"from_date": f"{slot['end_date'].isoformat()} 이전으로 선택하세요."})
        gc = group_class_service.get_class(branch_id, slot["group_class_id"], cur)
        old_end = slot["end_date"]
        _close_slot(cur, slot, from_date - timedelta(days=1))
        end = _end_time(v["start_time"], gc["duration_min"])
        _check_slot(cur, branch_id, v["weekday"], v["start_time"], end, v["court_id"], gc["coach_id"], from_date, old_end)
        cur.execute(
            """INSERT INTO ankle_breaker.class_slots (branch_id, group_class_id, weekday, start_time, court_id, start_date, end_date, created_by)
               VALUES (%s, %s, %s, %s, %s, %s, %s, %s) RETURNING *""",
            (branch_id, gc["id"], v["weekday"], v["start_time"], v["court_id"], from_date, old_end, (getattr(g, "current_user", None) or {}).get("id")),
        )
        new = cur.fetchone()
        _generate(cur, new, _horizon())
    return get_slot(branch_id, new["id"])


def delete_slot(branch_id, slot_id):
    """수강생이 한 번도 없었던 배치만 지운다(날짜별 수업도 함께)."""
    with get_db() as cur:
        _get_slot(cur, branch_id, slot_id)
        if _slot_has_students(cur, slot_id):
            raise ApiError(409, "CONFLICT", "수강생이 있었던 배치는 삭제할 수 없습니다. 배치 종료를 쓰세요.")
        cur.execute("DELETE FROM ankle_breaker.class_slots WHERE id = %s", (slot_id,))
    return {"id": slot_id}


# ── 시간표 조회 ─────────────────────────────────────────────────────────

_SESSION_SELECT = """
SELECT s.*, gc.name AS class_name, gc.level, gc.class_type, gc.duration_min, gc.age_min, gc.age_max,
       COALESCE(gc.capacity, (SELECT e.students_per_coach FROM ankle_breaker.enrollment_sessions es
                                JOIN ankle_breaker.enrollments e ON e.id = es.enrollment_id
                               WHERE es.session_id = s.id ORDER BY es.id LIMIT 1)) AS capacity,
       st.name AS coach_name, st.color AS coach_color, c.name AS court_name, sl.weekday, sl.start_date AS slot_start, sl.end_date AS slot_end
  FROM ankle_breaker.class_sessions s
  JOIN ankle_breaker.staff st ON st.id = s.coach_id
  LEFT JOIN ankle_breaker.group_classes gc ON gc.id = s.group_class_id
  LEFT JOIN ankle_breaker.courts c ON c.id = s.court_id
  LEFT JOIN ankle_breaker.class_slots sl ON sl.id = s.slot_id
"""


def _session(r, counts):
    group = r["class_kind"] == "group"
    return {
        "id": r["id"], "date": r["session_date"].isoformat(), "start_time": _hm(r["start_time"]), "end_time": _hm(r["end_time"]),
        "class_kind": r["class_kind"], "class_type": r["class_type"] if group else "private",
        "group_class_id": r["group_class_id"], "slot_id": r["slot_id"],
        "title": group_class_service.title(r["class_name"], r["level"], r["coach_name"]) if group else f"개인 수업 {r['coach_name']}",
        "short_name": group_class_service.short_name(r["class_name"], r["level"]) if group else "개인 수업",
        "label": " ".join(x for x in (r["class_name"], group_class_service.LEVELS.get(r["level"]) if r["level"] else None) if x) if group else (f"개인 {r['capacity']}:1" if r["capacity"] else "개인 수업"),
        "coach_id": r["coach_id"], "coach_name": r["coach_name"], "coach_color": r["coach_color"],
        "court_id": r["court_id"], "court_name": r["court_name"],
        "status": r["status"], "cancel_reason": r["cancel_reason"],
        "enrolled": counts.get(r["id"], 0), "capacity": r["capacity"],
    }


def week(branch_id, start, end, coach_ids=None, kind=None, court_id=None):
    if (end - start).days > 41:
        raise ApiError(400, "VALIDATION_ERROR", "기간은 6주 이내로 선택하세요.")
    if end > kst_today():
        extend(branch_id, max(end, _horizon()))
    with get_db() as cur:
        sql = _SESSION_SELECT + " WHERE s.branch_id = %(b)s AND s.session_date BETWEEN %(s)s AND %(e)s"
        p = {"b": branch_id, "s": start, "e": end}
        if coach_ids:
            sql += " AND s.coach_id = ANY(%(coaches)s)"
            p["coaches"] = coach_ids
        if kind == "private":
            sql += " AND s.class_kind = 'private'"
        elif kind in ("hobby", "advanced"):
            sql += " AND gc.class_type = %(kind)s"
            p["kind"] = kind
        if court_id:
            sql += " AND s.court_id = ANY(%(courts)s)"
            p["courts"] = related_courts(cur, court_id)
        cur.execute(sql + " ORDER BY s.session_date, s.start_time, s.id", p)
        rows = cur.fetchall()
        counts = _enrolled_counts(cur, [r["id"] for r in rows])
    from services import pricing_service

    return {
        "sessions": [_session(r, counts) for r in rows],
        "holidays": holiday_service.between(start, end),
        "settings": get_settings(branch_id),
        "coaches": pricing_service.coaches(branch_id),
        "today": kst_today().isoformat(),
    }


def _get_session(cur, branch_id, sid):
    cur.execute(_SESSION_SELECT + " WHERE s.id = %s AND s.branch_id = %s", (sid, branch_id))
    r = cur.fetchone()
    if not r:
        raise _nf("수업")
    return r


def _session_subjects(cur, r):
    if r["subjects_set"]:
        cur.execute(
            """SELECT x.subject_id, cs.name, x.step_id, st.seq AS step_seq, COALESCE(st.name, 'Step' || st.seq) AS step_name
                 FROM ankle_breaker.class_session_subjects x
                 JOIN ankle_breaker.curriculum_subjects cs ON cs.id = x.subject_id
                 LEFT JOIN ankle_breaker.curriculum_steps st ON st.id = x.step_id
                WHERE x.session_id = %s ORDER BY x.sort_order""",
            (r["id"],),
        )
    else:
        cur.execute(
            """SELECT x.subject_id, cs.name, NULL::bigint AS step_id, NULL::int AS step_seq, NULL AS step_name
                 FROM ankle_breaker.group_class_subjects x JOIN ankle_breaker.curriculum_subjects cs ON cs.id = x.subject_id
                WHERE x.group_class_id = %s ORDER BY x.sort_order""",
            (r["group_class_id"],),
        )
    return cur.fetchall()


def get_session(branch_id, sid):
    with get_db() as cur:
        r = _get_session(cur, branch_id, sid)
        out = _session(r, _enrolled_counts(cur, [sid]))
        out.update({
            "weekday_name": WEEKDAYS[r["session_date"].weekday()],
            "duration_min": int((datetime.combine(date.min, r["end_time"]) - datetime.combine(date.min, r["start_time"])).seconds / 60),
            "class_name": r["class_name"], "level": r["level"],
            "level_name": group_class_service.LEVELS.get(r["level"]) if r["level"] else None,
            "age_text": group_class_service.age_text(r["age_min"], r["age_max"]) if r["class_kind"] == "group" else None,
            "subjects": _session_subjects(cur, r), "subjects_set": r["subjects_set"],
            "students": _students(cur, sid),
            "cancelled_at": iso(r["cancelled_at"]),
            "slot": {"id": r["slot_id"], "weekday": r["weekday"], "start_date": r["slot_start"].isoformat() if r["slot_start"] else None,
                     "end_date": r["slot_end"].isoformat() if r["slot_end"] else None} if r["slot_id"] else None,
            "past": r["session_date"] < kst_today(),
        })
    return out


def set_session_subjects(branch_id, sid, data):
    """그날 수업할 과목・step. items가 비면 그룹 수업의 기본 과목으로 되돌린다(reset=true)."""
    items = data.get("items") if isinstance(data, dict) else None
    reset = bool(data.get("reset")) if isinstance(data, dict) else False
    if not reset and (not isinstance(items, list) or len(items) > 30):
        raise ApiError(400, "VALIDATION_ERROR", "과목을 확인하세요.")
    with get_db() as cur:
        r = _get_session(cur, branch_id, sid)
        cur.execute("DELETE FROM ankle_breaker.class_session_subjects WHERE session_id = %s", (sid,))
        if reset:
            cur.execute("UPDATE ankle_breaker.class_sessions SET subjects_set = false WHERE id = %s", (sid,))
        else:
            seen = set()
            for n, it in enumerate(items, 1):
                subject_id = it.get("subject_id") if isinstance(it, dict) else None
                step_id = it.get("step_id") if isinstance(it, dict) else None
                if not isinstance(subject_id, int) or subject_id in seen:
                    raise ApiError(400, "VALIDATION_ERROR", "과목을 확인하세요.")
                seen.add(subject_id)
                cur.execute("SELECT is_team_training FROM ankle_breaker.curriculum_subjects WHERE id = %s", (subject_id,))
                subj = cur.fetchone()
                if not subj:
                    raise ApiError(400, "VALIDATION_ERROR", "과목을 확인하세요.")
                if subj["is_team_training"] and r["class_type"] != "advanced":
                    raise ApiError(400, "VALIDATION_ERROR", "team 훈련 과목은 advanced(team) 수업에서만 고를 수 있습니다.")
                if step_id is not None:
                    cur.execute("SELECT 1 FROM ankle_breaker.curriculum_steps WHERE id = %s AND subject_id = %s", (step_id, subject_id))
                    if not cur.fetchone():
                        raise ApiError(400, "VALIDATION_ERROR", "step을 확인하세요.")
                cur.execute(
                    "INSERT INTO ankle_breaker.class_session_subjects (session_id, subject_id, step_id, sort_order) VALUES (%s, %s, %s, %s)",
                    (sid, subject_id, step_id, n),
                )
            cur.execute("UPDATE ankle_breaker.class_sessions SET subjects_set = true WHERE id = %s", (sid,))
    return get_session(branch_id, sid)


# ── 휴강 ────────────────────────────────────────────────────────────────

def _cancel_recipients(cur, sid):
    """휴강 안내 받을 사람(수강생, 연락처 없으면 보호자)"""
    from services import enrollment_service

    return enrollment_service.cancel_recipients(cur, sid)


def cancel_session(branch_id, sid, data):
    f = Form(data)
    reason = f.text("reason", "휴강 사유", 255, required=True)
    send = f.flag("send_message", False)
    f.check()
    with get_db() as cur:
        r = _get_session(cur, branch_id, sid)
        if r["status"] == "cancelled":
            raise ApiError(409, "CONFLICT", "이미 휴강한 수업입니다.")
        if r["session_date"] < kst_today():
            raise ApiError(409, "CONFLICT", "지난 수업은 휴강 처리할 수 없습니다.")
        cur.execute(
            """UPDATE ankle_breaker.class_sessions SET status = 'cancelled', cancel_reason = %s, cancelled_at = now(), cancelled_by = %s
                WHERE id = %s""",
            (reason, (getattr(g, "current_user", None) or {}).get("id"), sid),
        )
        recipients = _cancel_recipients(cur, sid) if send else []
        from services import enrollment_service

        enrollment_service.on_session_cancelled(cur, sid)
    result = {"session": get_session(branch_id, sid), "sent": 0}
    if recipients:
        s = result["session"]
        when = f"{s['date']}({s['weekday_name']}) {s['start_time']}"
        for rc in recipients:
            rc["variables"] = {**(rc.get("variables") or {}), "수업명": s["short_name"], "일시": when, "사유": reason}
        logs = message_service.send("CLASS_CANCELLED", branch_id, recipients, source_type="class_session", source_id=sid)
        result["sent"] = len(logs or [])
    return result


def restore_session(branch_id, sid):
    """휴강 되돌리기(그 시간에 다른 일정이 생겼으면 되돌릴 수 없다)."""
    with get_db() as cur:
        r = _get_session(cur, branch_id, sid)
        if r["status"] != "cancelled":
            raise ApiError(409, "CONFLICT", "휴강한 수업이 아닙니다.")
        msg = session_conflict(cur, branch_id, r["session_date"], r["start_time"], r["end_time"], r["court_id"], r["coach_id"], exclude_session_id=sid) \
            or (_rental_conflict(cur, branch_id, r["session_date"], r["start_time"], r["end_time"], r["court_id"]) if r["court_id"] else None)
        if msg:
            raise ApiError(409, "CONFLICT", f"되돌릴 수 없습니다. {msg}")
        cur.execute("UPDATE ankle_breaker.class_sessions SET status = 'scheduled', cancel_reason = NULL, cancelled_at = NULL, cancelled_by = NULL WHERE id = %s", (sid,))
        from services import enrollment_service

        enrollment_service.on_session_restored(cur, sid)
    return get_session(branch_id, sid)


def cancel_preview(branch_id, sid):
    """휴강 창: 안내 받을 사람 수"""
    with get_db() as cur:
        _get_session(cur, branch_id, sid)
        return {"recipients": len(_cancel_recipients(cur, sid))}


# ── 학원일정(29) 원천 ────────────────────────────────────────────────────

def _schedule_items(kind):
    def load(branch_id, start, end, _kinds):
        with get_db() as cur:
            cur.execute(
                _SESSION_SELECT + " WHERE s.branch_id = %s AND s.session_date BETWEEN %s AND %s AND s.status " + ("<> 'cancelled'" if kind == "class" else "= 'cancelled'")
                + " ORDER BY s.session_date, s.start_time",
                (branch_id, start, end),
            )
            rows = cur.fetchall()
        out = []
        for r in rows:
            s = _session(r, {})
            details = [{"label": "코치", "value": s["coach_name"]}, {"label": "코트", "value": s["court_name"] or "-"}]
            if kind == "class_cancelled":
                details.append({"label": "휴강 사유", "value": r["cancel_reason"] or "-"})
            out.append({
                "key": f"{kind}:{r['id']}", "kind": kind,
                "title": s["title"], "sub": "휴강" + (f" · {r['cancel_reason']}" if r["cancel_reason"] else "") if kind == "class_cancelled" else s["short_name"],
                "start_date": s["date"], "end_date": s["date"], "start_time": s["start_time"], "end_time": s["end_time"],
                "all_day": False, "source_type": "class_session", "source_id": r["id"], "occurrence_date": s["date"],
                "link": "/class/schedule", "editable": False, "tentative": False, "details": details,
            })
        return out

    return load


schedule_service.register_kind(10, "class", "그룹 수업", False, _schedule_items("class"))
schedule_service.register_kind(12, "class_cancelled", "휴강", True, _schedule_items("class_cancelled"))
