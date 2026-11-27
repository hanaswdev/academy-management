"""셔틀 (21_SHUTTLE.md). 지점별, 모바일 우선.

- 셔틀 등록: 멤버 상세(19)에서 요일마다 등원(pickup)/귀가(drop), 시간, 위치, 기간을 넣는다.
- 운행(노선): 차량 + 요일 + 출발 시간 + 구분. 원장・매니저가 만들고 정류장 순서와 학생(셔틀 등록)을 배정한다.
  배정은 수강 중(체험 포함, 취소・종료 아님)인 멤버만. 승차정원을 넘으면 경고만 한다.
- 운행 기록(날짜별): 안전수칙 확인(1회) → 운행 시작 → 학생별 탑승・하차・미탑승(시각 기록) → 운행 종료
  (차량 내부 잔류 아동 확인 필수, 탑승했는데 하차 기록이 없으면 종료 불가). 하차 시 SHUTTLE_DROPPED 알림(선택).
- 차량 점검: 정비 항목(04) 중 매일・매주・매월 항목을 기간마다 한 번 체크. 이상 있음은 운영현황(30)용으로 남긴다.
  연・다년 항목은 정비 이력으로 "정비 필요"만 계산한다.
- 정비 일정: schedule_events(type=vehicle_maintenance, 29)를 그대로 쓴다. 완료하면 정비 이력(04)과 지출(28)을 만든다.
- 다른 기능용: coach_runs(코치 일정 23), riders_on(긴급 25).
"""
from datetime import date, time, timedelta

from flask import g

from handler.db_handler import get_db
from handler.response_handler import ApiError, iso
from services import enrollment_service, file_service, finance_service, member_service, schedule_service, staff_service, vehicle_service
from utils.clock import now as kst_now, today as kst_today
from utils.forms import Form

DIRECTIONS = {"pickup": "등원", "drop": "귀가"}
WEEKDAYS = "월화수목금토일"  # ISO 요일 1~7
RIDER_STATUSES = {"boarded": "탑승", "dropped": "하차", "absent": "미탑승"}
RUN_STATUSES = {"planned": "예정", "ready": "출발 준비", "running": "운행중", "ended": "운행 종료"}
INSPECTION = ("daily", "weekly", "monthly")
LONG_CYCLE = {"yearly": 1, "2y": 2, "3y": 3, "5y": 5}
MAX_RANGE_DAYS = 100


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


def _time(f, key, label):
    v = f.data.get(key)
    if v in (None, ""):
        f.errors[key] = f"{label}을(를) 선택하세요."
        return None
    try:
        return time.fromisoformat(str(v)[:5])
    except ValueError:
        f.errors[key] = "시각이 올바르지 않습니다."
        return None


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


def _active_members(cur, member_ids):
    """수강 중(체험 포함)인 멤버 id. 멤버 상태 계산(19)을 그대로 쓴다"""
    ids = list(set(member_ids))
    if not ids:
        return set()
    sums = enrollment_service.summaries(cur, ids)
    return {mid for mid, ens in sums.items() if member_service.member_status(ens) in ("active", "trial")}


def _live(reg, day):
    return (reg["start_date"] is None or reg["start_date"] <= day) and (reg["end_date"] is None or reg["end_date"] >= day)


# ── 셔틀 등록 (멤버 상세) ────────────────────────────────────────────────

_REG_SELECT = """
SELECT sr.*, m.name AS member_name, m.phone, gd.name AS guardian_name, gd.phone AS guardian_phone,
       gd.relation AS guardian_relation,
       x.stop_id, rt.id AS route_id, rt.depart_time AS route_time, rt.is_active AS route_active, st.seq AS stop_seq,
       v.plate_no AS route_plate, v.model AS route_model
  FROM ankle_breaker.shuttle_registrations sr
  JOIN ankle_breaker.members m ON m.id = sr.member_id
  LEFT JOIN ankle_breaker.member_guardians gd ON gd.member_id = m.id AND gd.is_primary
  LEFT JOIN ankle_breaker.shuttle_stop_riders x ON x.registration_id = sr.id
  LEFT JOIN ankle_breaker.shuttle_route_stops st ON st.id = x.stop_id
  LEFT JOIN ankle_breaker.shuttle_routes rt ON rt.id = st.route_id
  LEFT JOIN ankle_breaker.vehicles v ON v.id = rt.vehicle_id
"""


def _reg(r):
    route = None
    if r["route_id"]:
        route = {
            "id": r["route_id"],
            "label": f"{WEEKDAYS[r['weekday'] - 1]} {_hm(r['route_time'])} {DIRECTIONS[r['direction']]} · {r['route_model']} {r['route_plate']}",
            "is_active": r["route_active"],
            "depart_time": _hm(r["route_time"]),
            "vehicle_label": f"{r['route_model']} {r['route_plate']}",
        }
    return {
        "id": r["id"], "member_id": r["member_id"], "member_name": r["member_name"],
        "weekday": r["weekday"], "weekday_label": WEEKDAYS[r["weekday"] - 1],
        "direction": r["direction"], "direction_label": DIRECTIONS[r["direction"]],
        "ride_time": _hm(r["ride_time"]), "location": r["location"], "location_detail": r["location_detail"],
        "start_date": _d(r["start_date"]), "end_date": _d(r["end_date"]), "memo": r["memo"],
        "phone": r["phone"], "guardian_name": r["guardian_name"], "guardian_phone": r["guardian_phone"],
        "guardian_relation": r["guardian_relation"],
        "route": route,
    }


