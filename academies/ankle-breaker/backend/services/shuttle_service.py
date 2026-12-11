"""셔틀 (21_SHUTTLE.md). 지점별, 모바일 우선.

수업 연결 셔틀(2026-12-01): 전담 기사 없이 코치가 자기 수업 전에 학생을 데려오고(등원), 수업 뒤에 데려다준다(하원, 2026-12-10).
- 셔틀 등록: 멤버 상세(19)에서 수강 중인 그룹 클래스 + 이용(픽업・드랍) + 장소 명칭 + 메모. 요일・시간・기간은 수강 회차에서 온다.
- 운행 = 셔틀 이용 학생이 있는 수업 회차(class_sessions) 하나 × 방향(등원 pickup은 수업 시작 시각, 하원 dropoff는 끝나는 시각).
  학생 = 그 회차에 실제 수강이 잡힌(enrollment_sessions active) 멤버 중 그 클래스로 그 방향 셔틀을 등록한 멤버.
  보강・이월로 옮긴 회차를 따라가고, 휴강 회차는 빠진다.
- 운전자 = 그 회차 코치(운행 시작 때 기록). 차량은 지점의 셔틀 차량이 하나면 자동, 여럿이면 시작할 때 고른다.
- 코치는 자기 수업의 운행만, 원장・매니저는 지점 전체를 본다.
- 운행 기록: 안전수칙 확인(1회) → 운행 시작 → 학생별 탑승・하차・미탑승(시각 기록) → 운행 종료
  (차량 내부 잔류 아동 확인 필수, 탑승했는데 하차 기록이 없으면 종료 불가). 하차 시 SHUTTLE_DROPPED 알림(선택, 장소=등원은 학원, 하원은 드랍 장소).
- 휴원(학원일정 29): 수업 시작 시각이 휴원 시간 안이면 운행하지 않는다.
- 차량 점검: 정비 항목(04) 중 매일・매주・매월 항목을 기간마다 한 번 체크. 이상 있음은 운영현황(30)용으로 남긴다.
  연・다년 항목은 정비 이력으로 "정비 필요"만 계산한다.
- 정비 일정: schedule_events(type=vehicle_maintenance, 29)를 그대로 쓴다. 완료하면 정비 이력(04)과 지출(28)을 만든다.
- 다른 기능용: coach_runs(코치 일정 23), riders_on(긴급 25・운영현황 30), member_rides(멤버 캘린더 19).
"""
from datetime import date, timedelta

from flask import g

from handler.db_handler import get_db
from handler.response_handler import ApiError, iso
from services import enrollment_service, file_service, finance_service, group_class_service, member_service, schedule_service, vehicle_service
from utils.clock import now as kst_now, today as kst_today
from utils.forms import Form

DIRECTIONS = {"pickup": "등원", "dropoff": "하원"}
WEEKDAYS = "월화수목금토일"  # ISO 요일 1~7
RIDER_STATUSES = {"boarded": "탑승", "dropped": "하차", "absent": "미탑승"}
RUN_STATUSES = {"planned": "예정", "ready": "출발 준비", "running": "운행중", "ended": "운행 종료"}
INSPECTION = ("daily", "weekly", "monthly")
LONG_CYCLE = {"yearly": 1, "2y": 2, "3y": 3, "5y": 5}
MAX_RANGE_DAYS = 100
LIVE_ENROLLMENT = ("waiting_payment", "paid", "completed")  # 운행 학생으로 보는 수강 등록 상태


def _actor():
    u = getattr(g, "current_user", None)
    return u["id"] if u else None


def _d(v):
    return v.isoformat() if v else None


def _hm(t):
    return t.strftime("%H:%M") if t else None


def _err(field, msg, status=400, code="VALIDATION_ERROR"):
    return ApiError(status, code, msg, {field: msg} if field else None)


def _not_found(what):
    return ApiError(404, "NOT_FOUND", f"{what}을(를) 찾을 수 없습니다.")


def _days(start, end):
    d = start
    while d <= end:
        yield d
        d += timedelta(days=1)


def _range(start, end):
    if start is None or end is None or end < start:
        raise ApiError(400, "VALIDATION_ERROR", "조회 기간을 확인하세요.")
    if (end - start).days > MAX_RANGE_DAYS:
        raise ApiError(400, "VALIDATION_ERROR", f"조회 기간은 {MAX_RANGE_DAYS}일 이내로 하세요.")


def _class_label(name, level):
    return group_class_service.short_name(name, level)


def _place(loc, detail):
    return " ".join(x for x in (loc, detail) if x)


# ── 셔틀 등록 (멤버 상세) ────────────────────────────────────────────────

_REG_SELECT = """
SELECT sr.*, m.name AS member_name, gc.name AS class_name, gc.level AS class_level
  FROM ankle_breaker.shuttle_registrations sr
  JOIN ankle_breaker.members m ON m.id = sr.member_id
  JOIN ankle_breaker.group_classes gc ON gc.id = sr.group_class_id
"""


def _upcoming(cur, member_id, day):
    """멤버가 수강 중인 그룹 클래스별 앞으로의 회차 {group_class_id: {name, times, next_date, last_date, count}}"""
    cur.execute(
        """SELECT e.group_class_id, gc.name, gc.level, s.session_date, s.start_time
             FROM ankle_breaker.enrollment_sessions es
             JOIN ankle_breaker.enrollments e ON e.id = es.enrollment_id
             JOIN ankle_breaker.class_sessions s ON s.id = es.session_id
             JOIN ankle_breaker.group_classes gc ON gc.id = e.group_class_id
            WHERE e.member_id = %s AND e.class_kind = 'group' AND e.status IN ('waiting_payment', 'paid')
              AND es.status = 'active' AND s.status = 'scheduled' AND s.session_date >= %s
            ORDER BY s.session_date, s.start_time""",
        (member_id, day),
    )
    out = {}
    for r in cur.fetchall():
        x = out.setdefault(r["group_class_id"], {"name": _class_label(r["name"], r["level"]), "slots": [], "dates": []})
        slot = (r["session_date"].isoweekday(), r["start_time"])
        if slot not in x["slots"]:
            x["slots"].append(slot)
        x["dates"].append(r["session_date"])
    for x in out.values():
        x["times"] = ", ".join(f"{WEEKDAYS[w - 1]} {_hm(t)}" for w, t in sorted(x.pop("slots")))
        dates = x.pop("dates")
        x.update(next_date=_d(dates[0]), last_date=_d(dates[-1]), count=len(dates))
    return out


def _reg(r, upcoming):
    up = upcoming.get(r["group_class_id"])
    return {
        "id": r["id"], "member_id": r["member_id"], "member_name": r["member_name"],
        "group_class_id": r["group_class_id"], "class_name": _class_label(r["class_name"], r["class_level"]),
        "pickup": r["pickup"], "dropoff": r["dropoff"],
        "location": r["location"], "location_detail": r["location_detail"], "dropoff_location": r["dropoff_location"],
        "memo": r["memo"],
        # 수강 회차에서 온 운행 일정. 없으면 수강이 끝나 운행에 나오지 않는다
        "times": up["times"] if up else None, "next_date": up["next_date"] if up else None,
        "last_date": up["last_date"] if up else None, "session_count": up["count"] if up else 0,
    }


