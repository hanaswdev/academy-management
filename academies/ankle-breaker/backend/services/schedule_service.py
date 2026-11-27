"""학원일정 공통 모듈 (29_SCHEDULE.md, 00_COMMON.md §6.2).

- 등록 일정(schedule_events): 휴원・행사・회의・공지・차량 정비・기타. 반복(매주/매월)은 조회할 때 회차로 펼친다.
  반복 일정을 고칠 때 범위를 고른다: this(이 일정만) / following(이후 모두) / all(전체).
- 원천 일정: 각 기능의 테이블을 조회할 때 모아서 같은 모양으로 돌려준다(복사하지 않음). 새 기능은 PROVIDERS에 한 줄 더한다.
- 한 일정의 모양(item):
  {key, kind, title, sub, start_date, end_date, start_time, end_time, all_day,
   source_type, source_id, occurrence_date, link, editable, tentative, details: [{label, value}], event}
"""
import calendar
from datetime import date, time, timedelta

from flask import g

from handler.db_handler import get_db
from handler.response_handler import ApiError
from services import holiday_service, staff_service
from utils.forms import Form

EVENT_TYPES = {
    "closure": "휴원",
    "event": "행사",
    "meeting": "회의",
    "notice": "공지",
    "vehicle_maintenance": "차량 정비",
    "etc": "기타",
}
REPEAT_RULES = ("none", "weekly", "monthly")
AUDIENCES = {"all": "전 직원", "coach": "코치", "staff": "특정 스태프"}
SCOPES = ("this", "following", "all")
WEEKDAYS = "월화수목금토일"
MAX_RANGE_DAYS = 100

WASTE_LABELS = {
    "general": "일반",
    "recycle": "재활용",
    "food": "음식물",
    "bulky": "대형",
    "vinyl": "비닐류",
    "nonflammable": "불연성",
}


# ── 기간・반복 ─────────────────────────────────────────────────────────────

def _hm(t):
    return t.strftime("%H:%M") if t else None


def _add_months(d, n, day):
    """d가 든 달에서 n달 뒤의 day일. 그 달에 없는 날(31일 등)이면 None"""
    y, m = divmod(d.month - 1 + n, 12)
    y += d.year
    m += 1
    if day > calendar.monthrange(y, m)[1]:
        return None
    return date(y, m, day)


