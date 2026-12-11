"""코치 일정 (23_COACH_SCHEDULE.md).

- 로그인한 코치 본인의 일정을 한 캘린더에 모은다: 그룹 수업・개인 레슨(class_sessions.coach_id), 대회・시합(competition_staff),
  셔틀 운행(shuttle_service.coach_runs — 모듈이 있을 때만), 현장 홍보(brochure_street_staff), 대상이 코치인 학원 일정(29),
  개인 일정(coach_schedules, 여기서 등록).
- 지점: 현재 지점. "전 지점 보기"는 코치의 소속 지점(내가 접근할 수 있는 지점 안) 모두.
- 매니저 이상(enrollment_service.is_manager)은 다른 코치를 골라 본다. 다른 코치의 개인 일정은 원장만 고친다.
- 개인 일정: available(레슨 가능) / unavailable(불가・휴무) / etc. 레슨 가능은 잡힌 수업・레슨과 불가 시간을 빼고 보여준다.
- 개인 레슨 등록(19): check_slot — 불가 시간은 막고(blocked), 레슨 가능 시간 밖이면 경고(warning)만(2026-11-27 결정).
- 휴무는 학원일정(29)의 "코치 휴무"로 보인다. 휴무에 담당 수업이 있으면 저장 응답과 이 화면에서 경고한다.
"""
import importlib
import logging
import unicodedata
from datetime import date, time, timedelta

from flask import g

from handler.db_handler import get_db
from handler.response_handler import ApiError, iso
from services import schedule_service
from services.menu_service import is_owner
from utils.clock import today as kst_today
from utils.forms import Form

log = logging.getLogger(__name__)

TYPES = {"available": "레슨 가능", "unavailable": "불가・휴무", "etc": "기타"}
TYPE_TITLES = {"available": "레슨 가능", "unavailable": "휴무", "etc": "기타 일정"}
WEEKDAYS = "월화수목금토일"
MAX_RANGE_DAYS = 62
MAX_PLAIN_DAYS = 366
CONFLICT_DAYS = 183
MIN_FREE_MIN = 10
KINDS = [
    # key, 이름, 기본 표시
    ("class", "그룹 수업", True),
    ("lesson", "개인 레슨", True),
    ("competition", "대회・시합", True),
    ("shuttle", "셔틀 운행", True),
    ("street", "현장 홍보", True),
    ("academy", "학원 일정", True),
    ("personal", "개인 일정", True),
]
SHUTTLE_ROLES = {"driver": "운전", "assistant": "동승", "rider": "동승", "companion": "동승"}


def _nfc(v):
    return unicodedata.normalize("NFC", v) if isinstance(v, str) else v


def _d(v):
    return v.isoformat() if v else None


def _hm(t):
    return t.strftime("%H:%M") if t else None


def _min(t):
    return t.hour * 60 + t.minute


def _mtext(m):
    return f"{m // 60:02d}:{m % 60:02d}"


def _day_text(d):
    return f"{d.month}.{d.day}({WEEKDAYS[d.weekday()]})"


def _range_text(r):
    if r["all_day"]:
        return "하루 종일"
    return f"{_hm(r['start_time'])}~{_hm(r['end_time'])}"


def _repeat_text(r):
    days = sorted(r["repeat_weekdays"] or [])
    if not days:
        return None
    until = f" · {r['end_date'].isoformat()}까지" if r["end_date"] else ""
    return "매주 " + "・".join(WEEKDAYS[d - 1] for d in days) + until


# ── 권한・대상 코치 ─────────────────────────────────────────────────────

def _me():
    return g.current_user["id"]


def _is_manager(branch_id):
    from services import enrollment_service

    return enrollment_service.is_manager(branch_id)


def _staff(cur, sid):
    cur.execute("SELECT id, name, color, role, is_active FROM ankle_breaker.staff WHERE id = %s", (sid,))
    return cur.fetchone()


def _branch_names():
    return {b["id"]: b["name"] for b in (getattr(g, "branches", None) or [])}


def _coach_branch_ids(cur, coach):
    """코치의 소속 지점(내가 접근할 수 있는 지점 안). 원장은 접근할 수 있는 모든 지점."""
    names = _branch_names()
    if coach["role"] in ("owner", "developer"):
        return list(names)
    cur.execute("SELECT branch_id FROM ankle_breaker.staff_branches WHERE staff_id = %s", (coach["id"],))
    return [r["branch_id"] for r in cur.fetchall() if r["branch_id"] in names]


def _target(branch_id, coach_id=None):
    """조회할 코치와 권한: (coach, can_edit). 다른 코치는 매니저 이상만 보고, 원장만 고친다."""
    me = _me()
    coach_id = coach_id or me
    if coach_id != me and not _is_manager(branch_id):
        raise ApiError(403, "FORBIDDEN", "다른 코치의 일정은 매니저 이상만 볼 수 있습니다.")
    with get_db() as cur:
        coach = _staff(cur, coach_id)
    if not coach:
        raise ApiError(404, "NOT_FOUND", "코치를 찾을 수 없습니다.")
    return coach, coach_id == me or is_owner(g.current_user)