def member_registrations(branch_id, mid):
    with get_db() as cur:
        member_service.get_member_row(cur, branch_id, mid)
        cur.execute(_REG_SELECT + " WHERE sr.member_id = %s AND sr.branch_id = %s ORDER BY sr.id", (mid, branch_id))
        rows = cur.fetchall()
        up = _upcoming(cur, mid, kst_today())
    taken = {r["group_class_id"] for r in rows}
    classes = [{"value": gid, "label": x["name"], "times": x["times"], "registered": gid in taken} for gid, x in up.items()]
    return {"items": [_reg(r, up) for r in rows], "classes": classes}


def _reg_values(data):
    """이용(픽업・드랍) 중 하나 이상. 장소는 주소 검색 없이 명칭만(세부 주소는 더 받지 않는다)"""
    f = Form(data)
    pickup, dropoff = f.flag("pickup", True), f.flag("dropoff", False)
    v = {
        "group_class_id": f.ref("group_class_id", "수업", required=True),
        "pickup": pickup, "dropoff": dropoff,
        "location": f.text("location", "픽업 장소", 255, required=pickup),
        "dropoff_location": f.text("dropoff_location", "드랍 장소", 255, required=dropoff),
        "memo": f.text("memo", "메모", 255),
    }
    f.check()
    if not (pickup or dropoff):
        raise _err("pickup", "픽업과 드랍 중 하나 이상 선택하세요.")
    if not pickup:
        v["location"] = None
    if not dropoff:
        v["dropoff_location"] = None
    return v


def _reg_row(cur, branch_id, rid):
    cur.execute(_REG_SELECT + " WHERE sr.id = %s AND sr.branch_id = %s", (rid, branch_id))
    r = cur.fetchone()
    if not r:
        raise _not_found("셔틀 등록")
    return r


def _check_class(cur, mid, gid, rid=None):
    """수강 중(앞으로 회차가 있는) 클래스만, 같은 클래스는 한 번만"""
    up = _upcoming(cur, mid, kst_today())
    if gid not in up:
        raise _err("group_class_id", "수강 중인 그룹 수업을 선택하세요.")
    cur.execute("SELECT id FROM ankle_breaker.shuttle_registrations WHERE member_id = %s AND group_class_id = %s AND id <> %s",
                (mid, gid, rid or 0))
    if cur.fetchone():
        raise _err("group_class_id", "이미 셔틀 등록한 수업입니다.", 409, "CONFLICT")
    return up


def create_registration(branch_id, mid, data):
    v = _reg_values(data)
    with get_db() as cur:
        member_service.get_member_row(cur, branch_id, mid)
        up = _check_class(cur, mid, v["group_class_id"])
        cur.execute(
            """INSERT INTO ankle_breaker.shuttle_registrations
                      (branch_id, member_id, group_class_id, pickup, dropoff, location, dropoff_location, memo, created_by)
               VALUES (%(b)s, %(m)s, %(group_class_id)s, %(pickup)s, %(dropoff)s, %(location)s, %(dropoff_location)s, %(memo)s, %(by)s)
               RETURNING id""",
            {**v, "b": branch_id, "m": mid, "by": _actor()},
        )
        return _reg(_reg_row(cur, branch_id, cur.fetchone()["id"]), up)


def update_registration(branch_id, rid, data):
    v = _reg_values(data)
    with get_db() as cur:
        old = _reg_row(cur, branch_id, rid)
        if old["group_class_id"] != v["group_class_id"]:
            _check_class(cur, old["member_id"], v["group_class_id"], rid)
        cur.execute(
            """UPDATE ankle_breaker.shuttle_registrations
                  SET group_class_id = %(group_class_id)s, pickup = %(pickup)s, dropoff = %(dropoff)s, location = %(location)s,
                      location_detail = NULL, dropoff_location = %(dropoff_location)s, memo = %(memo)s, updated_at = now()
                WHERE id = %(id)s""",
            {**v, "id": rid},
        )
        return _reg(_reg_row(cur, branch_id, rid), _upcoming(cur, old["member_id"], kst_today()))


def delete_registration(branch_id, rid):
    with get_db() as cur:
        _reg_row(cur, branch_id, rid)
        cur.execute("DELETE FROM ankle_breaker.shuttle_registrations WHERE id = %s", (rid,))


def members_with_shuttle(cur, member_ids, day=None):
    """셔틀 이용 중인 멤버 id: 셔틀 등록한 클래스의 수강 등록이 끝나지 않음 (멤버 목록・상세의 셔틀 여부)"""
    if not member_ids:
        return set()
    cur.execute(
        """SELECT DISTINCT sr.member_id FROM ankle_breaker.shuttle_registrations sr
             JOIN ankle_breaker.enrollments e ON e.member_id = sr.member_id AND e.group_class_id = sr.group_class_id
            WHERE sr.member_id = ANY(%s) AND e.status IN ('waiting_payment', 'paid') AND e.end_date >= %s""",
        (list(member_ids), day or kst_today()),
    )
    return {r["member_id"] for r in cur.fetchall()}


# ── 운행 (수업 회차) ──────────────────────────────────────────────────────

_SESSION_SELECT = """
SELECT s.id, s.branch_id, s.session_date, s.start_time, s.end_time, s.status, s.coach_id, s.group_class_id,
       c.name AS coach_name, gc.name AS class_name, gc.level AS class_level
  FROM ankle_breaker.class_sessions s
  JOIN ankle_breaker.group_classes gc ON gc.id = s.group_class_id
  JOIN ankle_breaker.staff c ON c.id = s.coach_id
"""

_RUN_SELECT = """
SELECT rn.*, d.name AS driver_name, v.model, v.plate_no, v.seats
  FROM ankle_breaker.shuttle_runs rn
  LEFT JOIN ankle_breaker.staff d ON d.id = rn.driver_id
  LEFT JOIN ankle_breaker.vehicles v ON v.id = rn.vehicle_id
"""


def _riders_map(cur, session_ids):
    """{(session_id, direction): [그 회차에 수강이 잡힌, 그 방향 셔틀 등록 학생]} (셔틀 등록 순서).
    location은 방향별 장소(등원 = 픽업 장소, 하원 = 드랍 장소)"""
    if not session_ids:
        return {}
    cur.execute(
        """SELECT es.session_id, sr.id AS registration_id, sr.pickup, sr.dropoff, sr.location AS pickup_location,
                  sr.location_detail, sr.dropoff_location, sr.memo,
                  m.id AS member_id, m.name, m.phone, m.birth_date,
                  gd.name AS guardian_name, gd.phone AS guardian_phone, gd.relation AS guardian_relation
             FROM ankle_breaker.enrollment_sessions es
             JOIN ankle_breaker.enrollments e ON e.id = es.enrollment_id
             JOIN ankle_breaker.shuttle_registrations sr ON sr.member_id = e.member_id AND sr.group_class_id = e.group_class_id
             JOIN ankle_breaker.members m ON m.id = e.member_id
             LEFT JOIN ankle_breaker.member_guardians gd ON gd.member_id = m.id AND gd.is_primary
            WHERE es.session_id = ANY(%s) AND es.status = 'active' AND e.status IN %s
            ORDER BY sr.id""",
        (list(session_ids), LIVE_ENROLLMENT),
    )
    out = {}
    for r in cur.fetchall():
        for d in DIRECTIONS:
            if not r[d]:
                continue
            lst = out.setdefault((r["session_id"], d), [])
            if all(x["member_id"] != r["member_id"] for x in lst):
                if d == "pickup":
                    lst.append({**r, "location": r["pickup_location"]})
                else:
                    lst.append({**r, "location": r["dropoff_location"], "location_detail": None})
    return out