def occurrences(ev, start, end, skips=()):
    """일정 ev의 회차 시작일 중 [start, end] 기간과 겹치는 것"""
    span = ev["end_date"] - ev["start_date"]
    first = ev["start_date"]
    if ev["repeat_rule"] == "none":
        return [first] if first <= end and first + span >= start else []
    last = min(end, ev["repeat_until"] or end)
    out = []
    if ev["repeat_rule"] == "weekly":
        # 기간 시작 직전 회차부터
        k = max(0, ((start - span) - first).days // 7)
        d = first + timedelta(weeks=k)
        while d <= last:
            if d + span >= start and d not in skips:
                out.append(d)
            d += timedelta(weeks=1)
    else:  # monthly
        lo = start - span
        n = max(0, (lo.year - first.year) * 12 + lo.month - first.month - 1)
        while _add_months(first, n, 1) <= last:  # 그 달 1일이 기간 끝을 넘으면 멈춤
            d = _add_months(first, n, first.day)  # 그 달에 없는 날이면 None(건너뜀)
            n += 1
            if d and first <= d <= last and d + span >= start and d not in skips:
                out.append(d)
    return out


def closures(cur, branch_ids, start, end):
    """[start, end]의 휴원 {(branch_id, day): [{title, start, end}]}. start/end는 time(None이면 그날 전체).
    셔틀(21)이 휴원일 운행을 뺄 때 쓴다(2026-11-27 결정)."""
    if not branch_ids:
        return {}
    cur.execute(
        """SELECT e.*, COALESCE((SELECT array_agg(occur_date) FROM ankle_breaker.schedule_event_skips k WHERE k.event_id = e.id), '{}') AS skips
             FROM ankle_breaker.schedule_events e
            WHERE e.type = 'closure' AND e.branch_id = ANY(%(b)s) AND e.start_date <= %(end)s
              AND (CASE WHEN e.repeat_rule = 'none' THEN e.end_date >= %(start)s
                        ELSE e.repeat_until IS NULL OR e.repeat_until + (e.end_date - e.start_date) >= %(start)s END)""",
        {"b": list(branch_ids), "start": start, "end": end},
    )
    out = {}
    for e in cur.fetchall():
        span = (e["end_date"] - e["start_date"]).days
        timed = not e["all_day"] and e["start_time"] is not None and e["end_time"] is not None
        for first in occurrences(e, start, end, set(e["skips"])):
            for i in range(span + 1):
                day = first + timedelta(days=i)
                if not start <= day <= end:
                    continue
                a = e["start_time"] if timed and i == 0 else None
                b = e["end_time"] if timed and i == span else None
                out.setdefault((e["branch_id"], day), []).append({"title": e["title"] or EVENT_TYPES["closure"], "start": a, "end": b})
    return out


def closed_at(closure_map, branch_id, day, at):
    """그 시각이 휴원이면 휴원 제목, 아니면 None"""
    for c in closure_map.get((branch_id, day), []):
        if (c["start"] is None or c["start"] <= at) and (c["end"] is None or at < c["end"]):
            return c["title"]
    return None


# ── 등록 일정: 조회 ────────────────────────────────────────────────────────

_EVENT_SELECT = """
    SELECT e.*,
           v.plate_no AS vehicle_plate, v.model AS vehicle_model,
           sh.name AS shop_name,
           cs.name AS created_by_name,
           COALESCE((SELECT array_agg(occur_date ORDER BY occur_date) FROM ankle_breaker.schedule_event_skips k
                      WHERE k.event_id = e.id), '{}') AS skips,
           COALESCE((SELECT array_agg(name ORDER BY array_position(e.maintenance_item_ids, i.id))
                       FROM ankle_breaker.vehicle_maintenance_items i WHERE i.id = ANY(e.maintenance_item_ids)), '{}')
               AS maintenance_item_names,
           COALESCE((SELECT array_agg(s.name ORDER BY s.name) FROM ankle_breaker.staff s
                      WHERE s.id = ANY(e.audience_staff_ids)), '{}') AS audience_staff_names
      FROM ankle_breaker.schedule_events e
      LEFT JOIN ankle_breaker.vehicles v ON v.id = e.vehicle_id
      LEFT JOIN ankle_breaker.vehicle_shops sh ON sh.id = e.shop_id
      LEFT JOIN ankle_breaker.staff cs ON cs.id = e.created_by
"""


def _serialize_event(e):
    return {
        "id": e["id"],
        "type": e["type"],
        "title": e["title"],
        "content": e["content"],
        "all_day": e["all_day"],
        "start_date": e["start_date"].isoformat(),
        "end_date": e["end_date"].isoformat(),
        "start_time": _hm(e["start_time"]),
        "end_time": _hm(e["end_time"]),
        "repeat_rule": e["repeat_rule"],
        "repeat_until": e["repeat_until"].isoformat() if e["repeat_until"] else None,
        "parent_id": e["parent_id"],
        "audience": e["audience"],
        "audience_staff_ids": list(e["audience_staff_ids"]),
        "audience_staff_names": list(e["audience_staff_names"]),
        "vehicle_id": e["vehicle_id"],
        "vehicle_label": f"{e['vehicle_model']} {e['vehicle_plate']}" if e["vehicle_id"] else None,
        "maintenance_item_ids": list(e["maintenance_item_ids"]),
        "maintenance_item_names": list(e["maintenance_item_names"]),
        "shop_id": e["shop_id"],
        "shop_name": e["shop_name"],
        "created_by_name": e["created_by_name"],
    }


def _repeat_text(e):
    if e["repeat_rule"] == "none":
        return None
    unit = f"매주 {WEEKDAYS[e['start_date'].weekday()]}요일" if e["repeat_rule"] == "weekly" else f"매월 {e['start_date'].day}일"
    return f"{unit}{' · ' + e['repeat_until'].isoformat() + '까지' if e['repeat_until'] else ''}"


def _event_items(branch_id, start, end, kinds):
    want_academy = "academy" in kinds
    want_maint = "vehicle_maintenance" in kinds
    if not (want_academy or want_maint):
        return []
    with get_db() as cur:
        cur.execute(
            _EVENT_SELECT
            + """ WHERE e.branch_id = %(b)s AND e.start_date <= %(end)s
                    AND (CASE WHEN e.repeat_rule = 'none' THEN e.end_date >= %(start)s
                              ELSE e.repeat_until IS NULL OR e.repeat_until + (e.end_date - e.start_date) >= %(start)s END)
                  ORDER BY e.start_date, e.start_time NULLS FIRST, e.id""",
            {"b": branch_id, "start": start, "end": end},
        )
        rows = cur.fetchall()
    items = []
    for e in rows:
        maint = e["type"] == "vehicle_maintenance"
        if (maint and not want_maint) or (not maint and not want_academy):
            continue
        ev = _serialize_event(e)
        span = e["end_date"] - e["start_date"]
        details = [{"label": "유형", "value": EVENT_TYPES[e["type"]]}]
        if maint:
            if ev["vehicle_label"]:
                details.append({"label": "차량", "value": ev["vehicle_label"]})
            if ev["maintenance_item_names"]:
                details.append({"label": "정비 항목", "value": ", ".join(ev["maintenance_item_names"])})
            if ev["shop_name"]:
                details.append({"label": "업체", "value": ev["shop_name"]})
        audience = AUDIENCES[e["audience"]]
        if e["audience"] == "staff":
            audience = ", ".join(ev["audience_staff_names"]) or audience
        details.append({"label": "대상", "value": audience})
        if _repeat_text(e):
            details.append({"label": "반복", "value": _repeat_text(e)})
        if e["content"]:
            details.append({"label": "내용", "value": e["content"]})
        if e["created_by_name"]:
            details.append({"label": "등록", "value": e["created_by_name"]})
        if maint:
            sub = " · ".join(x for x in (ev["vehicle_label"], ", ".join(ev["maintenance_item_names"]), ev["shop_name"]) if x)
        else:
            sub = EVENT_TYPES[e["type"]] + " · " + audience
        for d in occurrences(e, start, end, set(e["skips"])):
            items.append(
                {
                    "key": f"event:{e['id']}:{d.isoformat()}",
                    "kind": "vehicle_maintenance" if maint else "academy",
                    "event_type": e["type"],
                    "title": e["title"],
                    "sub": sub,
                    "start_date": d.isoformat(),
                    "end_date": (d + span).isoformat(),
                    "start_time": ev["start_time"],
                    "end_time": ev["end_time"],
                    "all_day": e["all_day"],
                    "source_type": "schedule_event",
                    "source_id": e["id"],
                    "occurrence_date": d.isoformat(),
                    "link": None,
                    "editable": True,
                    "tentative": False,
                    "details": details,
                    "event": ev,
                }
            )
    return items


# ── 원천 일정 ─────────────────────────────────────────────────────────────

def _days(start, end):
    d = start
    while d <= end:
        yield d
        d += timedelta(days=1)


def _waste_items(branch_id, start, end, _kinds):
    """시설관리 쓰레기 배출 일정(06): 요일마다 반복, 하루에 한 건으로 묶는다"""
    with get_db() as cur:
        cur.execute(
            """SELECT id, weekday, waste_type, vendor_name, vendor_phone, note
                 FROM ankle_breaker.waste_schedules
                WHERE branch_id = %s AND is_active ORDER BY weekday, waste_type, id""",
            (branch_id,),
        )
        rows = cur.fetchall()
    by_day = {}
    for r in rows:
        by_day.setdefault(r["weekday"], []).append(r)
    items = []
    for d in _days(start, end):
        rs = by_day.get(d.isoweekday())
        if not rs:
            continue
        labels = list(dict.fromkeys(WASTE_LABELS[r["waste_type"]] for r in rs))
        details = []
        for r in rs:
            vendor = " · ".join(x for x in (r["vendor_name"], r["vendor_phone"]) if x)
            details.append({"label": WASTE_LABELS[r["waste_type"]], "value": " · ".join(x for x in (vendor, r["note"]) if x) or "-"})
        items.append(
            {
                "key": f"waste:{d.isoformat()}",
                "kind": "waste",
                "title": "쓰레기 배출 · " + ", ".join(labels),
                "sub": ", ".join(labels),
                "start_date": d.isoformat(),
                "end_date": d.isoformat(),
                "start_time": None,
                "end_time": None,
                "all_day": True,
                "source_type": "waste_schedule",
                "source_id": rs[0]["id"],
                "occurrence_date": d.isoformat(),
                "link": "/facility/checklist",
                "editable": False,
                "tentative": False,
                "details": details,
            }
        )
    return items


def _insurance_items(branch_id, start, end, _kinds):
    """차량 보험 만기(04): 차량마다 가장 최근 보험의 종료일. 갱신한 지난 보험은 보이지 않는다"""
    with get_db() as cur:
        cur.execute(
            """SELECT DISTINCT ON (i.vehicle_id) i.id, i.vehicle_id, i.insurer, i.contract_no, i.end_date, i.contact_phone,
                      v.plate_no, v.model
                 FROM ankle_breaker.vehicle_insurances i
                 JOIN ankle_breaker.vehicles v ON v.id = i.vehicle_id
                WHERE v.branch_id = %s AND v.is_active
                ORDER BY i.vehicle_id, i.end_date DESC, i.id DESC""",
            (branch_id,),
        )
        rows = [r for r in cur.fetchall() if start <= r["end_date"] <= end]
    return [
        {
            "key": f"insurance:{r['id']}",
            "kind": "vehicle_insurance",
            "title": f"{r['model']} {r['plate_no']} 보험 만기",
            "sub": r["insurer"],
            "start_date": r["end_date"].isoformat(),
            "end_date": r["end_date"].isoformat(),
            "start_time": None,
            "end_time": None,
            "all_day": True,
            "source_type": "vehicle_insurance",
            "source_id": r["id"],
            "occurrence_date": r["end_date"].isoformat(),
            "link": "/vehicle/management",
            "editable": False,
            "tentative": False,
            "details": [
                {"label": "차량", "value": f"{r['model']} {r['plate_no']}"},
                {"label": "보험사", "value": r["insurer"]},
                *([{"label": "증권 번호", "value": r["contract_no"]}] if r["contract_no"] else []),
                *([{"label": "연락처", "value": r["contact_phone"]}] if r["contact_phone"] else []),
            ],
        }
        for r in rows
    ]


# 일정 종류 (29 표의 순서). 아직 화면이 없는 원천(수업・레슨・휴강・대회・대관・현수막・전단지・코치 휴무)은 그 기능을 만들 때 더한다.
# 다른 서비스는 register_kind로 더한다(order: 29 표 순서, 작을수록 앞).
KINDS = [
    # order, key, 이름, 기본 표시, 불러오기
    (60, "vehicle_insurance", "차량 보험 만기", True, _insurance_items),
    (70, "waste", "쓰레기 배출", False, _waste_items),
    (90, "vehicle_maintenance", "차량 정비 일정", True, None),
    (100, "academy", "학원 일정", True, None),
]


def register_kind(order, key, label, default_on, load):
    if any(k[1] == key for k in KINDS):
        return
    KINDS.append((order, key, label, default_on, load))
    KINDS.sort(key=lambda k: k[0])


def _kind_keys():
    return [k[1] for k in KINDS]


def kinds():
    return [{"key": k, "label": label, "default_on": on} for _o, k, label, on, _ in KINDS]


def _sort_key(it):
    return (it["start_date"], not it["all_day"], it["start_time"] or "", _kind_keys().index(it["kind"]), it["title"])


def list_schedule(branch_id, start, end, wanted=None):
    """기간 [start, end]의 일정(원천 + 등록 일정)과 공휴일"""
    if start is None or end is None or end < start:
        raise ApiError(400, "VALIDATION_ERROR", "조회 기간을 확인하세요.")
    if (end - start).days > MAX_RANGE_DAYS:
        raise ApiError(400, "VALIDATION_ERROR", f"조회 기간은 {MAX_RANGE_DAYS}일 이내로 하세요.")
    keys = _kind_keys()
    wanted = set(keys if wanted is None else (k for k in wanted if k in keys))
    items = _event_items(branch_id, start, end, wanted)
    for _o, key, _label, _on, load in KINDS:
        if load and key in wanted:
            items.extend(load(branch_id, start, end, wanted))
    items.sort(key=_sort_key)
    return {"items": items, "kinds": kinds(), "holidays": holiday_service.between(start, end)}


# ── 등록 일정: 입력 ────────────────────────────────────────────────────────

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


def _id_list(f, key, label):
    v = f.data.get(key) or []
    if not isinstance(v, list):
        f.errors[key] = f"{label}을(를) 다시 선택하세요."
        return []
    try:
        return list(dict.fromkeys(int(x) for x in v))
    except (TypeError, ValueError):
        f.errors[key] = f"{label}을(를) 다시 선택하세요."
        return []


def _values(branch_id, data):
    f = Form(data)
    v = {
        "type": f.choice("type", "유형", tuple(EVENT_TYPES)),
        "title": f.text("title", "제목", 100, required=True),
        "content": f.text("content", "내용", 2000),
        "all_day": f.flag("all_day", True),
        "start_date": f.day("start_date", "시작일", required=True),
        "end_date": f.day("end_date", "종료일", required=True),
        "repeat_rule": f.choice("repeat_rule", "반복", REPEAT_RULES, default="none"),
        "repeat_until": f.day("repeat_until", "반복 종료일"),
        "audience": f.choice("audience", "대상", tuple(AUDIENCES), default="all"),
        "audience_staff_ids": _id_list(f, "audience_staff_ids", "스태프"),
        "vehicle_id": f.ref("vehicle_id", "차량"),
        "maintenance_item_ids": _id_list(f, "maintenance_item_ids", "정비 항목"),
        "shop_id": f.ref("shop_id", "업체"),
    }
    if v["all_day"]:
        v["start_time"] = v["end_time"] = None
    else:
        v["start_time"] = _time(f, "start_time", "시작 시각")
        v["end_time"] = _time(f, "end_time", "종료 시각")

    sd, ed = v["start_date"], v["end_date"]
    if sd and ed:
        if ed < sd:
            f.errors["end_date"] = "종료일은 시작일과 같거나 뒤여야 합니다."
        elif sd == ed and v["start_time"] and v["end_time"] and v["end_time"] <= v["start_time"]:
            f.errors["end_time"] = "종료 시각은 시작 시각보다 뒤여야 합니다."
        span = (ed - sd).days
        if v["repeat_rule"] == "weekly" and span >= 7:
            f.errors["repeat_rule"] = "7일 이상인 일정은 매주 반복할 수 없습니다."
        if v["repeat_rule"] == "monthly" and span >= 28:
            f.errors["repeat_rule"] = "28일 이상인 일정은 매월 반복할 수 없습니다."
    if v["repeat_rule"] == "none":
        v["repeat_until"] = None
    elif v["repeat_until"] and sd and v["repeat_until"] < sd:
        f.errors["repeat_until"] = "반복 종료일은 시작일과 같거나 뒤여야 합니다."

    if v["audience"] != "staff":
        v["audience_staff_ids"] = []
    elif not v["audience_staff_ids"]:
        f.errors["audience_staff_ids"] = "대상 스태프를 선택하세요."

    if v["type"] != "vehicle_maintenance":
        v["vehicle_id"] = v["shop_id"] = None
        v["maintenance_item_ids"] = []
    elif not v["vehicle_id"]:
        f.errors["vehicle_id"] = "차량을 선택하세요."
    f.check()

    # 다른 행 참조 확인
    with get_db() as cur:
        if v["audience_staff_ids"]:
            allowed = {s["id"] for s in staff_service.options(g.academy["id"], branch_id)}
            if not set(v["audience_staff_ids"]) <= allowed:
                f.errors["audience_staff_ids"] = "이 지점 스태프만 선택할 수 있습니다."
        if v["vehicle_id"]:
            cur.execute("SELECT 1 FROM ankle_breaker.vehicles WHERE id = %s AND branch_id = %s", (v["vehicle_id"], branch_id))
            if not cur.fetchone():
                f.errors["vehicle_id"] = "이 지점 차량만 선택할 수 있습니다."
        if v["shop_id"]:
            cur.execute("SELECT 1 FROM ankle_breaker.vehicle_shops WHERE id = %s AND branch_id = %s", (v["shop_id"], branch_id))
            if not cur.fetchone():
                f.errors["shop_id"] = "이 지점 정비업체만 선택할 수 있습니다."
        if v["maintenance_item_ids"]:
            cur.execute(
                "SELECT count(*) AS n FROM ankle_breaker.vehicle_maintenance_items WHERE id = ANY(%s)",
                (v["maintenance_item_ids"],),
            )
            if cur.fetchone()["n"] != len(v["maintenance_item_ids"]):
                f.errors["maintenance_item_ids"] = "정비 항목을 다시 선택하세요."
    f.check()
    return v


_COLUMNS = (
    "type", "title", "content", "all_day", "start_date", "end_date", "start_time", "end_time",
    "repeat_rule", "repeat_until", "audience", "audience_staff_ids", "vehicle_id", "maintenance_item_ids", "shop_id",
)


def _insert(cur, branch_id, v, parent_id=None, original_date=None):
    cols = (*_COLUMNS, "branch_id", "parent_id", "original_date", "created_by", "updated_by")
    vals = [v[c] for c in _COLUMNS] + [branch_id, parent_id, original_date, g.current_user["id"], g.current_user["id"]]
    cur.execute(
        f"INSERT INTO ankle_breaker.schedule_events ({', '.join(cols)}) VALUES ({', '.join(['%s'] * len(cols))}) RETURNING id",
        vals,
    )
    return cur.fetchone()["id"]


def _get(cur, branch_id, event_id, lock=False):
    cur.execute(
        "SELECT * FROM ankle_breaker.schedule_events WHERE id = %s AND branch_id = %s" + (" FOR UPDATE" if lock else ""),
        (event_id, branch_id),
    )
    row = cur.fetchone()
    if not row:
        raise ApiError(404, "NOT_FOUND", "일정을 찾을 수 없습니다.")
    return row


def get_event(branch_id, event_id):
    with get_db() as cur:
        cur.execute(_EVENT_SELECT + " WHERE e.id = %s AND e.branch_id = %s", (event_id, branch_id))
        row = cur.fetchone()
    if not row:
        raise ApiError(404, "NOT_FOUND", "일정을 찾을 수 없습니다.")
    return _serialize_event(row)


def create_event(branch_id, data):
    v = _values(branch_id, data)
    with get_db() as cur:
        new_id = _insert(cur, branch_id, v)
    return get_event(branch_id, new_id)


def _scope(scope, occur, row):
    """반복이 아니면 늘 all. this・following은 회차 날짜가 있어야 한다"""
    if row["repeat_rule"] == "none":
        return "all", None
    if scope not in SCOPES:
        raise ApiError(400, "VALIDATION_ERROR", "수정 범위를 선택하세요.")
    if scope == "all":
        return "all", None
    if occur is None or occur not in occurrences(row, occur, occur, ()):
        raise ApiError(400, "VALIDATION_ERROR", "반복 일정의 날짜를 확인하세요.")
    if scope == "following" and occur == row["start_date"]:
        return "all", None
    return scope, occur


def update_event(branch_id, event_id, data, scope=None, occur=None):
    v = _values(branch_id, data)
    with get_db() as cur:
        row = _get(cur, branch_id, event_id, lock=True)
        scope, occur = _scope(scope, occur, row)
        if scope == "all":
            sets = ", ".join(f"{c} = %s" for c in _COLUMNS)
            cur.execute(
                f"UPDATE ankle_breaker.schedule_events SET {sets}, updated_by = %s WHERE id = %s",
                [v[c] for c in _COLUMNS] + [g.current_user["id"], event_id],
            )
            if v["repeat_rule"] == "none" or v["start_date"] != row["start_date"] or v["repeat_rule"] != row["repeat_rule"]:
                cur.execute("DELETE FROM ankle_breaker.schedule_event_skips WHERE event_id = %s", (event_id,))
            result_id = event_id
        elif scope == "this":
            cur.execute(
                "INSERT INTO ankle_breaker.schedule_event_skips (event_id, occur_date) VALUES (%s, %s) ON CONFLICT DO NOTHING",
                (event_id, occur),
            )
            v = {**v, "repeat_rule": "none", "repeat_until": None}
            result_id = _insert(cur, branch_id, v, parent_id=event_id, original_date=occur)
        else:  # following: 원래 반복은 전날까지, 이 날부터 새 반복
            cur.execute(
                "UPDATE ankle_breaker.schedule_events SET repeat_until = %s, updated_by = %s WHERE id = %s",
                (occur - timedelta(days=1), g.current_user["id"], event_id),
            )
            if v["repeat_until"] is None and v["repeat_rule"] != "none":
                v["repeat_until"] = row["repeat_until"]
            result_id = _insert(cur, branch_id, v)
    return get_event(branch_id, result_id)


def delete_event(branch_id, event_id, scope=None, occur=None):
    with get_db() as cur:
        row = _get(cur, branch_id, event_id, lock=True)
        scope, occur = _scope(scope, occur, row)
        if scope == "all":
            # "이 일정만" 바꿔 따로 만든 회차도 함께 지운다
            cur.execute(
                "DELETE FROM ankle_breaker.schedule_events WHERE branch_id = %s AND (id = %s OR parent_id = %s)",
                (branch_id, event_id, event_id),
            )
        elif scope == "this":
            cur.execute(
                "INSERT INTO ankle_breaker.schedule_event_skips (event_id, occur_date) VALUES (%s, %s) ON CONFLICT DO NOTHING",
                (event_id, occur),
            )
        else:
            cur.execute(
                "UPDATE ankle_breaker.schedule_events SET repeat_until = %s, updated_by = %s WHERE id = %s",
                (occur - timedelta(days=1), g.current_user["id"], event_id),
            )


def options(branch_id):
    """일정 등록 양식의 선택 목록"""
    with get_db() as cur:
        cur.execute(
            "SELECT id, plate_no, model FROM ankle_breaker.vehicles WHERE branch_id = %s AND is_active ORDER BY model, plate_no",
            (branch_id,),
        )
        vehicles = cur.fetchall()
        cur.execute("SELECT id, name FROM ankle_breaker.vehicle_maintenance_items WHERE is_active ORDER BY sort_order, id")
        items = cur.fetchall()
        cur.execute(
            "SELECT id, name FROM ankle_breaker.vehicle_shops WHERE branch_id = %s AND is_active ORDER BY name",
            (branch_id,),
        )
        shops = cur.fetchall()
    staff = [
        {"id": s["id"], "name": s["name"], "role": s["role"], "color": s["color"]}
        for s in staff_service.options(g.academy["id"], branch_id)
    ]
    return {
        "event_types": [{"value": k, "label": v} for k, v in EVENT_TYPES.items()],
        "staff": staff,
        "vehicles": vehicles,
        "maintenance_items": items,
        "shops": shops,
    }