def member_registrations(branch_id, mid):
    with get_db() as cur:
        member_service.get_member_row(cur, branch_id, mid)
        cur.execute(_REG_SELECT + " WHERE sr.member_id = %s AND sr.branch_id = %s ORDER BY sr.weekday, sr.direction DESC, sr.ride_time, sr.id",
                    (mid, branch_id))
        rows = cur.fetchall()
        active = bool(_active_members(cur, [mid]))
    return {"items": [_reg(r) for r in rows], "assignable": active}


def _reg_values(data):
    f = Form(data)
    v = {
        "weekday": f.integer("weekday", "요일", lo=1, hi=7, required=True),
        "direction": f.choice("direction", "구분", tuple(DIRECTIONS)),
        "ride_time": _time(f, "ride_time", "시간"),
        "location": f.text("location", "위치", 255, required=True),
        "location_detail": f.text("location_detail", "세부 주소", 255),
        "start_date": f.day("start_date", "시작일"),
        "end_date": f.day("end_date", "종료일"),
        "memo": f.text("memo", "메모", 255),
    }
    if v["start_date"] and v["end_date"] and v["end_date"] < v["start_date"]:
        f.errors["end_date"] = "종료일은 시작일과 같거나 뒤여야 합니다."
    f.check()
    return v


def _reg_row(cur, branch_id, rid):
    cur.execute(_REG_SELECT + " WHERE sr.id = %s AND sr.branch_id = %s", (rid, branch_id))
    r = cur.fetchone()
    if not r:
        raise _not_found("셔틀 등록")
    return r


def create_registration(branch_id, mid, data):
    v = _reg_values(data)
    with get_db() as cur:
        member_service.get_member_row(cur, branch_id, mid)
        cur.execute(
            """INSERT INTO ankle_breaker.shuttle_registrations
                      (branch_id, member_id, weekday, direction, ride_time, location, location_detail, start_date, end_date, memo, created_by)
               VALUES (%(b)s, %(m)s, %(weekday)s, %(direction)s, %(ride_time)s, %(location)s, %(location_detail)s,
                       %(start_date)s, %(end_date)s, %(memo)s, %(by)s) RETURNING id""",
            {**v, "b": branch_id, "m": mid, "by": _actor()},
        )
        return _reg(_reg_row(cur, branch_id, cur.fetchone()["id"]))


def update_registration(branch_id, rid, data):
    v = _reg_values(data)
    with get_db() as cur:
        old = _reg_row(cur, branch_id, rid)
        cur.execute(
            """UPDATE ankle_breaker.shuttle_registrations
                  SET weekday = %(weekday)s, direction = %(direction)s, ride_time = %(ride_time)s, location = %(location)s,
                      location_detail = %(location_detail)s, start_date = %(start_date)s, end_date = %(end_date)s, memo = %(memo)s
                WHERE id = %(id)s""",
            {**v, "id": rid},
        )
        # 요일・구분이 바뀌면 그 운행에 맞지 않으므로 배정을 푼다
        if old["route_id"] and (old["weekday"] != v["weekday"] or old["direction"] != v["direction"]):
            cur.execute("DELETE FROM ankle_breaker.shuttle_stop_riders WHERE registration_id = %s", (rid,))
        return _reg(_reg_row(cur, branch_id, rid))


def delete_registration(branch_id, rid):
    with get_db() as cur:
        _reg_row(cur, branch_id, rid)
        cur.execute("DELETE FROM ankle_breaker.shuttle_registrations WHERE id = %s", (rid,))


def members_with_shuttle(cur, member_ids, day=None):
    """셔틀 등록이 살아 있는(종료일이 지나지 않은) 멤버 id (멤버 목록・상세의 셔틀 여부)"""
    if not member_ids:
        return set()
    day = day or kst_today()
    cur.execute(
        """SELECT DISTINCT member_id FROM ankle_breaker.shuttle_registrations
            WHERE member_id = ANY(%s) AND (end_date IS NULL OR end_date >= %s)""",
        (list(member_ids), day),
    )
    return {r["member_id"] for r in cur.fetchall()}


# ── 운행(노선) ────────────────────────────────────────────────────────────

_ROUTE_SELECT = """
SELECT r.*, v.plate_no, v.model, v.seats, d.name AS driver_name, a.name AS assistant_name
  FROM ankle_breaker.shuttle_routes r
  JOIN ankle_breaker.vehicles v ON v.id = r.vehicle_id
  LEFT JOIN ankle_breaker.staff d ON d.id = r.driver_id
  LEFT JOIN ankle_breaker.staff a ON a.id = r.assistant_id
"""