def _rider(r):
    return {
        "registration_id": r["registration_id"], "member_id": r["member_id"], "name": r["name"],
        "location": r["location"], "location_detail": r["location_detail"], "memo": r["memo"],
        "phone": r["phone"], "guardian_name": r["guardian_name"], "guardian_phone": r["guardian_phone"],
        "guardian_relation": r["guardian_relation"],
        # 전화는 미성년이면 보호자 먼저(19 메시지 받는 번호와 같은 규칙)
        "call_phone": member_service.contact(r),
    }


def _vehicles(cur, branch_id):
    cur.execute(
        """SELECT v.id, v.plate_no, v.model, v.seats, v.usage, v.current_mileage,
                  (SELECT count(*) FROM ankle_breaker.vehicle_daily_checks c
                    WHERE c.vehicle_id = v.id AND c.result = 'issue' AND c.resolved_at IS NULL) AS open_issues
             FROM ankle_breaker.vehicles v
            WHERE v.branch_id = %s AND v.is_active
            ORDER BY (v.usage = 'shuttle') DESC, v.model, v.plate_no""",
        (branch_id,),
    )
    return [{**v, "label": _vehicle_label(v)} for v in cur.fetchall()]


def _vehicle_label(r):
    return f"{r['model']} {r['plate_no']}"


def _default_vehicle(vehicles):
    """셔틀용 차량(없으면 전체)이 한 대면 그 차량"""
    pool = [v for v in vehicles if v["usage"] == "shuttle"] or vehicles
    return pool[0] if len(pool) == 1 else None


def _capacity_warning(seats, count):
    if seats and count > seats:
        return f"탑승 인원 {count}명이 승차정원 {seats}명을 넘습니다."
    return None


def _run_status(run):
    if not run:
        return "planned"
    if run["ended_at"]:
        return "ended"
    if run["started_at"]:
        return "running"
    if run["safety_checked_at"]:
        return "ready"
    return "planned"


def _run_time(s):
    """운행 시각: 등원은 수업 시작, 하원은 수업 끝"""
    return s["end_time"] if s.get("direction") == "dropoff" else s["start_time"]


def _occurrences(cur, branch_id, start, end, coach_id=None, include_closed=False, session_id=None, direction=None):
    """[start, end]의 운행 [(session+direction, run|None, riders)]. 셔틀 학생이 있거나 기록이 있는 회차×방향.
    휴강 회차와 휴원(수업 시작 시각이 휴원 시간 안)은 빼고(이미 시작한 운행은 남김), include_closed면 휴원 제목을 넣어 남긴다.
    coach_id를 주면 그 코치의 운행(시작했으면 기록된 운전자, 아니면 회차 코치)만"""
    cur.execute(
        _SESSION_SELECT + """ WHERE s.class_kind = 'group' AND s.session_date BETWEEN %s AND %s
                                AND (%s::bigint IS NULL OR s.branch_id = %s) AND (%s::bigint IS NULL OR s.id = %s)
                              ORDER BY s.session_date, s.start_time, s.id""",
        (start, end, branch_id, branch_id, session_id, session_id),
    )
    sessions = cur.fetchall()
    ids = [s["id"] for s in sessions]
    riders = _riders_map(cur, ids)
    runs = {}
    if ids:
        cur.execute(_RUN_SELECT + " WHERE rn.session_id = ANY(%s)", (ids,))
        runs = {(r["session_id"], r["direction"]): r for r in cur.fetchall()}
    cmap = schedule_service.closures(cur, {s["branch_id"] for s in sessions}, start, end)
    out = []
    for s in sessions:
        for d in DIRECTIONS:
            if direction and d != direction:
                continue
            key = (s["id"], d)
            run = runs.get(key)
            started = bool(run and run["started_at"])
            if not (riders.get(key) or run):
                continue
            if s["status"] == "cancelled" and not started:
                continue
            driver = run["driver_id"] if started else s["coach_id"]
            if coach_id is not None and coach_id != driver:
                continue
            # 휴원은 수업 시작 시각으로 본다(수업이 없으면 하원도 없다)
            closed = None if started else schedule_service.closed_at(cmap, s["branch_id"], s["session_date"], s["start_time"])
            if closed and not include_closed:
                continue
            out.append(({**s, "closure": closed, "direction": d}, run, riders.get(key, [])))
    out.sort(key=lambda x: (x[0]["session_date"], _run_time(x[0]), x[0]["id"]))
    return out


def _summary(s, run, riders, vehicles, me=None):
    started = bool(run and run["started_at"])
    vehicle = None
    if run and run["vehicle_id"]:
        vehicle = {"id": run["vehicle_id"], "label": f"{run['model']} {run['plate_no']}", "seats": run["seats"]}
    elif not started:
        dv = _default_vehicle(vehicles)
        vehicle = {"id": dv["id"], "label": dv["label"], "seats": dv["seats"]} if dv else None
    driver_id = run["driver_id"] if started else s["coach_id"]
    count = len(riders)
    st = _run_status(run)
    locations = list(dict.fromkeys(r["location"] for r in riders))
    day = s["session_date"]
    d = s["direction"]
    return {
        "id": f"{s['id']}-{d}", "session_id": s["id"], "date": day.isoformat(), "weekday_label": WEEKDAYS[day.isoweekday() - 1],
        "class_name": _class_label(s["class_name"], s["class_level"]), "group_class_id": s["group_class_id"],
        "class_time": _hm(s["start_time"]), "class_end_time": _hm(s["end_time"]), "run_time": _hm(_run_time(s)),
        "direction": d, "direction_label": DIRECTIONS[d],
        "driver_id": driver_id, "driver_name": run["driver_name"] if started else s["coach_name"],
        "vehicle_id": vehicle["id"] if vehicle else None, "vehicle_label": vehicle["label"] if vehicle else None,
        "seats": vehicle["seats"] if vehicle else None,
        "rider_count": count, "locations_text": " · ".join(locations),
        "warning": _capacity_warning(vehicle["seats"] if vehicle else None, count),
        "run_status": st, "run_status_label": RUN_STATUSES[st],
        "closure": s.get("closure"), "cancelled": s["status"] == "cancelled",
        "mine": me is not None and me == driver_id,
    }


def _scope_coach(branch_id):
    """원장・매니저는 전체(None), 코치는 본인 운행만"""
    return None if enrollment_service.is_manager(branch_id) else _actor()