def options(branch_id, coach_id=None):
    """화면 머리: 대상 코치, 고를 수 있는 코치(매니저 이상), 코치의 소속 지점, 고칠 수 있는지"""
    from services import pricing_service

    coach, can_edit = _target(branch_id, coach_id)
    manager = _is_manager(branch_id)
    with get_db() as cur:
        bids = _coach_branch_ids(cur, coach)
    names = _branch_names()
    coaches = []
    if manager:
        coaches = [{"id": c["id"], "name": c["name"], "color": c["color"]} for c in pricing_service.coaches(branch_id)]
        if not any(c["id"] == _me() for c in coaches):
            coaches.insert(0, {"id": _me(), "name": g.current_user["name"], "color": g.current_user.get("color")})
    return {
        "coach": {"id": coach["id"], "name": coach["name"], "color": coach["color"]},
        "is_self": coach["id"] == _me(),
        "can_edit": can_edit,
        "is_manager": manager,
        "coaches": coaches,
        "branches": [{"id": b, "name": names[b]} for b in bids],
        "kinds": [{"key": k, "label": label, "default_on": on} for k, label, on in KINDS if k != "shuttle" or _shuttle_fn()],
        "types": [{"value": k, "label": v} for k, v in TYPES.items()],
        "today": kst_today().isoformat(),
    }


# ── 개인 일정: 읽기・회차 ────────────────────────────────────────────────

_SCHEDULE_SELECT = """
    SELECT cs.*, st.name AS coach_name, b.name AS branch_name
      FROM ankle_breaker.coach_schedules cs
      JOIN ankle_breaker.staff st ON st.id = cs.coach_id
      LEFT JOIN admin.branches b ON b.id = cs.branch_id
"""


def _serialize(r):
    names = _branch_names()
    return {
        "id": r["id"], "coach_id": r["coach_id"], "coach_name": r["coach_name"],
        "branch_id": r["branch_id"], "branch_name": names.get(r["branch_id"], r["branch_name"]) if r["branch_id"] else "전 지점",
        "type": r["type"], "type_label": TYPES[r["type"]], "title": r["title"],
        "start_date": _d(r["start_date"]), "end_date": _d(r["end_date"]),
        "all_day": r["all_day"], "start_time": _hm(r["start_time"]), "end_time": _hm(r["end_time"]),
        "repeat_weekdays": sorted(r["repeat_weekdays"] or []), "repeat_text": _repeat_text(r),
        "memo": r["memo"], "updated_at": iso(r["updated_at"]),
    }


def _load(cur, coach_ids, branch_ids, start, end, types=None):
    """[start, end]에 걸친 개인 일정. branch_ids가 None이면 지점을 따지지 않는다."""
    sql = _SCHEDULE_SELECT + " WHERE cs.coach_id = ANY(%(c)s) AND cs.start_date <= %(e)s AND (cs.end_date IS NULL OR cs.end_date >= %(s)s)"
    p = {"c": list(coach_ids), "s": start, "e": end}
    if branch_ids is not None:
        sql += " AND (cs.branch_id IS NULL OR cs.branch_id = ANY(%(b)s))"
        p["b"] = list(branch_ids)
    if types:
        sql += " AND cs.type = ANY(%(t)s)"
        p["t"] = list(types)
    cur.execute(sql + " ORDER BY cs.start_date, cs.start_time NULLS FIRST, cs.id", p)
    return cur.fetchall()


def _days(r, start, end):
    """일정이 걸친 날(반복이면 그 요일만)"""
    lo = max(start, r["start_date"])
    hi = min(end, r["end_date"]) if r["end_date"] else end
    wd = set(r["repeat_weekdays"] or [])
    d = lo
    while d <= hi:
        if not wd or d.isoweekday() in wd:
            yield d
        d += timedelta(days=1)


def _window(r):
    """하루 안 시간 창(분)"""
    return (0, 24 * 60) if r["all_day"] else (_min(r["start_time"]), _min(r["end_time"]))


def _by_day(rows, start, end):
    """{date: [(from, to, row)]}"""
    out = {}
    for r in rows:
        a, b = _window(r)
        for d in _days(r, start, end):
            out.setdefault(d, []).append((a, b, r))
    return out


def _subtract(windows, holes):
    """시간 창들에서 구멍들을 뺀다(분 단위 [a, b))"""
    out = []
    for a, b in windows:
        pieces = [(a, b)]
        for ha, hb in holes:
            nxt = []
            for pa, pb in pieces:
                if hb <= pa or ha >= pb:
                    nxt.append((pa, pb))
                    continue
                if ha > pa:
                    nxt.append((pa, ha))
                if hb < pb:
                    nxt.append((hb, pb))
            pieces = nxt
        out.extend(pieces)
    return [(a, b) for a, b in sorted(out) if b - a >= MIN_FREE_MIN]


def _merge(windows):
    out = []
    for a, b in sorted(windows):
        if out and a <= out[-1][1]:
            out[-1] = (out[-1][0], max(out[-1][1], b))
        else:
            out.append((a, b))
    return out


# ── 수업・레슨 ───────────────────────────────────────────────────────────

def _sessions(cur, coach_id, start, end, branch_ids=None, include_cancelled=False):
    from services import class_schedule_service as cls

    sql = cls._SESSION_SELECT + " WHERE s.coach_id = %(c)s AND s.session_date BETWEEN %(s)s AND %(e)s"
    p = {"c": coach_id, "s": start, "e": end}
    if branch_ids is not None:
        sql += " AND s.branch_id = ANY(%(b)s)"
        p["b"] = list(branch_ids)
    if not include_cancelled:
        sql += " AND s.status <> 'cancelled'"
    cur.execute(sql + " ORDER BY s.session_date, s.start_time, s.id", p)
    return cur.fetchall()