def _stop_map(cur, route_ids):
    """{route_id: [stop{..., regs: [등록 행]}]}"""
    if not route_ids:
        return {}
    cur.execute(
        "SELECT * FROM ankle_breaker.shuttle_route_stops WHERE route_id = ANY(%s) ORDER BY route_id, seq",
        (list(route_ids),),
    )
    stops = {s["id"]: {**s, "regs": []} for s in cur.fetchall()}
    if stops:
        cur.execute(
            _REG_SELECT.replace("LEFT JOIN ankle_breaker.shuttle_stop_riders x", "JOIN ankle_breaker.shuttle_stop_riders x")
            + " WHERE x.stop_id = ANY(%s) ORDER BY sr.ride_time, m.name",
            (list(stops),),
        )
        for r in cur.fetchall():
            stops[r["stop_id"]]["regs"].append(r)
    out = {}
    for s in stops.values():
        out.setdefault(s["route_id"], []).append(s)
    return out


def _vehicle_label(r):
    return f"{r['model']} {r['plate_no']}"


def _rider(reg, active):
    return {
        "registration_id": reg["id"], "member_id": reg["member_id"], "name": reg["member_name"],
        "ride_time": _hm(reg["ride_time"]), "location": reg["location"], "location_detail": reg["location_detail"],
        "phone": reg["phone"], "guardian_name": reg["guardian_name"], "guardian_phone": reg["guardian_phone"],
        "guardian_relation": reg["guardian_relation"], "memo": reg["memo"],
        "start_date": _d(reg["start_date"]), "end_date": _d(reg["end_date"]), "active": reg["member_id"] in active,
    }


def _riders_for(stops, active, day=None):
    """정류장별 그날 탈 학생(수강 중 + 등록 기간 안). day가 없으면 배정된 전부"""
    out = []
    for s in stops:
        regs = [r for r in s["regs"] if day is None or (r["member_id"] in active and _live(r, day))]
        out.append({"id": s["id"], "seq": s["seq"], "location": s["location"], "location_detail": s["location_detail"],
                    "riders": [_rider(r, active) for r in regs]})
    return out


def _capacity_warning(seats, count):
    if seats and count > seats:
        return f"탑승 인원 {count}명이 승차정원 {seats}명을 넘습니다."
    return None


def _route(r, stops, active, day=None):
    st = _riders_for(stops, active, day)
    count = sum(len(s["riders"]) for s in st)
    return {
        "id": r["id"], "vehicle_id": r["vehicle_id"], "vehicle_label": _vehicle_label(r), "seats": r["seats"],
        "weekday": r["weekday"], "weekday_label": WEEKDAYS[r["weekday"] - 1], "depart_time": _hm(r["depart_time"]),
        "direction": r["direction"], "direction_label": DIRECTIONS[r["direction"]],
        "driver_id": r["driver_id"], "driver_name": r["driver_name"],
        "assistant_id": r["assistant_id"], "assistant_name": r["assistant_name"],
        "memo": r["memo"], "is_active": r["is_active"],
        "stops": st, "stops_text": " → ".join(s["location"] for s in st), "rider_count": count,
        "warning": _capacity_warning(r["seats"], count),
    }


def list_routes(branch_id):
    with get_db() as cur:
        cur.execute(_ROUTE_SELECT + " WHERE r.branch_id = %s ORDER BY r.is_active DESC, r.weekday, r.depart_time, r.id", (branch_id,))
        rows = cur.fetchall()
        stops = _stop_map(cur, [r["id"] for r in rows])
        active = _active_members(cur, [x["member_id"] for ss in stops.values() for s in ss for x in s["regs"]])
    return [_route(r, stops.get(r["id"], []), active) for r in rows]


def _route_row(cur, branch_id, route_id, lock=False):
    cur.execute(_ROUTE_SELECT + " WHERE r.id = %s AND r.branch_id = %s" + (" FOR UPDATE OF r" if lock else ""), (route_id, branch_id))
    r = cur.fetchone()
    if not r:
        raise _not_found("운행")
    return r


def get_route(branch_id, route_id):
    with get_db() as cur:
        r = _route_row(cur, branch_id, route_id)
        stops = _stop_map(cur, [route_id]).get(route_id, [])
        active = _active_members(cur, [x["member_id"] for s in stops for x in s["regs"]])
    return _route(r, stops, active)