def week(branch_id, start):
    end = start + timedelta(days=6)
    me = _actor()
    with get_db() as cur:
        occ = _occurrences(cur, branch_id, start, end, coach_id=_scope_coach(branch_id), include_closed=True)
        vehicles = _vehicles(cur, branch_id)
    days = {d.isoformat(): [] for d in _days(start, end)}
    for s, run, riders in occ:
        days[s["session_date"].isoformat()].append(_summary(s, run, riders, vehicles, me))
    for runs in days.values():
        runs.sort(key=lambda x: (not x["mine"], x["run_time"], x["id"]))
    return {"start": start.isoformat(), "end": end.isoformat(), "days": [{"date": d, "runs": rs} for d, rs in days.items()]}


def _session_row(cur, branch_id, sid):
    cur.execute(_SESSION_SELECT + " WHERE s.id = %s AND s.branch_id = %s AND s.class_kind = 'group'", (sid, branch_id))
    s = cur.fetchone()
    if not s:
        raise _not_found("수업 회차")
    return s


def _direction(direction):
    if direction not in DIRECTIONS:
        raise _not_found("운행")
    return direction


def _run_row(cur, sid, direction, lock=False):
    cur.execute(_RUN_SELECT + " WHERE rn.session_id = %s AND rn.direction = %s" + (" FOR UPDATE OF rn" if lock else ""), (sid, direction))
    return cur.fetchone()


def _closure(cur, s):
    cmap = schedule_service.closures(cur, [s["branch_id"]], s["session_date"], s["session_date"])
    return schedule_service.closed_at(cmap, s["branch_id"], s["session_date"], s["start_time"])


def _merge(x, rec):
    x.update(
        status=rec["status"] if rec else None,
        status_label=RIDER_STATUSES.get(rec["status"]) if rec else None,
        boarded_at=iso(rec["boarded_at"]) if rec else None,
        dropped_at=iso(rec["dropped_at"]) if rec else None,
        absent_at=iso(rec["absent_at"]) if rec else None,
        notified_at=iso(rec["notified_at"]) if rec else None,
    )
    return x


def get_run(branch_id, sid, direction="pickup"):
    direction = _direction(direction)
    with get_db() as cur:
        s = {**_session_row(cur, branch_id, sid), "direction": direction}
        run = _run_row(cur, sid, direction)
        started = bool(run and run["started_at"])
        closure = None if started else _closure(cur, s)
        riders = _riders_map(cur, [sid]).get((sid, direction), [])
        vehicles = _vehicles(cur, branch_id)
        records, names = {}, {}
        if run:
            cur.execute(
                """SELECT rr.*, m.name FROM ankle_breaker.shuttle_run_riders rr
                     JOIN ankle_breaker.members m ON m.id = rr.member_id WHERE rr.run_id = %s""",
                (run["id"],),
            )
            records = {x["member_id"]: x for x in cur.fetchall()}
            ids = [i for i in (run["safety_checked_by"], run["started_by"], run["ended_by"]) if i]
            if ids:
                cur.execute("SELECT id, name FROM ankle_breaker.staff WHERE id = ANY(%s)", (ids,))
                names = {x["id"]: x["name"] for x in cur.fetchall()}
    out = _summary({**s, "closure": closure}, run, riders, vehicles, _actor())
    items = [_merge(_rider(r), records.get(r["member_id"])) for r in riders]
    planned = {x["member_id"] for x in items}
    # 기록은 있는데 지금은 이 회차 학생이 아닌 경우(보강・취소 등으로 빠짐)
    extra = [
        _merge({"registration_id": rec["registration_id"], "member_id": rec["member_id"], "name": rec["name"], "location": rec["location"],
                "location_detail": None, "memo": None, "phone": None, "guardian_name": None, "guardian_phone": None,
                "guardian_relation": None, "call_phone": None, "removed": True}, rec)
        for mid, rec in records.items() if mid not in planned
    ]
    st = _run_status(run)
    out.update(
        riders=items + extra,
        run_id=run["id"] if run else None,
        safety_checked_at=iso(run["safety_checked_at"]) if run else None,
        safety_checked_by_name=names.get(run["safety_checked_by"]) if run else None,
        started_at=iso(run["started_at"]) if run else None,
        inside_checked_at=iso(run["inside_checked_at"]) if run else None,
        ended_at=iso(run["ended_at"]) if run else None,
        ended_by_name=names.get(run["ended_by"]) if run else None,
        not_dropped=[x["name"] for x in items + extra if x["status"] == "boarded"],
        can_start=s["session_date"] <= kst_today() and not closure and s["status"] != "cancelled",
        need_vehicle=st in ("planned", "ready") and not out["vehicle_id"],
    )
    return out


def _open_run(cur, branch_id, sid, direction):
    """기록 행을 (없으면 만들어) 잠근다"""
    direction = _direction(direction)
    s = {**_session_row(cur, branch_id, sid), "direction": direction}
    if s["session_date"] > kst_today():
        raise ApiError(409, "CONFLICT", "아직 운행할 날짜가 아닙니다.")
    cur.execute(
        """INSERT INTO ankle_breaker.shuttle_runs (session_id, direction, run_date) VALUES (%s, %s, %s)
           ON CONFLICT (session_id, direction) DO NOTHING""",
        (sid, direction, s["session_date"]),
    )
    run = _run_row(cur, sid, direction, lock=True)
    if not run["started_at"]:
        if s["status"] == "cancelled":
            raise ApiError(409, "CONFLICT", "휴강한 수업이라 운행하지 않습니다.")
        closed = _closure(cur, s)
        if closed:
            raise ApiError(409, "CONFLICT", f"휴원일에는 운행하지 않습니다(학원일정: {closed}).")
    return s, run


def safety_check(branch_id, sid, direction="pickup"):
    with get_db() as cur:
        _s, run = _open_run(cur, branch_id, sid, direction)
        if not run["safety_checked_at"]:
            cur.execute("UPDATE ankle_breaker.shuttle_runs SET safety_checked_at = now(), safety_checked_by = %s WHERE id = %s",
                        (_actor(), run["id"]))
    return get_run(branch_id, sid, direction)


def start_run(branch_id, sid, data, direction="pickup"):
    data = data if isinstance(data, dict) else {}
    with get_db() as cur:
        s, run = _open_run(cur, branch_id, sid, direction)
        if not run["safety_checked_at"]:
            raise ApiError(409, "CONFLICT", "운행 전에 안전수칙 확인을 하세요.")
        if run["started_at"]:
            raise ApiError(409, "CONFLICT", "이미 시작한 운행입니다.")
        vehicles = _vehicles(cur, branch_id)
        vid = data.get("vehicle_id")
        if vid in (None, ""):
            dv = _default_vehicle(vehicles)
            vid = dv["id"] if dv else None
        if not vid:
            raise _err("vehicle_id", "운행할 차량을 선택하세요.")
        if not isinstance(vid, int) or isinstance(vid, bool) or vid not in {v["id"] for v in vehicles}:
            raise _err("vehicle_id", "이 지점의 차량을 선택하세요.")
        cur.execute(
            "UPDATE ankle_breaker.shuttle_runs SET started_at = now(), started_by = %s, driver_id = %s, vehicle_id = %s WHERE id = %s",
            (_actor(), s["coach_id"], vid, run["id"]),
        )
    return get_run(branch_id, sid, direction)