def _busy_by_day(rows):
    out = {}
    for s in rows:
        if s["status"] != "cancelled":
            out.setdefault(s["session_date"], []).append((_min(s["start_time"]), _min(s["end_time"]), s))
    return out


def _session_name(s):
    from services import group_class_service

    return group_class_service.short_name(s["class_name"], s["level"]) if s["class_kind"] == "group" else "개인 레슨"


def _lesson_names(cur, ids):
    if not ids:
        return {}
    cur.execute(
        """SELECT es.session_id, array_agg(m.name ORDER BY m.name) AS names
             FROM ankle_breaker.enrollment_sessions es
             JOIN ankle_breaker.enrollments e ON e.id = es.enrollment_id
             JOIN ankle_breaker.members m ON m.id = e.member_id
            WHERE es.session_id = ANY(%s) AND es.status = 'active'
            GROUP BY es.session_id""",
        (list(ids),),
    )
    return {r["session_id"]: list(r["names"]) for r in cur.fetchall()}


# ── 캘린더 아이템 ───────────────────────────────────────────────────────

def _item(kind, group, key, title, sub, start_date, end_date=None, start_time=None, end_time=None, *, branch_id=None,
          link=None, action=None, details=(), source_type=None, source_id=None, **extra):
    names = _branch_names()
    return {
        "key": key, "kind": kind, "group": group, "title": title, "sub": sub,
        "start_date": _d(start_date), "end_date": _d(end_date or start_date),
        "start_time": start_time, "end_time": end_time, "all_day": start_time is None,
        "branch_id": branch_id, "branch_name": names.get(branch_id) if branch_id else None,
        "link": link, "action": action, "details": list(details),
        "source_type": source_type, "source_id": source_id,
        "editable": False, "tentative": False, "warning": None, **extra,
    }


def _session_items(cur, rows):
    from services import enrollment_service

    counts = enrollment_service.enrolled_counts(cur, [r["id"] for r in rows])
    lessons = _lesson_names(cur, [r["id"] for r in rows if r["class_kind"] == "private"])
    out = []
    for s in rows:
        day = s["session_date"]
        group = s["class_kind"] == "group"
        cancelled = s["status"] == "cancelled"
        link = f"/coach/students?date={day.isoformat()}&session={s['id']}"
        if group:
            title = _session_name(s)
            people = f"{counts.get(s['id'], 0)}/{s['capacity']}명" if s["capacity"] else f"{counts.get(s['id'], 0)}명"
        else:
            names = lessons.get(s["id"], [])
            who = (names[0] + (f" 외 {len(names) - 1}명" if len(names) > 1 else "")) if names else "수강생 없음"
            title = f"개인 {s['capacity']}:1 · {who}" if s["capacity"] else f"개인 레슨 · {who}"
            people = ", ".join(names) or "-"
        sub = " · ".join(x for x in (("휴강" + (f" · {s['cancel_reason']}" if s["cancel_reason"] else "")) if cancelled else None,
                                      s["court_name"], people) if x)
        details = [{"label": "코트", "value": s["court_name"] or "-"},
                   {"label": "수강생" if not group else "인원", "value": people}]
        if cancelled:
            details.append({"label": "휴강 사유", "value": s["cancel_reason"] or "-"})
        out.append(_item(
            "class" if group else "lesson", "class" if group else "lesson", f"session:{s['id']}", title, sub, day,
            start_time=_hm(s["start_time"]), end_time=_hm(s["end_time"]), branch_id=s["branch_id"],
            link=None if cancelled else link, action=None if cancelled else "출석", details=details,
            source_type="class_session", source_id=s["id"], tentative=cancelled, cancelled=cancelled,
        ))
    return out


def _competition_items(cur, coach_id, branch_ids, start, end):
    cur.execute(
        """SELECT c.*, (SELECT count(*) FROM ankle_breaker.competition_players p WHERE p.competition_id = c.id) AS player_count,
                  (SELECT count(*) FROM ankle_breaker.competition_checklists k WHERE k.competition_id = c.id) AS check_total,
                  (SELECT count(*) FROM ankle_breaker.competition_checklists k WHERE k.competition_id = c.id AND k.checked_at IS NOT NULL) AS check_done
             FROM ankle_breaker.competitions c
             JOIN ankle_breaker.competition_staff cs ON cs.competition_id = c.id AND cs.staff_id = %s
            WHERE c.branch_id = ANY(%s) AND c.status <> 'cancelled' AND c.start_date <= %s AND c.end_date >= %s
            ORDER BY c.start_date, c.id""",
        (coach_id, list(branch_ids), end, start),
    )
    out = []
    for c in cur.fetchall():
        kind = "대회" if c["type"] == "tournament" else "시합"
        sub = " · ".join(x for x in (kind, c["venue"], f"선수 {c['player_count']}명",
                                      f"체크 {c['check_done']}/{c['check_total']}" if c["check_total"] else None) if x)
        out.append(_item(
            "competition", "competition", f"competition:{c['id']}", c["name"], sub, c["start_date"], c["end_date"],
            branch_id=c["branch_id"], action="체크리스트",
            details=[{"label": "장소", "value": c["venue"] or "-"}], source_type="competition", source_id=c["id"],
        ))
    return out