def assignable(branch_id, weekday, direction, route_id=None):
    """운행에 배정할 수 있는 셔틀 등록: 같은 요일・구분, 기간이 끝나지 않음, 수강 중. 다른 운행에 배정된 것은 표시"""
    if weekday not in range(1, 8) or direction not in DIRECTIONS:
        raise ApiError(400, "VALIDATION_ERROR", "요일과 구분을 선택하세요.")
    with get_db() as cur:
        cur.execute(
            _REG_SELECT + """ WHERE sr.branch_id = %s AND sr.weekday = %s AND sr.direction = %s
                                AND (sr.end_date IS NULL OR sr.end_date >= %s) AND m.is_active
                              ORDER BY sr.ride_time, m.name""",
            (branch_id, weekday, direction, kst_today()),
        )
        rows = cur.fetchall()
        active = _active_members(cur, [r["member_id"] for r in rows])
    out = []
    for r in rows:
        if r["member_id"] not in active:
            continue
        x = _reg(r)
        x["other_route"] = bool(r["route_id"] and r["route_id"] != route_id)
        out.append(x)
    return out


def _route_values(cur, branch_id, data, route_id=None):
    f = Form(data)
    v = {
        "vehicle_id": f.ref("vehicle_id", "차량", required=True),
        "weekday": f.integer("weekday", "요일", lo=1, hi=7, required=True),
        "depart_time": _time(f, "depart_time", "출발 시간"),
        "direction": f.choice("direction", "구분", tuple(DIRECTIONS)),
        "driver_id": f.ref("driver_id", "운전자"),
        "assistant_id": f.ref("assistant_id", "동승자"),
        "memo": f.text("memo", "메모", 255),
        "is_active": f.flag("is_active", True),
    }
    raw = data.get("stops") if isinstance(data, dict) else None
    stops = []
    if raw is None:
        raw = []
    if not isinstance(raw, list):
        f.errors["stops"] = "정류장을 다시 입력하세요."
        raw = []
    seen = set()
    for i, s in enumerate(raw):
        sf = Form(s)
        loc = sf.text("location", "정류장", 255, required=True)
        detail = sf.text("location_detail", "세부 주소", 255)
        ids = s.get("registration_ids") if isinstance(s, dict) else None
        ids = ids or []
        if not isinstance(ids, list) or not all(isinstance(x, int) and not isinstance(x, bool) for x in ids):
            sf.errors["registration_ids"] = "학생을 다시 선택하세요."
            ids = []
        dup = seen & set(ids)
        if dup:
            sf.errors["registration_ids"] = "같은 학생을 두 정류장에 배정할 수 없습니다."
        seen |= set(ids)
        if sf.errors:
            for k, msg in sf.errors.items():
                f.errors[f"stops.{i}.{k}"] = msg
        stops.append({"location": loc, "location_detail": detail, "registration_ids": list(dict.fromkeys(ids))})
    if v["driver_id"] and v["driver_id"] == v["assistant_id"]:
        f.errors["assistant_id"] = "운전자와 다른 사람을 선택하세요."
    f.check()

    cur.execute("SELECT 1 FROM ankle_breaker.vehicles WHERE id = %s AND branch_id = %s", (v["vehicle_id"], branch_id))
    if not cur.fetchone():
        raise _err("vehicle_id", "이 지점의 차량을 선택하세요.")
    staff_ids = {s["id"] for s in staff_service.options(g.academy["id"], branch_id)}
    for key, label in (("driver_id", "운전자"), ("assistant_id", "동승자")):
        if v[key] and v[key] not in staff_ids:
            raise _err(key, f"이 지점 스태프를 {label}로 선택하세요.")
    if seen:
        cur.execute(_REG_SELECT + " WHERE sr.id = ANY(%s)", (list(seen),))
        regs = {r["id"]: r for r in cur.fetchall()}
        active = _active_members(cur, [r["member_id"] for r in regs.values()])
        for rid in seen:
            r = regs.get(rid)
            if not r or r["branch_id"] != branch_id:
                raise _err("stops", "없는 셔틀 등록이 있습니다.")
            if r["weekday"] != v["weekday"] or r["direction"] != v["direction"]:
                raise _err("stops", f"{r['member_name']}: 셔틀 등록의 요일・구분이 운행과 다릅니다.")
            # 이미 이 운행에 배정된 학생은 수강이 끝나도 그대로 둘 수 있다(그날 운행에는 나오지 않음)
            if r["member_id"] not in active and not (route_id and r["route_id"] == route_id):
                raise _err("stops", f"{r['member_name']}: 수강 중인 멤버만 배정할 수 있습니다.")
    return v, stops


def _save_stops(cur, route_id, stops):
    cur.execute(
        """SELECT m.name FROM ankle_breaker.shuttle_stop_riders x
             JOIN ankle_breaker.shuttle_route_stops st ON st.id = x.stop_id
             JOIN ankle_breaker.shuttle_registrations sr ON sr.id = x.registration_id
             JOIN ankle_breaker.members m ON m.id = sr.member_id
            WHERE st.route_id <> %s AND x.registration_id = ANY(%s)""",
        (route_id, [i for s in stops for i in s["registration_ids"]]),
    )
    taken = [r["name"] for r in cur.fetchall()]
    if taken:
        raise ApiError(409, "CONFLICT", f"다른 운행에 배정된 학생입니다: {', '.join(taken)}", {"stops": "다른 운행에 배정된 학생이 있습니다."})
    cur.execute("DELETE FROM ankle_breaker.shuttle_route_stops WHERE route_id = %s", (route_id,))
    for seq, s in enumerate(stops, start=1):
        cur.execute(
            "INSERT INTO ankle_breaker.shuttle_route_stops (route_id, seq, location, location_detail) VALUES (%s, %s, %s, %s) RETURNING id",
            (route_id, seq, s["location"], s["location_detail"]),
        )
        sid = cur.fetchone()["id"]
        for rid in s["registration_ids"]:
            cur.execute("INSERT INTO ankle_breaker.shuttle_stop_riders (stop_id, registration_id) VALUES (%s, %s)", (sid, rid))