def end_run(branch_id, sid, data, direction="pickup"):
    if not (isinstance(data, dict) and data.get("inside_checked") is True):
        raise _err("inside_checked", "차량 내부 잔류 아동 확인을 체크하세요.")
    with get_db() as cur:
        _s, run = _open_run(cur, branch_id, sid, direction)
        if not run["started_at"]:
            raise ApiError(409, "CONFLICT", "시작하지 않은 운행입니다.")
        if run["ended_at"]:
            raise ApiError(409, "CONFLICT", "이미 종료한 운행입니다.")
        cur.execute(
            """SELECT m.name FROM ankle_breaker.shuttle_run_riders rr JOIN ankle_breaker.members m ON m.id = rr.member_id
                WHERE rr.run_id = %s AND rr.status = 'boarded' ORDER BY m.name""",
            (run["id"],),
        )
        left = [x["name"] for x in cur.fetchall()]
        if left:
            raise ApiError(409, "CONFLICT", f"하차 기록이 없는 학생이 있습니다: {', '.join(left)}")
        cur.execute(
            "UPDATE ankle_breaker.shuttle_runs SET inside_checked_at = now(), ended_at = now(), ended_by = %s WHERE id = %s",
            (_actor(), run["id"]),
        )
    return get_run(branch_id, sid, direction)


RIDER_ACTIONS = ("board", "drop", "absent", "reset")


def rider_action(branch_id, sid, member_id, data, direction="pickup"):
    data = data if isinstance(data, dict) else {}
    action = data.get("action")
    if action not in RIDER_ACTIONS:
        raise _err("action", "처리할 내용을 선택하세요.")
    sent = None
    with get_db() as cur:
        _s, run = _open_run(cur, branch_id, sid, direction)
        if not run["started_at"]:
            raise ApiError(409, "CONFLICT", "운행을 시작한 뒤 체크하세요.")
        if run["ended_at"]:
            raise ApiError(409, "CONFLICT", "종료한 운행입니다.")
        cur.execute("SELECT * FROM ankle_breaker.shuttle_run_riders WHERE run_id = %s AND member_id = %s FOR UPDATE",
                    (run["id"], member_id))
        rec = cur.fetchone()
        reg = None
        if not rec:
            reg = next((x for x in _riders_map(cur, [sid]).get((sid, run["direction"]), []) if x["member_id"] == member_id), None)
            if not reg:
                raise _not_found("이 운행의 학생")
        st = rec["status"] if rec else None
        if action == "reset":
            if rec:
                cur.execute("DELETE FROM ankle_breaker.shuttle_run_riders WHERE id = %s", (rec["id"],))
        elif action == "board":
            if st == "dropped":
                raise ApiError(409, "CONFLICT", "이미 하차한 학생입니다.")
            if st != "boarded":
                rec = _upsert_rider(cur, run, rec, reg, member_id, "status = 'boarded', boarded_at = now(), boarded_by = %(by)s, absent_at = NULL")
        elif action == "absent":
            if st in ("boarded", "dropped"):
                raise ApiError(409, "CONFLICT", "탑승한 학생은 미탑승으로 바꿀 수 없습니다. 먼저 체크를 취소하세요.")
            rec = _upsert_rider(cur, run, rec, reg, member_id, "status = 'absent', absent_at = now()")
        else:  # drop
            if st != "boarded":
                raise ApiError(409, "CONFLICT", "탑승 체크한 학생만 하차할 수 있습니다.")
            rec = _upsert_rider(cur, run, rec, reg, member_id, "status = 'dropped', dropped_at = now(), dropped_by = %(by)s")
            if data.get("notify"):
                m = member_service.get_member_row(cur, branch_id, member_id)
                sent = member_service.notify(
                    branch_id, m, "SHUTTLE_DROPPED", {"하차시각": kst_now().strftime("%H:%M"),
                                                      "장소": rec["location"] if run["direction"] == "dropoff" and rec["location"] else "학원"},
                    automatic=False, soft=True, source=("shuttle_run_rider", rec["id"]),
                )
                if sent and not sent.get("error"):
                    cur.execute("UPDATE ankle_breaker.shuttle_run_riders SET notified_at = now() WHERE id = %s", (rec["id"],))
    out = get_run(branch_id, sid, direction)
    out["sent"] = sent
    return out


def _upsert_rider(cur, run, rec, reg, member_id, sets):
    by = _actor()
    if rec:
        cur.execute(f"UPDATE ankle_breaker.shuttle_run_riders SET {sets} WHERE id = %(id)s RETURNING *", {"id": rec["id"], "by": by})
        return cur.fetchone()
    cur.execute(
        "INSERT INTO ankle_breaker.shuttle_run_riders (run_id, member_id, registration_id, location, status) "
        "VALUES (%(run)s, %(m)s, %(reg)s, %(loc)s, 'absent') RETURNING id",
        {"run": run["id"], "m": member_id, "reg": reg["registration_id"], "loc": _place(reg["location"], reg["location_detail"])},
    )
    rid = cur.fetchone()["id"]
    cur.execute(f"UPDATE ankle_breaker.shuttle_run_riders SET {sets} WHERE id = %(id)s RETURNING *", {"id": rid, "by": by})
    return cur.fetchone()


# ── 다른 기능용 (코치 일정 23, 긴급 25, 운영현황 30, 멤버 19) ──────────────

def coach_runs(branch_id, coach_id, start, end):
    """코치가 운전하는 운행(자기 수업 전 등원・수업 뒤 하원). branch_id=None이면 전 지점"""
    with get_db() as cur:
        occ = _occurrences(cur, branch_id, start, end, coach_id=coach_id)
    return [{
        "date": s["session_date"].isoformat(), "session_id": s["id"], "class_time": _hm(s["start_time"]),
        "run_time": _hm(_run_time(s)), "direction": s["direction"],
        "class_name": _class_label(s["class_name"], s["class_level"]), "direction_label": DIRECTIONS[s["direction"]],
        "locations_text": " · ".join(dict.fromkeys(r["location"] for r in riders)), "rider_count": len(riders),
        "run_status": _run_status(run),
    } for s, run, riders in occ]