def _shuttle_fn():
    """셔틀(21) 모듈이 있으면 coach_runs 함수, 없으면 None"""
    try:
        mod = importlib.import_module("services.shuttle_service")
    except ImportError:
        return None
    return getattr(mod, "coach_runs", None)


def _shuttle_items(coach_id, branch_ids, start, end):
    fn = _shuttle_fn()
    if not fn:
        return []
    out = []
    for b in branch_ids:
        try:
            runs = fn(b, coach_id, start, end) or []
        except Exception:  # 셔틀 모듈 오류로 이 화면 전체가 멈추지 않게 한다
            log.exception("shuttle_service.coach_runs failed")
            continue
        for r in runs:
            day = r["date"] if isinstance(r["date"], date) else date.fromisoformat(str(r["date"]))
            riders = r.get("rider_count")
            drop = r.get("direction") == "dropoff"
            title = f"셔틀 {r.get('direction_label') or '등원'} · {r.get('class_name') or ''}".strip(" ·")
            when = f"{r.get('class_time')} 수업 {'후' if drop else '전'}" if r.get("class_time") else None
            sub = " · ".join(str(x) for x in (when, r.get("locations_text"), f"{riders}명" if riders is not None else None) if x)
            out.append(_item(
                "shuttle", "shuttle", f"shuttle:{b}:{r.get('session_id')}:{r.get('direction') or 'pickup'}", title, sub, day,
                start_time=r.get("run_time") or r.get("class_time"), end_time=None, branch_id=b, link="/coach/shuttle", action="운행",
                details=[{"label": "수업", "value": f"{r.get('class_name')} {r.get('class_time') or ''}".strip()},
                         {"label": "드랍 장소" if drop else "픽업 장소", "value": r.get("locations_text") or "-"}],
                source_type="shuttle_run", source_id=r.get("session_id"), run_status=r.get("run_status"),
            ))
    return out


def _street_items(cur, coach_id, branch_ids, start, end):
    cur.execute(
        """SELECT s.*, b.title AS brochure_title FROM ankle_breaker.brochure_street_distributions s
             JOIN ankle_breaker.brochure_street_staff x ON x.street_distribution_id = s.id AND x.staff_id = %s
             JOIN ankle_breaker.brochures b ON b.id = s.brochure_id
            WHERE s.branch_id = ANY(%s) AND s.distributed_on BETWEEN %s AND %s
            ORDER BY s.distributed_on, s.start_time NULLS FIRST""",
        (coach_id, list(branch_ids), start, end),
    )
    out = []
    for r in cur.fetchall():
        timed = r["start_time"] and r["end_time"]
        out.append(_item(
            "street", "street", f"street:{r['id']}", f"현장 배포 · {r['location']}", f"{r['brochure_title']} · {r['quantity']:,}부",
            r["distributed_on"], start_time=_hm(r["start_time"]) if timed else None, end_time=_hm(r["end_time"]) if timed else None,
            branch_id=r["branch_id"], map_url=r["map_url"],
            details=[{"label": "전단지", "value": r["brochure_title"]}, {"label": "장소", "value": r["location"]},
                     {"label": "부수", "value": f"{r['quantity']:,}부"}, *([{"label": "메모", "value": r["note"]}] if r["note"] else [])],
            source_type="brochure_street", source_id=r["id"],
        ))
    return out


def _academy_items(coach_id, branch_ids, start, end):
    """학원일정(29) 가운데 대상이 코치(또는 이 코치를 고른 특정 스태프)인 일정과 휴원"""
    out = []
    for b in branch_ids:
        for it in schedule_service._event_items(b, start, end, {"academy"}):
            ev = it["event"]
            if ev["audience"] == "coach" or (ev["audience"] == "staff" and coach_id in ev["audience_staff_ids"]) or ev["type"] == "closure":
                out.append(_item(
                    "academy", "academy", f"academy:{it['key']}", it["title"], it["sub"], date.fromisoformat(it["start_date"]),
                    date.fromisoformat(it["end_date"]), start_time=it["start_time"], end_time=it["end_time"], branch_id=b,
                    details=it["details"], source_type="schedule_event", source_id=it["source_id"], event_type=ev["type"],
                ))
    return out