def _require_manager(branch_id):
    if not enrollment_service.is_manager(branch_id):
        raise ApiError(403, "FORBIDDEN", "운행 관리는 원장・매니저만 할 수 있습니다.")


def create_route(branch_id, data):
    _require_manager(branch_id)
    with get_db() as cur:
        v, stops = _route_values(cur, branch_id, data)
        cur.execute(
            """INSERT INTO ankle_breaker.shuttle_routes
                      (branch_id, vehicle_id, weekday, depart_time, direction, driver_id, assistant_id, memo, is_active, created_by)
               VALUES (%(b)s, %(vehicle_id)s, %(weekday)s, %(depart_time)s, %(direction)s, %(driver_id)s, %(assistant_id)s,
                       %(memo)s, %(is_active)s, %(by)s) RETURNING id""",
            {**v, "b": branch_id, "by": _actor()},
        )
        route_id = cur.fetchone()["id"]
        _save_stops(cur, route_id, stops)
    return get_route(branch_id, route_id)


def update_route(branch_id, route_id, data):
    _require_manager(branch_id)
    with get_db() as cur:
        _route_row(cur, branch_id, route_id, lock=True)
        v, stops = _route_values(cur, branch_id, data, route_id)
        cur.execute(
            """UPDATE ankle_breaker.shuttle_routes
                  SET vehicle_id = %(vehicle_id)s, weekday = %(weekday)s, depart_time = %(depart_time)s, direction = %(direction)s,
                      driver_id = %(driver_id)s, assistant_id = %(assistant_id)s, memo = %(memo)s, is_active = %(is_active)s
                WHERE id = %(id)s""",
            {**v, "id": route_id},
        )
        _save_stops(cur, route_id, stops)
    return get_route(branch_id, route_id)


def delete_route(branch_id, route_id):
    """운행 기록이 있으면 보관해야 하므로 비활성으로만 바꾼다"""
    _require_manager(branch_id)
    with get_db() as cur:
        _route_row(cur, branch_id, route_id, lock=True)
        cur.execute("SELECT 1 FROM ankle_breaker.shuttle_runs WHERE route_id = %s LIMIT 1", (route_id,))
        if cur.fetchone():
            cur.execute("UPDATE ankle_breaker.shuttle_routes SET is_active = false WHERE id = %s", (route_id,))
            return {"deleted": False, "deactivated": True}
        cur.execute("DELETE FROM ankle_breaker.shuttle_routes WHERE id = %s", (route_id,))
    return {"deleted": True, "deactivated": False}


# ── 날짜별 운행 (주간・상세) ──────────────────────────────────────────────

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


def _closure(cur, r, day):
    """그 운행이 휴원(학원일정 29)에 걸리면 휴원 제목"""
    cmap = schedule_service.closures(cur, [r["branch_id"]], day, day)
    return schedule_service.closed_at(cmap, r["branch_id"], day, r["depart_time"])


def _occurrences(cur, branch_id, start, end, coach_id=None, include_closed=False):
    """[start, end]의 운행 회차 [(day, route_row, run_row|None, stops, active)].
    활성 운행이거나 그날 기록이 있는 운행. 기록이 있으면 그때의 운전자・동승자로 본다.
    휴원(출발 시각이 휴원 시간 안)인 운행은 빼고(이미 시작한 운행은 남김), include_closed면 row["closure"]에 휴원 제목을 넣어 남긴다"""
    cur.execute(_ROUTE_SELECT + " WHERE (%s::bigint IS NULL OR r.branch_id = %s) ORDER BY r.depart_time, r.id", (branch_id, branch_id))
    routes = cur.fetchall()
    if not routes:
        return []
    cur.execute(
        """SELECT rn.*, d.name AS driver_name, a.name AS assistant_name FROM ankle_breaker.shuttle_runs rn
             LEFT JOIN ankle_breaker.staff d ON d.id = rn.driver_id
             LEFT JOIN ankle_breaker.staff a ON a.id = rn.assistant_id
            WHERE rn.route_id = ANY(%s) AND rn.run_date BETWEEN %s AND %s""",
        ([r["id"] for r in routes], start, end),
    )
    runs = {(x["route_id"], x["run_date"]): x for x in cur.fetchall()}
    stops = _stop_map(cur, [r["id"] for r in routes])
    active = _active_members(cur, [x["member_id"] for ss in stops.values() for s in ss for x in s["regs"]])
    cmap = schedule_service.closures(cur, {r["branch_id"] for r in routes}, start, end)
    out = []
    for day in _days(start, end):
        for r in routes:
            if r["weekday"] != day.isoweekday():
                continue
            run = runs.get((r["id"], day))
            if not (r["is_active"] or run):
                continue
            row = r
            if run and run["started_at"]:
                row = {**r, "driver_id": run["driver_id"], "driver_name": run["driver_name"],
                       "assistant_id": run["assistant_id"], "assistant_name": run["assistant_name"]}
            if coach_id is not None and coach_id not in (row["driver_id"], row["assistant_id"]):
                continue
            closed = None if (run and run["started_at"]) else schedule_service.closed_at(cmap, r["branch_id"], day, r["depart_time"])
            if closed and not include_closed:
                continue
            row = {**row, "closure": closed}
            out.append((day, row, run, stops.get(r["id"], []), active))
    return out