def member_rides(cur, member_id):
    """멤버의 셔틀 실제 운행 기록(탑승・하차・미탑승). 멤버 상세 캘린더(19)에 표시한다(예정은 넣지 않음)"""
    cur.execute(
        """SELECT rr.status, rr.location, rr.boarded_at, rr.dropped_at, rr.absent_at, rn.run_date, rn.session_id, rn.direction,
                  s.start_time, s.end_time, gc.name AS class_name, gc.level AS class_level, v.model, v.plate_no, d.name AS driver_name
             FROM ankle_breaker.shuttle_run_riders rr
             JOIN ankle_breaker.shuttle_runs rn ON rn.id = rr.run_id
             JOIN ankle_breaker.class_sessions s ON s.id = rn.session_id
             JOIN ankle_breaker.group_classes gc ON gc.id = s.group_class_id
             LEFT JOIN ankle_breaker.vehicles v ON v.id = rn.vehicle_id
             LEFT JOIN ankle_breaker.staff d ON d.id = rn.driver_id
            WHERE rr.member_id = %s
            ORDER BY rn.run_date, s.start_time, rn.direction DESC""",
        (member_id,),
    )
    return [{
        "date": r["run_date"].isoformat(), "session_id": r["session_id"], "class_time": _hm(r["start_time"]),
        "run_time": _hm(r["end_time"] if r["direction"] == "dropoff" else r["start_time"]), "direction": r["direction"],
        "class_name": _class_label(r["class_name"], r["class_level"]), "direction_label": DIRECTIONS[r["direction"]],
        "vehicle_label": f"{r['model']} {r['plate_no']}" if r["plate_no"] else None, "driver_name": r["driver_name"],
        "location": r["location"], "status": r["status"], "status_label": RIDER_STATUSES[r["status"]],
        "boarded_at": iso(r["boarded_at"]), "dropped_at": iso(r["dropped_at"]), "absent_at": iso(r["absent_at"]),
    } for r in cur.fetchall()]


def riders_on(branch_id, day):
    """그날 운행별 셔틀 학생(연락처 포함). branch_id=None이면 전 지점"""
    with get_db() as cur:
        occ = _occurrences(cur, branch_id, day, day)
    out = []
    for s, run, riders in occ:
        name = _class_label(s["class_name"], s["class_level"])
        driver = run["driver_name"] if run and run["started_at"] else s["coach_name"]
        d = s["direction"]
        out.append({
            "session_id": s["id"], "direction": d, "direction_label": DIRECTIONS[d], "key": f"{s['id']}-{d}",
            "class_time": _hm(s["start_time"]), "run_time": _hm(_run_time(s)), "class_name": name, "driver_name": driver,
            "title": f"셔틀 {DIRECTIONS[d]} · {name} {_hm(s['start_time'])} 수업 · {driver}",
            "riders": [{"member_id": r["member_id"], "name": r["name"], "location": _place(r["location"], r["location_detail"]),
                        "phone": r["phone"], "guardian_phone": r["guardian_phone"], "guardian_name": r["guardian_name"]} for r in riders],
        })
    return out


# ── 선택 목록 ─────────────────────────────────────────────────────────────

def options(branch_id):
    with get_db() as cur:
        vehicles = _vehicles(cur, branch_id)
    dv = _default_vehicle(vehicles)
    return {
        "vehicles": vehicles, "default_vehicle_id": dv["id"] if dv else None,
        "is_manager": enrollment_service.is_manager(branch_id), "me": _actor(), "today": kst_today().isoformat(),
    }


# ── 차량 점검 ─────────────────────────────────────────────────────────────

def period_key(frequency, day):
    if frequency == "daily":
        return day.isoformat()
    if frequency == "weekly":
        y, w, _ = day.isocalendar()
        return f"{y}-W{w:02d}"
    return day.strftime("%Y-%m")


def _period_text(frequency, day):
    if frequency == "daily":
        return "오늘" if day == kst_today() else day.isoformat()
    if frequency == "weekly":
        mon = day - timedelta(days=day.weekday())
        return f"{mon.strftime('%m.%d')} ~ {(mon + timedelta(days=6)).strftime('%m.%d')}"
    return f"{day.year}년 {day.month}월"


def _vehicle_check(cur, branch_id, vehicle_id):
    cur.execute("SELECT * FROM ankle_breaker.vehicles WHERE id = %s AND branch_id = %s", (vehicle_id, branch_id))
    v = cur.fetchone()
    if not v:
        raise _not_found("차량")
    return v


_CHECK_SELECT = """
SELECT c.*, s.name AS checked_by_name, f.id AS f_id, f.original_filename AS f_name, f.content_type AS f_type
  FROM ankle_breaker.vehicle_daily_checks c
  LEFT JOIN ankle_breaker.staff s ON s.id = c.checked_by
  LEFT JOIN ankle_breaker.files f ON f.id = c.photo_file_id
"""


def _check(c):
    return {
        "id": c["id"], "vehicle_id": c["vehicle_id"], "item_id": c["item_id"], "check_date": c["check_date"].isoformat(),
        "period_key": c["period_key"], "result": c["result"], "mileage": c["mileage"], "note": c["note"],
        "photo": {"id": c["f_id"], "original_filename": c["f_name"], "content_type": c["f_type"]} if c["f_id"] else None,
        "checked_by_name": c["checked_by_name"], "checked_at": iso(c["checked_at"]), "resolved_at": iso(c["resolved_at"]),
    }


def _due_items(cur, v, day):
    """연・다년 주기 정비 항목 중 정비 필요(다음 예정일・거리 초과). 이력이 없으면 판단하지 않는다"""
    cur.execute(
        """SELECT i.id, i.name, i.frequency, i.interval_km, last.maintained_on, last.mileage
             FROM ankle_breaker.vehicle_maintenance_items i
             LEFT JOIN LATERAL (
                  SELECT r.maintained_on, r.mileage FROM ankle_breaker.vehicle_maintenance_records r
                    JOIN ankle_breaker.vehicle_maintenance_record_items ri ON ri.record_id = r.id
                   WHERE r.vehicle_id = %s AND ri.item_id = i.id
                   ORDER BY r.maintained_on DESC, r.id DESC LIMIT 1) last ON true
            WHERE i.is_active AND i.frequency = ANY(%s)
            ORDER BY i.sort_order, i.id""",
        (v["id"], list(LONG_CYCLE)),
    )
    due, unknown = [], 0
    for i in cur.fetchall():
        if not i["maintained_on"]:
            unknown += 1
            continue
        years = LONG_CYCLE[i["frequency"]]
        try:
            next_date = i["maintained_on"].replace(year=i["maintained_on"].year + years)
        except ValueError:  # 2월 29일
            next_date = i["maintained_on"].replace(year=i["maintained_on"].year + years, day=28)
        next_km = (i["mileage"] + i["interval_km"]) if (i["interval_km"] and i["mileage"] is not None) else None
        reasons = []
        if next_date <= day:
            reasons.append(f"예정일 {next_date.isoformat()} 지남")
        if next_km is not None and v["current_mileage"] >= next_km:
            reasons.append(f"주행거리 {next_km:,}km 넘음")
        if reasons:
            due.append({"id": i["id"], "name": i["name"], "frequency": i["frequency"], "last_date": i["maintained_on"].isoformat(),
                        "last_mileage": i["mileage"], "next_date": next_date.isoformat(), "next_km": next_km,
                        "reason": " · ".join(reasons)})
    return due, unknown