def _personal_items(rows, start, end, busy, can_edit):
    """개인 일정 아이템. 레슨 가능은 잡힌 수업・레슨과 불가 시간을 뺀 조각으로 나눈다. 휴무에 수업이 있으면 경고."""
    unav = _by_day([r for r in rows if r["type"] == "unavailable"], start, end)
    out = []
    for r in rows:
        ser = _serialize(r)
        base_sub = " · ".join(x for x in (ser["repeat_text"], r["memo"]) if x)
        title = r["title"] or TYPE_TITLES[r["type"]]
        common = {"branch_id": r["branch_id"], "source_type": "coach_schedule", "source_id": r["id"], "personal": ser,
                  "personal_type": r["type"]}
        details = [{"label": "유형", "value": TYPES[r["type"]]}, {"label": "지점", "value": ser["branch_name"]},
                   {"label": "시간", "value": _range_text(r)}]
        if ser["repeat_text"]:
            details.append({"label": "반복", "value": ser["repeat_text"]})
        if r["memo"]:
            details.append({"label": "메모", "value": r["memo"]})
        kind = {"available": "coach_available", "unavailable": "coach_off", "etc": "coach_etc"}[r["type"]]
        # 반복 없는 하루 종일 일정은 기간 막대 하나로
        if r["all_day"] and not r["repeat_weekdays"] and r["type"] != "available":
            warn = _conflict_text(r, busy, start, end)
            out.append({**_item(kind, "personal", f"personal:{r['id']}", title, base_sub or TYPES[r["type"]],
                                max(start, r["start_date"]), min(end, r["end_date"]), details=details, **common),
                        "start_date": _d(r["start_date"]), "end_date": _d(r["end_date"]), "editable": can_edit, "warning": warn})
            continue
        a, b = _window(r)
        for d in _days(r, start, end):
            if r["type"] == "available":
                holes = [(x, y) for x, y, _s in busy.get(d, [])] + [(x, y) for x, y, _u in unav.get(d, [])]
                pieces = _subtract([(a, b)], holes)
                if not pieces:
                    continue
                cut = len(pieces) > 1 or pieces[0] != (a, b)
                sub = " · ".join(x for x in (
                    f"{_range_text(r)} 중 잡힌 수업・불가 시간 제외" if cut else None, ser["repeat_text"], r["memo"]) if x) or TYPES[r["type"]]
                for i, (pa, pb) in enumerate(pieces):
                    whole = (pa, pb) == (0, 24 * 60)
                    out.append({**_item(kind, "personal", f"personal:{r['id']}:{d.isoformat()}:{i}", title, sub, d,
                                        start_time=None if whole else _mtext(pa), end_time=None if whole else _mtext(pb),
                                        details=details, **common),
                                "editable": can_edit, "occurrence_date": d.isoformat()})
                continue
            warn = None
            if r["type"] == "unavailable":
                hits = [s for x, y, s in busy.get(d, []) if x < b and y > a]
                if hits:
                    warn = f"{_day_text(d)} 휴무에 담당 수업 " + ", ".join(f"{_session_name(s)} {_hm(s['start_time'])}" for s in hits) + "이(가) 있습니다."
            out.append({**_item(kind, "personal", f"personal:{r['id']}:{d.isoformat()}", title, base_sub or TYPES[r["type"]], d,
                                start_time=None if r["all_day"] else _hm(r["start_time"]),
                                end_time=None if r["all_day"] else _hm(r["end_time"]), details=details, **common),
                        "editable": can_edit, "warning": warn, "occurrence_date": d.isoformat()})
    return out


def _conflict_text(r, busy, start, end):
    hits = []
    a, b = _window(r)
    for d in _days(r, start, end):
        hits += [(d, s) for x, y, s in busy.get(d, []) if x < b and y > a]
    if not hits:
        return None
    return "휴무에 담당 수업 " + ", ".join(f"{_day_text(d)} {_session_name(s)} {_hm(s['start_time'])}" for d, s in hits[:5]) \
        + (f" 외 {len(hits) - 5}건" if len(hits) > 5 else "") + "이(가) 있습니다."


def _sort_key(it):
    return (it["start_date"], not it["all_day"], it["start_time"] or "", it["title"])


def calendar(branch_id, start, end, coach_id=None, all_branches=False, wanted=None):
    """기간 [start, end]의 코치 일정"""
    from services import class_schedule_service as cls, holiday_service

    if start is None or end is None or end < start:
        raise ApiError(400, "VALIDATION_ERROR", "조회 기간을 확인하세요.")
    if (end - start).days > MAX_RANGE_DAYS:
        raise ApiError(400, "VALIDATION_ERROR", f"조회 기간은 {MAX_RANGE_DAYS}일 이내로 하세요.")
    coach, can_edit = _target(branch_id, coach_id)
    cid = coach["id"]
    with get_db() as cur:
        mine = _coach_branch_ids(cur, coach)
    branch_ids = sorted(set(mine) | {branch_id}) if all_branches else [branch_id]
    keys = {k for k, _l, _o in KINDS}
    wanted = keys if wanted is None else {k for k in wanted if k in keys}
    if end > kst_today():
        for b in branch_ids:
            cls.extend(b, max(end, cls._horizon()))
    items = []
    with get_db() as cur:
        sess = _sessions(cur, cid, start, end, branch_ids, include_cancelled=True)
        # 레슨 가능 시간 빼기・휴무 경고는 지점과 관계없이 코치의 모든 수업으로 본다
        busy = _busy_by_day(_sessions(cur, cid, start, end))
        if wanted & {"class", "lesson"}:
            items += [i for i in _session_items(cur, sess) if i["group"] in wanted]
        if "competition" in wanted:
            items += _competition_items(cur, cid, branch_ids, start, end)
        if "street" in wanted:
            items += _street_items(cur, cid, branch_ids, start, end)
        rows = _load(cur, [cid], branch_ids, start, end)
    if "shuttle" in wanted:
        items += _shuttle_items(cid, branch_ids, start, end)
    if "academy" in wanted:
        items += _academy_items(cid, branch_ids, start, end)
    personal = _personal_items(rows, start, end, busy, can_edit)
    if "personal" in wanted:
        items += personal
    items.sort(key=_sort_key)
    warnings = sorted({i["warning"] for i in personal if i["warning"]})
    return {"items": items, "warnings": warnings, "holidays": holiday_service.between(start, end),
            "coach": {"id": cid, "name": coach["name"]}, "can_edit": can_edit, "branch_ids": branch_ids}