def _run_summary(day, r, run, stops, active, me=None):
    x = _route(r, stops, active, day)
    st = _run_status(run)
    x.pop("stops")
    x.update(date=day.isoformat(), route_id=r["id"], run_status=st, run_status_label=RUN_STATUSES[st], closure=r.get("closure"),
             mine=me is not None and me in (r["driver_id"], r["assistant_id"]))
    return x


def week(branch_id, start):
    end = start + timedelta(days=6)
    me = _actor()
    with get_db() as cur:
        occ = _occurrences(cur, branch_id, start, end, include_closed=True)
    days = {d.isoformat(): [] for d in _days(start, end)}
    for day, r, run, stops, active in occ:
        days[day.isoformat()].append(_run_summary(day, r, run, stops, active, me))
    for runs in days.values():
        runs.sort(key=lambda x: (not x["mine"], x["depart_time"], x["id"]))
    return {"start": start.isoformat(), "end": end.isoformat(), "days": [{"date": d, "runs": rs} for d, rs in days.items()]}


def _run_row(cur, route_id, day, lock=False):
    cur.execute("SELECT * FROM ankle_breaker.shuttle_runs WHERE route_id = %s AND run_date = %s" + (" FOR UPDATE" if lock else ""),
                (route_id, day))
    return cur.fetchone()


def _check_day(r, day):
    if r["weekday"] != day.isoweekday():
        raise ApiError(400, "VALIDATION_ERROR", "이 날짜에는 운행이 없습니다.")


def get_run(branch_id, route_id, day):
    with get_db() as cur:
        r = _route_row(cur, branch_id, route_id)
        _check_day(r, day)
        run = _run_row(cur, route_id, day)
        closure = None if (run and run["started_at"]) else _closure(cur, r, day)
        stops = _stop_map(cur, [route_id]).get(route_id, [])
        active = _active_members(cur, [x["member_id"] for s in stops for x in s["regs"]])
        records = {}
        names = {}
        if run:
            cur.execute(
                """SELECT rr.*, m.name, b.name AS boarded_by_name, dd.name AS dropped_by_name
                     FROM ankle_breaker.shuttle_run_riders rr
                     JOIN ankle_breaker.members m ON m.id = rr.member_id
                     LEFT JOIN ankle_breaker.staff b ON b.id = rr.boarded_by
                     LEFT JOIN ankle_breaker.staff dd ON dd.id = rr.dropped_by
                    WHERE rr.run_id = %s""",
                (run["id"],),
            )
            records = {x["member_id"]: x for x in cur.fetchall()}
            cur.execute(
                "SELECT id, name FROM ankle_breaker.staff WHERE id = ANY(%s)",
                ([i for i in (run["safety_checked_by"], run["started_by"], run["ended_by"], run["driver_id"], run["assistant_id"]) if i],),
            )
            names = {s["id"]: s["name"] for s in cur.fetchall()}
    if run and run["started_at"]:
        r = {**r, "driver_id": run["driver_id"], "driver_name": names.get(run["driver_id"]),
             "assistant_id": run["assistant_id"], "assistant_name": names.get(run["assistant_id"])}
    out = _route(r, stops, active, day)
    planned = set()
    for s in out["stops"]:
        for x in s["riders"]:
            planned.add(x["member_id"])
            _merge(x, records.get(x["member_id"]))
    # 기록은 있는데 지금 배정에서 빠진 학생
    extra = [rec for mid, rec in records.items() if mid not in planned]
    if extra:
        out["stops"].append({
            "id": None, "seq": None, "location": "배정에서 빠진 학생", "location_detail": None,
            "riders": [_merge({"registration_id": rec["registration_id"], "member_id": rec["member_id"], "name": rec["name"],
                               "location": rec["location"], "location_detail": None, "ride_time": None, "phone": None,
                               "guardian_name": None, "guardian_phone": None, "guardian_relation": None, "memo": None,
                               "active": False}, rec) for rec in extra],
        })
    st = _run_status(run)
    boarded = [x["name"] for s in out["stops"] for x in s["riders"] if x["status"] == "boarded"]
    out.update(
        date=day.isoformat(), route_id=route_id, run_id=run["id"] if run else None,
        run_status=st, run_status_label=RUN_STATUSES[st],
        safety_checked_at=iso(run["safety_checked_at"]) if run else None,
        safety_checked_by_name=names.get(run["safety_checked_by"]) if run else None,
        started_at=iso(run["started_at"]) if run else None,
        inside_checked_at=iso(run["inside_checked_at"]) if run else None,
        ended_at=iso(run["ended_at"]) if run else None,
        ended_by_name=names.get(run["ended_by"]) if run else None,
        not_dropped=boarded,
        can_start=day <= kst_today() and not closure,
        closure=closure,
        mine=_actor() in (r["driver_id"], r["assistant_id"]),
    )
    return out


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