def check_board(branch_id, vehicle_id, day):
    with get_db() as cur:
        v = _vehicle_check(cur, branch_id, vehicle_id)
        cur.execute(
            "SELECT id, name, frequency, note FROM ankle_breaker.vehicle_maintenance_items WHERE is_active AND frequency = ANY(%s) ORDER BY sort_order, id",
            (list(INSPECTION),),
        )
        items = cur.fetchall()
        keys = list({period_key(fq, day) for fq in INSPECTION})
        cur.execute(_CHECK_SELECT + " WHERE c.vehicle_id = %s AND c.period_key = ANY(%s)", (vehicle_id, keys))
        checks = {(c["item_id"], c["period_key"]): c for c in cur.fetchall()}
        cur.execute(
            _CHECK_SELECT.replace("SELECT c.*,", "SELECT c.*, i.name AS item_name,")
            .replace("FROM ankle_breaker.vehicle_daily_checks c", "FROM ankle_breaker.vehicle_daily_checks c JOIN ankle_breaker.vehicle_maintenance_items i ON i.id = c.item_id")
            + " WHERE c.vehicle_id = %s AND c.result = 'issue' AND c.resolved_at IS NULL ORDER BY c.checked_at DESC",
            (vehicle_id,),
        )
        issues = [{**_check(c), "item_name": c["item_name"]} for c in cur.fetchall()]
        due, unknown = _due_items(cur, v, day)
    groups = []
    for fq in INSPECTION:
        rows = []
        for i in items:
            if i["frequency"] != fq:
                continue
            c = checks.get((i["id"], period_key(fq, day)))
            rows.append({"item_id": i["id"], "name": i["name"], "note": i["note"], "check": _check(c) if c else None})
        groups.append({"frequency": fq, "period_text": _period_text(fq, day), "items": rows,
                       "done": sum(1 for x in rows if x["check"]), "total": len(rows)})
    return {
        "vehicle": {"id": v["id"], "label": _vehicle_label(v), "current_mileage": v["current_mileage"], "seats": v["seats"]},
        "date": day.isoformat(), "groups": groups, "open_issues": issues, "due": due, "unknown_count": unknown,
    }


def save_check(branch_id, data):
    f = Form(data)
    vals = {
        "vehicle_id": f.ref("vehicle_id", "차량", required=True),
        "item_id": f.ref("item_id", "점검 항목", required=True),
        "check_date": f.day("check_date", "점검일") or kst_today(),
        "result": f.choice("result", "결과", ("ok", "issue"), default="ok"),
        "mileage": f.integer("mileage", "주행거리", lo=0, hi=9_999_999),
        "note": f.text("note", "메모", 500),
    }
    if vals["check_date"] > kst_today():
        f.errors["check_date"] = "오늘 이후 날짜는 체크할 수 없습니다."
    if vals["result"] == "issue" and not vals["note"]:
        f.errors["note"] = "이상 내용을 입력하세요."
    f.check()
    photo = file_service.check_attachable(data.get("photo_file_id"), "vehicle_check_photo", branch_id)
    with get_db() as cur:
        _vehicle_check(cur, branch_id, vals["vehicle_id"])
        cur.execute("SELECT frequency FROM ankle_breaker.vehicle_maintenance_items WHERE id = %s AND is_active", (vals["item_id"],))
        it = cur.fetchone()
        if not it or it["frequency"] not in INSPECTION:
            raise _err("item_id", "매일・매주・매월 점검 항목을 선택하세요.")
        key = period_key(it["frequency"], vals["check_date"])
        cur.execute(
            """INSERT INTO ankle_breaker.vehicle_daily_checks
                      (vehicle_id, item_id, check_date, period_key, result, mileage, note, photo_file_id, checked_by)
               VALUES (%(vehicle_id)s, %(item_id)s, %(check_date)s, %(key)s, %(result)s, %(mileage)s, %(note)s, %(photo)s, %(by)s)
               ON CONFLICT (vehicle_id, item_id, period_key) DO UPDATE
                  SET check_date = EXCLUDED.check_date, result = EXCLUDED.result, mileage = EXCLUDED.mileage, note = EXCLUDED.note,
                      photo_file_id = EXCLUDED.photo_file_id, checked_by = EXCLUDED.checked_by, checked_at = now(),
                      resolved_at = NULL, resolved_by = NULL
               RETURNING id""",
            {**vals, "key": key, "photo": photo, "by": _actor()},
        )
        cid = cur.fetchone()["id"]
        vehicle_service._bump_mileage(cur, vals["vehicle_id"], vals["mileage"])
        cur.execute(_CHECK_SELECT + " WHERE c.id = %s", (cid,))
        return _check(cur.fetchone())


def _owned_check(cur, branch_id, cid):
    cur.execute(
        """SELECT c.* FROM ankle_breaker.vehicle_daily_checks c JOIN ankle_breaker.vehicles v ON v.id = c.vehicle_id
            WHERE c.id = %s AND v.branch_id = %s""",
        (cid, branch_id),
    )
    c = cur.fetchone()
    if not c:
        raise _not_found("점검 기록")
    return c


def delete_check(branch_id, cid):
    with get_db() as cur:
        _owned_check(cur, branch_id, cid)
        cur.execute("DELETE FROM ankle_breaker.vehicle_daily_checks WHERE id = %s", (cid,))


def resolve_check(branch_id, cid):
    with get_db() as cur:
        c = _owned_check(cur, branch_id, cid)
        if c["result"] != "issue":
            raise ApiError(409, "CONFLICT", "이상 있음 기록만 해결 처리할 수 있습니다.")
        cur.execute("UPDATE ankle_breaker.vehicle_daily_checks SET resolved_at = now(), resolved_by = %s WHERE id = %s AND resolved_at IS NULL",
                    (_actor(), cid))
        cur.execute(_CHECK_SELECT + " WHERE c.id = %s", (cid,))
        return _check(cur.fetchone())


# ── 정비 일정 (학원일정 29의 vehicle_maintenance) ──────────────────────────

def maintenance(branch_id, start, end):
    _range(start, end)
    items = schedule_service.list_schedule(branch_id, start, end, ["vehicle_maintenance"])["items"]
    ids = list({it["source_id"] for it in items})
    done = {}
    if ids:
        with get_db() as cur:
            cur.execute(
                """SELECT d.event_id, d.occur_date, r.id, r.maintained_on, r.mileage, r.cost
                     FROM ankle_breaker.shuttle_maintenance_done d
                     JOIN ankle_breaker.vehicle_maintenance_records r ON r.id = d.record_id
                    WHERE d.event_id = ANY(%s)""",
                (ids,),
            )
            done = {(x["event_id"], x["occur_date"].isoformat()): x for x in cur.fetchall()}
    out = []
    for it in items:
        rec = done.get((it["source_id"], it["occurrence_date"]))
        ev = it["event"]
        out.append({
            "key": it["key"], "event_id": it["source_id"], "date": it["occurrence_date"], "title": it["title"],
            "vehicle_id": ev["vehicle_id"], "vehicle_label": ev["vehicle_label"],
            "item_ids": ev["maintenance_item_ids"], "item_names": ev["maintenance_item_names"],
            "shop_id": ev["shop_id"], "shop_name": ev["shop_name"], "memo": ev["content"],
            "repeat": ev["repeat_rule"] != "none", "created_by_name": ev["created_by_name"],
            "done": {"record_id": rec["id"], "maintained_on": rec["maintained_on"].isoformat(), "mileage": rec["mileage"],
                     "cost": rec["cost"]} if rec else None,
        })
    return {"items": out}