# ── 개인 일정: 저장 ─────────────────────────────────────────────────────

def _time_field(f, key, label):
    v = f.data.get(key)
    if v in (None, ""):
        f.errors[key] = f"{label}을(를) 선택하세요."
        return None
    try:
        t = time.fromisoformat(str(v)[:5])
    except ValueError:
        f.errors[key] = "시각이 올바르지 않습니다."
        return None
    return t


def _values(cur, branch_id, coach, data):
    f = Form(data)
    v = {
        "type": f.choice("type", "유형", tuple(TYPES)),
        "title": _nfc(f.text("title", "제목", 100)),
        "memo": _nfc(f.text("memo", "메모", 500)),
        "start_date": f.day("start_date", "날짜", required=True),
        "end_date": f.day("end_date", "종료일"),
        "all_day": f.flag("all_day", False),
        "branch_id": f.ref("branch_id", "지점"),
    }
    v["start_time"] = v["end_time"] = None
    if not v["all_day"]:
        v["start_time"] = _time_field(f, "start_time", "시작 시각")
        v["end_time"] = _time_field(f, "end_time", "종료 시각")
        if v["start_time"] and v["end_time"] and v["end_time"] <= v["start_time"]:
            f.errors["end_time"] = "종료 시각은 시작 시각보다 늦어야 합니다."
    wd = data.get("repeat_weekdays") if isinstance(data, dict) else None
    wd = wd or []
    if not isinstance(wd, list) or not all(isinstance(x, int) and not isinstance(x, bool) and 1 <= x <= 7 for x in wd):
        f.errors["repeat_weekdays"] = "반복 요일을 다시 선택하세요."
        wd = []
    v["repeat_weekdays"] = sorted(set(wd))
    s, e = v["start_date"], v["end_date"]
    if not v["repeat_weekdays"] and s and not e:
        v["end_date"] = e = s
    if s and e and e < s:
        f.errors["end_date"] = "종료일은 시작일보다 같거나 늦어야 합니다."
    elif s and e and not v["repeat_weekdays"] and (e - s).days >= MAX_PLAIN_DAYS:
        f.errors["end_date"] = "기간은 1년 이내로 하세요. 길게 이어지는 일정은 매주 반복으로 등록하세요."
    f.check()
    if v["branch_id"] is not None and v["branch_id"] not in _coach_branch_ids(cur, coach):
        raise ApiError(400, "VALIDATION_ERROR", "입력값을 확인하세요.", {"branch_id": "코치의 소속 지점을 선택하세요."})
    return v


def _get(cur, sid, lock=False):
    cur.execute(_SCHEDULE_SELECT + " WHERE cs.id = %s" + (" FOR UPDATE OF cs" if lock else ""), (sid,))
    r = cur.fetchone()
    if not r:
        raise ApiError(404, "NOT_FOUND", "일정을 찾을 수 없습니다.")
    return r


def _check_edit(branch_id, coach_id):
    """본인 일정이거나 원장만 고친다. 다른 코치 일정은 매니저도 조회만."""
    if coach_id != _me() and not is_owner(g.current_user):
        raise ApiError(403, "FORBIDDEN", "다른 코치의 개인 일정은 원장만 수정할 수 있습니다.")


def _visible(cur, r, coach):
    """이 지점 화면에서 볼 수 있는 일정인지(전 지점 일정 또는 코치의 소속 지점)"""
    if r["branch_id"] is not None and r["branch_id"] not in _coach_branch_ids(cur, coach):
        raise ApiError(404, "NOT_FOUND", "일정을 찾을 수 없습니다.")


def conflicts(cur, r):
    """휴무(unavailable) 일정과 겹치는 담당 수업(오늘부터 CONFLICT_DAYS 안) → 경고 문구 목록"""
    if r["type"] != "unavailable":
        return []
    today = kst_today()
    start = max(today, r["start_date"])
    end = min(r["end_date"] or today + timedelta(days=CONFLICT_DAYS), today + timedelta(days=CONFLICT_DAYS))
    if end < start:
        return []
    busy = _busy_by_day(_sessions(cur, r["coach_id"], start, end, None if r["branch_id"] is None else [r["branch_id"]]))
    a, b = _window(r)
    out = []
    for d in _days(r, start, end):
        for x, y, s in busy.get(d, []):
            if x < b and y > a:
                out.append(f"{_day_text(d)} {_hm(s['start_time'])} {_session_name(s)}")
    return out


def _saved(cur, sid):
    r = _get(cur, sid)
    hits = conflicts(cur, r)
    warning = None
    if hits:
        warning = "휴무 시간에 담당 수업이 있습니다: " + ", ".join(hits[:10]) + (f" 외 {len(hits) - 10}건" if len(hits) > 10 else "") \
            + ". 매니저와 수업 대체・휴강을 정하세요."
    return {"schedule": _serialize(r), "warnings": [warning] if warning else [], "conflicts": hits}