def _open_run(cur, branch_id, route_id, day):
    """기록 행을 (없으면 만들어) 잠근다"""
    r = _route_row(cur, branch_id, route_id)
    _check_day(r, day)
    if day > kst_today():
        raise ApiError(409, "CONFLICT", "아직 운행할 날짜가 아닙니다.")
    cur.execute(
        "INSERT INTO ankle_breaker.shuttle_runs (route_id, run_date) VALUES (%s, %s) ON CONFLICT (route_id, run_date) DO NOTHING",
        (route_id, day),
    )
    run = _run_row(cur, route_id, day, lock=True)
    if not run["started_at"]:
        closed = _closure(cur, r, day)
        if closed:
            raise ApiError(409, "CONFLICT", f"휴원일에는 운행하지 않습니다(학원일정: {closed}).")
    return r, run


def safety_check(branch_id, route_id, day):
    with get_db() as cur:
        _r, run = _open_run(cur, branch_id, route_id, day)
        if not run["safety_checked_at"]:
            cur.execute("UPDATE ankle_breaker.shuttle_runs SET safety_checked_at = now(), safety_checked_by = %s WHERE id = %s",
                        (_actor(), run["id"]))
    return get_run(branch_id, route_id, day)


def start_run(branch_id, route_id, day):
    with get_db() as cur:
        r, run = _open_run(cur, branch_id, route_id, day)
        if not run["safety_checked_at"]:
            raise ApiError(409, "CONFLICT", "운행 전에 안전수칙 확인을 하세요.")
        if run["started_at"]:
            raise ApiError(409, "CONFLICT", "이미 시작한 운행입니다.")
        cur.execute(
            "UPDATE ankle_breaker.shuttle_runs SET started_at = now(), started_by = %s, driver_id = %s, assistant_id = %s WHERE id = %s",
            (_actor(), r["driver_id"], r["assistant_id"], run["id"]),
        )
    return get_run(branch_id, route_id, day)


def end_run(branch_id, route_id, day, data):
    if not (isinstance(data, dict) and data.get("inside_checked") is True):
        raise _err("inside_checked", "차량 내부 잔류 아동 확인을 체크하세요.")
    with get_db() as cur:
        _r, run = _open_run(cur, branch_id, route_id, day)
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
    return get_run(branch_id, route_id, day)


RIDER_ACTIONS = ("board", "drop", "absent", "reset")


def rider_action(branch_id, route_id, day, member_id, data):
    data = data if isinstance(data, dict) else {}
    action = data.get("action")
    if action not in RIDER_ACTIONS:
        raise _err("action", "처리할 내용을 선택하세요.")
    sent = None
    with get_db() as cur:
        r, run = _open_run(cur, branch_id, route_id, day)
        if not run["started_at"]:
            raise ApiError(409, "CONFLICT", "운행을 시작한 뒤 체크하세요.")
        if run["ended_at"]:
            raise ApiError(409, "CONFLICT", "종료한 운행입니다.")
        cur.execute("SELECT * FROM ankle_breaker.shuttle_run_riders WHERE run_id = %s AND member_id = %s FOR UPDATE",
                    (run["id"], member_id))
        rec = cur.fetchone()
        reg = None
        if not rec:
            stops = _stop_map(cur, [route_id]).get(route_id, [])
            active = _active_members(cur, [x["member_id"] for s in stops for x in s["regs"]])
            for s in stops:
                for x in s["regs"]:
                    if x["member_id"] == member_id and x["member_id"] in active and _live(x, day):
                        reg = x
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
                place = "학원" if r["direction"] == "pickup" else (rec["location"] or "")
                sent = member_service.notify(
                    branch_id, m, "SHUTTLE_DROPPED", {"하차시각": kst_now().strftime("%H:%M"), "장소": place},
                    automatic=False, soft=True, source=("shuttle_run_rider", rec["id"]),
                )
                if sent and not sent.get("error"):
                    cur.execute("UPDATE ankle_breaker.shuttle_run_riders SET notified_at = now() WHERE id = %s", (rec["id"],))
    out = get_run(branch_id, route_id, day)
    out["sent"] = sent
    return out