def maintenance_options(branch_id):
    with get_db() as cur:
        vehicles = _vehicles(cur, branch_id)
        # 매일・매주・매월은 점검(차량 점검 탭), 정비 일정은 그 밖의 정비 항목
        cur.execute(
            "SELECT id, name, frequency FROM ankle_breaker.vehicle_maintenance_items WHERE is_active AND NOT frequency = ANY(%s) ORDER BY sort_order, id",
            (list(INSPECTION),),
        )
        items = cur.fetchall()
    return {"vehicles": vehicles, "items": items, "shops": vehicle_service.list_shops(branch_id, False)}


def _event_payload(cur, data):
    f = Form(data)
    v = {
        "date": f.day("date", "날짜", required=True),
        "vehicle_id": f.ref("vehicle_id", "차량", required=True),
        "shop_id": f.ref("shop_id", "정비업체"),
        "memo": f.text("memo", "메모", 2000),
        "title": f.text("title", "제목", 100),
    }
    ids = data.get("item_ids") if isinstance(data, dict) else None
    if not isinstance(ids, list) or not ids or not all(isinstance(i, int) and not isinstance(i, bool) for i in ids):
        f.errors["item_ids"] = "정비 항목을 하나 이상 선택하세요."
        ids = []
    f.check()
    ids = list(dict.fromkeys(ids))
    title = v["title"]
    if not title:
        cur.execute("SELECT name FROM ankle_breaker.vehicle_maintenance_items WHERE id = ANY(%s) ORDER BY sort_order", (ids,))
        names = [r["name"] for r in cur.fetchall()]
        title = (f"정비 · {', '.join(names)}" if names else "차량 정비")[:100]
    return {
        "type": "vehicle_maintenance", "title": title, "content": v["memo"], "all_day": True,
        "start_date": v["date"].isoformat(), "end_date": v["date"].isoformat(), "repeat_rule": "none",
        "audience": "all", "vehicle_id": v["vehicle_id"], "maintenance_item_ids": ids, "shop_id": v["shop_id"],
    }


def _maint_event(cur, branch_id, event_id):
    cur.execute("SELECT * FROM ankle_breaker.schedule_events WHERE id = %s AND branch_id = %s AND type = 'vehicle_maintenance'",
                (event_id, branch_id))
    e = cur.fetchone()
    if not e:
        raise _not_found("정비 일정")
    return e


def create_maintenance(branch_id, data):
    with get_db() as cur:
        payload = _event_payload(cur, data)
    return schedule_service.create_event(branch_id, payload)


def update_maintenance(branch_id, event_id, data):
    with get_db() as cur:
        e = _maint_event(cur, branch_id, event_id)
        if e["repeat_rule"] != "none":
            raise ApiError(409, "CONFLICT", "반복 정비 일정은 학원일정에서 수정하세요.")
        cur.execute("SELECT 1 FROM ankle_breaker.shuttle_maintenance_done WHERE event_id = %s", (event_id,))
        if cur.fetchone():
            raise ApiError(409, "CONFLICT", "완료한 정비 일정은 수정할 수 없습니다.")
        payload = _event_payload(cur, data)
    return schedule_service.update_event(branch_id, event_id, payload)


def delete_maintenance(branch_id, event_id):
    with get_db() as cur:
        e = _maint_event(cur, branch_id, event_id)
        if e["repeat_rule"] != "none":
            raise ApiError(409, "CONFLICT", "반복 정비 일정은 학원일정에서 삭제하세요.")
        cur.execute("SELECT 1 FROM ankle_breaker.shuttle_maintenance_done WHERE event_id = %s", (event_id,))
        if cur.fetchone():
            raise ApiError(409, "CONFLICT", "완료한 정비 일정은 삭제할 수 없습니다. 정비 이력은 차량 관리에서 고치세요.")
    schedule_service.delete_event(branch_id, event_id)


def complete_maintenance(branch_id, event_id, data):
    """정비 일정 완료 → 정비 이력(04) + 정비 비용 지출(28)"""
    data = data if isinstance(data, dict) else {}
    with get_db() as cur:
        e = _maint_event(cur, branch_id, event_id)
        f = Form(data)
        occur = f.day("occur_date", "일정 날짜") or e["start_date"]
        f.check()
        if occur not in schedule_service.occurrences(e, occur, occur):
            raise _err("occur_date", "정비 일정의 날짜를 확인하세요.")
        cur.execute("SELECT 1 FROM ankle_breaker.shuttle_maintenance_done WHERE event_id = %s AND occur_date = %s FOR UPDATE",
                    (event_id, occur))
        if cur.fetchone():
            raise ApiError(409, "CONFLICT", "이미 완료한 정비 일정입니다.")
        if not e["vehicle_id"]:
            raise _err("vehicle_id", "정비 일정에 차량이 없습니다.")
        rec_data = {
            "vehicle_id": e["vehicle_id"], "maintained_on": data.get("maintained_on") or occur.isoformat(),
            "mileage": data.get("mileage"), "shop_id": e["shop_id"], "cost": data.get("cost"), "note": data.get("note") or e["content"],
            "item_ids": data.get("item_ids") or list(e["maintenance_item_ids"]),
        }
        v, item_ids = vehicle_service._record_values(cur, rec_data, branch_id)
        v["file_id"] = file_service.check_attachable(data.get("file_id"), "shuttle_receipt", branch_id)
        cur.execute(
            """INSERT INTO ankle_breaker.vehicle_maintenance_records
                      (vehicle_id, maintained_on, mileage, shop_id, cost, note, file_id, created_by)
               VALUES (%(vehicle_id)s, %(maintained_on)s, %(mileage)s, %(shop_id)s, %(cost)s, %(note)s, %(file_id)s, %(by)s)
               RETURNING id""",
            {**v, "by": _actor()},
        )
        record_id = cur.fetchone()["id"]
        vehicle_service._save_record_items(cur, record_id, item_ids)
        vehicle_service._bump_mileage(cur, v["vehicle_id"], v["mileage"])
        finance_service.sync_source(cur, "vehicle_maintenance", record_id)  # 정비 비용 → 지출 (28)
        cur.execute("INSERT INTO ankle_breaker.shuttle_maintenance_done (event_id, occur_date, record_id) VALUES (%s, %s, %s)",
                    (event_id, occur, record_id))
    return {"record_id": record_id}


# ── 조회 전용 (04) ────────────────────────────────────────────────────────

def safety_rules():
    return vehicle_service.list_rules(False)


def shops(branch_id):
    return vehicle_service.list_shops(branch_id, False)


def parse_day(v, default=None):
    if not v:
        return default
    try:
        return date.fromisoformat(str(v)[:10])
    except ValueError:
        raise ApiError(400, "VALIDATION_ERROR", "날짜가 올바르지 않습니다.") from None