def create_personal(branch_id, data):
    coach_id = Form(data).ref("coach_id", "코치") or _me()
    coach, _can = _target(branch_id, coach_id)
    _check_edit(branch_id, coach["id"])
    with get_db() as cur:
        v = _values(cur, branch_id, coach, data)
        cur.execute(
            """INSERT INTO ankle_breaker.coach_schedules
                   (branch_id, coach_id, type, title, start_date, end_date, all_day, start_time, end_time, repeat_weekdays, memo,
                    created_by, updated_by)
               VALUES (%(branch_id)s, %(coach_id)s, %(type)s, %(title)s, %(start_date)s, %(end_date)s, %(all_day)s, %(start_time)s,
                       %(end_time)s, %(repeat_weekdays)s::smallint[], %(memo)s, %(me)s, %(me)s) RETURNING id""",
            {**v, "coach_id": coach["id"], "me": _me()},
        )
        sid = cur.fetchone()["id"]
        return _saved(cur, sid)


def update_personal(branch_id, sid, data):
    with get_db() as cur:
        r = _get(cur, sid, lock=True)
    coach, _can = _target(branch_id, r["coach_id"])
    _check_edit(branch_id, coach["id"])
    with get_db() as cur:
        _visible(cur, r, coach)
        v = _values(cur, branch_id, coach, data)
        cur.execute(
            """UPDATE ankle_breaker.coach_schedules
                  SET branch_id = %(branch_id)s, type = %(type)s, title = %(title)s, start_date = %(start_date)s, end_date = %(end_date)s,
                      all_day = %(all_day)s, start_time = %(start_time)s, end_time = %(end_time)s,
                      repeat_weekdays = %(repeat_weekdays)s::smallint[], memo = %(memo)s, updated_by = %(me)s
                WHERE id = %(id)s""",
            {**v, "id": sid, "me": _me()},
        )
        return _saved(cur, sid)


def delete_personal(branch_id, sid):
    with get_db() as cur:
        r = _get(cur, sid)
    coach, _can = _target(branch_id, r["coach_id"])
    _check_edit(branch_id, coach["id"])
    with get_db() as cur:
        _visible(cur, r, coach)
        cur.execute("DELETE FROM ankle_breaker.coach_schedules WHERE id = %s", (sid,))
    return {"id": sid}


def get_personal(branch_id, sid):
    with get_db() as cur:
        r = _get(cur, sid)
    coach, _can = _target(branch_id, r["coach_id"])
    with get_db() as cur:
        _visible(cur, r, coach)
    return _serialize(r)


# ── 개인 레슨 등록(19)용 ────────────────────────────────────────────────

def _has_available(cur, branch_id, coach_id):
    cur.execute(
        """SELECT 1 FROM ankle_breaker.coach_schedules
            WHERE coach_id = %s AND type = 'available' AND (branch_id IS NULL OR branch_id = %s)
              AND (end_date IS NULL OR end_date >= %s) LIMIT 1""",
        (coach_id, branch_id, kst_today()),
    )
    return cur.fetchone() is not None


def check_slot(branch_id, coach_id, day, start, end):
    """개인 레슨 시간 확인: 불가 시간이면 blocked(막음), 레슨 가능 시간 밖이면 warning(매니저 판단)."""
    a, b = _min(start), _min(end) if end > start else 24 * 60
    with get_db() as cur:
        rows = _load(cur, [coach_id], [branch_id], day, day, ("available", "unavailable"))
        has_avail = _has_available(cur, branch_id, coach_id)
        coach = _staff(cur, coach_id)
    name = coach["name"] if coach else "코치"
    when = f"{_day_text(day)} {_hm(start)}"
    per = _by_day(rows, day, day).get(day, [])
    for x, y, r in per:
        if r["type"] == "unavailable" and x < b and y > a:
            why = r["title"] or r["memo"] or "휴무"
            return {"blocked": f"{when}: {name} 코치의 불가 시간입니다({_range_text(r)} · {why}).", "warning": None}
    if not has_avail:
        return {"blocked": None, "warning": None}
    avail = _merge([(x, y) for x, y, r in per if r["type"] == "available"])
    if any(x <= a and b <= y for x, y in avail):
        return {"blocked": None, "warning": None}
    have = ", ".join(f"{_mtext(x)}~{_mtext(y)}" for x, y in avail) if avail else "없음"
    return {"blocked": None, "warning": f"{when}: {name} 코치의 레슨 가능 시간이 아닙니다(그날 가능 시간: {have})."}


def availability(branch_id, coach_id, start_day, end_day):
    """날짜별 레슨 가능・불가 시간과 남은 시간(free = 가능 − 잡힌 수업 − 불가)"""
    if not coach_id or not start_day or not end_day or end_day < start_day or (end_day - start_day).days > 42:
        raise ApiError(400, "VALIDATION_ERROR", "코치와 기간을 확인하세요.")
    with get_db() as cur:
        rows = _load(cur, [coach_id], [branch_id], start_day, end_day, ("available", "unavailable"))
        busy = _busy_by_day(_sessions(cur, coach_id, start_day, end_day))
        has_avail = _has_available(cur, branch_id, coach_id)
    per = _by_day(rows, start_day, end_day)
    days = []
    d = start_day
    while d <= end_day:
        lst = per.get(d, [])
        avail = _merge([(x, y) for x, y, r in lst if r["type"] == "available"])
        unav = [(x, y, r) for x, y, r in lst if r["type"] == "unavailable"]
        holes = [(x, y) for x, y, _s in busy.get(d, [])] + [(x, y) for x, y, _r in unav]
        days.append({
            "date": d.isoformat(),
            "available": [{"start": _mtext(x), "end": _mtext(y)} for x, y in avail],
            "unavailable": [{"start": _mtext(x), "end": _mtext(y), "all_day": r["all_day"], "memo": r["title"] or r["memo"]}
                            for x, y, r in unav],
            "free": [{"start": _mtext(x), "end": _mtext(y)} for x, y in _subtract(avail, holes)],
        })
        d += timedelta(days=1)
    return {"has_available": has_avail, "days": days}