def _upsert_rider(cur, run, rec, reg, member_id, sets):
    by = _actor()
    if rec:
        cur.execute(f"UPDATE ankle_breaker.shuttle_run_riders SET {sets} WHERE id = %(id)s RETURNING *", {"id": rec["id"], "by": by})
        return cur.fetchone()
    loc = reg["location"] + (f" {reg['location_detail']}" if reg["location_detail"] else "")
    cur.execute(
        "INSERT INTO ankle_breaker.shuttle_run_riders (run_id, member_id, registration_id, location, status) "
        "VALUES (%(run)s, %(m)s, %(reg)s, %(loc)s, 'absent') RETURNING id",
        {"run": run["id"], "m": member_id, "reg": reg["id"], "loc": loc},
    )
    rid = cur.fetchone()["id"]
    cur.execute(f"UPDATE ankle_breaker.shuttle_run_riders SET {sets} WHERE id = %(id)s RETURNING *", {"id": rid, "by": by})
    return cur.fetchone()


# ── 다른 기능용 (코치 일정 23, 긴급 25) ────────────────────────────────────

def coach_runs(branch_id, coach_id, start, end):
    """코치가 운전・동승하는 운행 회차. branch_id=None이면 전 지점"""
    with get_db() as cur:
        occ = _occurrences(cur, branch_id, start, end, coach_id=coach_id)
    out = []
    for day, r, run, stops, active in occ:
        st = _riders_for(stops, active, day)
        status = _run_status(run)
        out.append({
            "date": day.isoformat(), "route_id": r["id"], "depart_time": _hm(r["depart_time"]),
            "direction": r["direction"], "direction_label": DIRECTIONS[r["direction"]],
            "vehicle_label": _vehicle_label(r), "role": "driver" if r["driver_id"] == coach_id else "assistant",
            "stops_text": " → ".join(s["location"] for s in st), "rider_count": sum(len(s["riders"]) for s in st),
            "run_status": status,
        })
    return out


def member_rides(cur, member_id):
    """멤버의 셔틀 실제 운행 기록(탑승・하차・미탑승). 멤버 상세 캘린더(19)에 표시한다(2026-11-27 결정: 예정은 넣지 않음)"""
    cur.execute(
        """SELECT rr.status, rr.location, rr.boarded_at, rr.dropped_at, rr.absent_at, rn.run_date, rn.route_id,
                  rt.depart_time, rt.direction, v.model, v.plate_no, d.name AS driver_name
             FROM ankle_breaker.shuttle_run_riders rr
             JOIN ankle_breaker.shuttle_runs rn ON rn.id = rr.run_id
             JOIN ankle_breaker.shuttle_routes rt ON rt.id = rn.route_id
             JOIN ankle_breaker.vehicles v ON v.id = rt.vehicle_id
             LEFT JOIN ankle_breaker.staff d ON d.id = COALESCE(rn.driver_id, rt.driver_id)
            WHERE rr.member_id = %s
            ORDER BY rn.run_date, rt.depart_time""",
        (member_id,),
    )
    return [{
        "date": r["run_date"].isoformat(), "route_id": r["route_id"], "depart_time": _hm(r["depart_time"]),
        "direction": r["direction"], "direction_label": DIRECTIONS[r["direction"]],
        "vehicle_label": f"{r['model']} {r['plate_no']}", "driver_name": r["driver_name"], "location": r["location"],
        "status": r["status"], "status_label": RIDER_STATUSES[r["status"]],
        "boarded_at": iso(r["boarded_at"]), "dropped_at": iso(r["dropped_at"]), "absent_at": iso(r["absent_at"]),
    } for r in cur.fetchall()]


def riders_on(branch_id, day):
    """그날 운행별 탑승 학생(연락처 포함). branch_id=None이면 전 지점"""
    with get_db() as cur:
        occ = _occurrences(cur, branch_id, day, day)
    out = []
    for _day, r, _run, stops, active in occ:
        riders = [
            {"member_id": x["member_id"], "name": x["name"],
             "location": x["location"] + (f" {x['location_detail']}" if x["location_detail"] else ""),
             "phone": x["phone"], "guardian_phone": x["guardian_phone"], "guardian_name": x["guardian_name"]}
            for s in _riders_for(stops, active, day) for x in s["riders"]
        ]
        out.append({"route_id": r["id"], "depart_time": _hm(r["depart_time"]), "direction_label": DIRECTIONS[r["direction"]],
                    "vehicle_label": _vehicle_label(r), "riders": riders})
    return out


# ── 선택 목록 ─────────────────────────────────────────────────────────────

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


def options(branch_id):
    with get_db() as cur:
        vehicles = _vehicles(cur, branch_id)
    staff = [{"id": s["id"], "name": s["name"], "role": s["role"]} for s in staff_service.options(g.academy["id"], branch_id)]
    return {
        "vehicles": vehicles, "staff": staff, "is_manager": enrollment_service.is_manager(branch_id), "me": _actor(),
        "today": kst_today().isoformat(),
        "directions": [{"value": k, "label": v} for k, v in DIRECTIONS.items()],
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