# ── 대회・시합 상세 + 인솔자 체크리스트(12의 서비스 함수를 그대로 쓴다) ──

def _comp_access(branch_id, cid):
    from services import competition_service as comp

    c = comp.get_competition(cid)
    is_staff = _me() in c["staff_ids"]
    if not is_staff and not _is_manager(branch_id):
        raise ApiError(403, "FORBIDDEN", "인솔하는 대회만 볼 수 있습니다.")
    return c


def competition_detail(branch_id, cid):
    from services import competition_service as comp

    c = _comp_access(branch_id, cid)
    pl = comp.players(cid)
    checks = comp.checklists(cid)
    return {
        "competition": c,
        "timeline": comp.list_timeline(cid),
        "players": [{k: p[k] for k in ("id", "name", "back_number", "position", "phone", "guardian_phone", "uses_shuttle", "roster_name")}
                    for p in pl["players"]],
        "companions": [{k: x[k] for k in ("id", "name", "player_name", "phone", "uses_shuttle")} for x in pl["companions"]],
        "shuttle": pl["shuttle"],
        "leader": checks["leader"],
        "can_check": True,
    }


def toggle_check(branch_id, cid, item_id, checked):
    from services import competition_service as comp

    _comp_access(branch_id, cid)
    return comp.toggle_check(cid, "leader", item_id, checked)["leader"]


# ── 학원일정(29) "코치 휴무" ────────────────────────────────────────────

def _off_rows(cur, branch_id, start, end):
    cur.execute(
        _SCHEDULE_SELECT
        + """ WHERE cs.type = 'unavailable' AND cs.start_date <= %(e)s AND (cs.end_date IS NULL OR cs.end_date >= %(s)s)
                AND (cs.branch_id = %(b)s OR (cs.branch_id IS NULL AND (st.role IN ('owner', 'developer') OR EXISTS (
                     SELECT 1 FROM ankle_breaker.staff_branches sb WHERE sb.staff_id = cs.coach_id AND sb.branch_id = %(b)s))))
              ORDER BY cs.start_date, cs.id""",
        {"b": branch_id, "s": start, "e": end},
    )
    return cur.fetchall()


def _schedule_items(branch_id, start, end, _kinds):
    with get_db() as cur:
        rows = _off_rows(cur, branch_id, start, end)
    out = []
    for r in rows:
        title = f"{r['coach_name']} 휴무"
        sub = " · ".join(x for x in (r["title"], r["memo"]) if x) or _range_text(r)
        details = [{"label": "코치", "value": r["coach_name"]}, {"label": "시간", "value": _range_text(r)}]
        if _repeat_text(r):
            details.append({"label": "반복", "value": _repeat_text(r)})
        if r["title"] or r["memo"]:
            details.append({"label": "메모", "value": " · ".join(x for x in (r["title"], r["memo"]) if x)})
        spans = [(r["start_date"], r["end_date"])] if r["all_day"] and not r["repeat_weekdays"] else [(d, d) for d in _days(r, start, end)]
        for s, e in spans:
            out.append({
                "key": f"coach_off:{r['id']}:{s.isoformat()}", "kind": "coach_off", "title": title, "sub": sub,
                "start_date": s.isoformat(), "end_date": e.isoformat(),
                "start_time": None if r["all_day"] else _hm(r["start_time"]), "end_time": None if r["all_day"] else _hm(r["end_time"]),
                "all_day": r["all_day"], "source_type": "coach_schedule", "source_id": r["id"], "occurrence_date": s.isoformat(),
                "link": "/coach/schedule", "editable": False, "tentative": False, "details": details,
            })
    return out


schedule_service.register_kind(80, "coach_off", "코치 휴무", True, _schedule_items)


def off_conflicts(branch_id, start, end):
    """운영현황(30)용: [start, end]에 휴무와 겹치는 담당 수업 [{coach_name, date, time, title}]"""
    out = []
    with get_db() as cur:
        rows = _off_rows(cur, branch_id, start, end)
        for r in rows:
            busy = _busy_by_day(_sessions(cur, r["coach_id"], max(start, r["start_date"]), min(end, r["end_date"] or end), [branch_id]))
            a, b = _window(r)
            for d in _days(r, start, end):
                for x, y, s in busy.get(d, []):
                    if x < b and y > a:
                        out.append({"coach_id": r["coach_id"], "coach_name": r["coach_name"], "date": d.isoformat(),
                                    "start_time": _hm(s["start_time"]), "title": _session_name(s), "session_id": s["id"]})
    return out
