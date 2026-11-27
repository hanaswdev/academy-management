"""시설 점검 (22_FACILITY_INSPECTION.md). 지점별, 코치 전체가 함께 쓰는 체크.

- 항목・장소・빈도・기준 요일/일・마감 시점・사진 필수・쓰레기 배출 일정은 시설관리(06, facility_service)를 그대로 쓴다.
- 주기(period_key): daily 'YYYY-MM-DD' · weekly ISO 주 'YYYY-Www'(월~일) · monthly 'YYYY-MM'.
  주기마다 한 번 체크하면 완료다(누가 하든). as_needed(수시)는 이력만 남는다(period_key = 체크한 날, 제한 없음).
- 기준 요일/일이 있는 매주・매월 항목은 그날 "오늘" 탭에 나오고, 그날이 지나도록 체크가 없으면 지연으로 "오늘"에 남는다.
  "이번 주"・"이번 달" 탭은 그 밖의 매주・매월 항목(기준 없는 항목, 아직 오지 않았거나 이미 끝낸 기준 항목)이다.
- 체크 취소: 같은 날 안에서 체크한 본인만.
- "주문" 항목의 비용은 지출(28, 카테고리 소모품 supplies)로 자동 등록한다(source_type facility_order).
- overdue(branch_id, until_day): 지난 주기의 미완료 항목(운영현황 30에서 쓴다).
"""
import calendar
import unicodedata
from datetime import date, timedelta

from flask import g
from psycopg2 import errors

from handler.db_handler import get_db
from handler.response_handler import ApiError, iso
from services import enrollment_service, file_service, finance_service
from services import facility_service as fac
from utils.clock import today as kst_today
from utils.forms import Form

RESULTS = ("ok", "issue")
PHOTO_FEATURE = "facility_check_photo"
MAX_COST = 100_000_000
FINANCE_SOURCE = "facility_order"


def nfc(s):
    return unicodedata.normalize("NFC", s) if isinstance(s, str) else s


# ── 주기 ──────────────────────────────────────────────────────────────────

def period_key(freq, d):
    if freq == "weekly":
        y, w, _ = d.isocalendar()
        return f"{y}-W{w:02d}"
    if freq == "monthly":
        return f"{d.year}-{d.month:02d}"
    return d.isoformat()


def period_range(freq, key):
    """주기 key → (시작일, 끝일). 형식이 틀리면 ValueError"""
    if freq == "weekly":
        y, w = key.split("-W")
        start = date.fromisocalendar(int(y), int(w), 1)
        return start, start + timedelta(days=6)
    if freq == "monthly":
        y, m = (int(x) for x in key.split("-"))
        return date(y, m, 1), date(y, m, calendar.monthrange(y, m)[1])
    d = date.fromisoformat(key)
    return d, d


def due_date(item, d):
    """d가 속한 주기에서 항목의 기준일(기준 요일/일이 없으면 None)"""
    if item["frequency"] == "weekly" and item["base_weekday"]:
        return d - timedelta(days=d.isoweekday() - 1) + timedelta(days=item["base_weekday"] - 1)
    if item["frequency"] == "monthly" and item["base_day"]:
        return date(d.year, d.month, min(item["base_day"], calendar.monthrange(d.year, d.month)[1]))
    return None


def period_label(freq, key):
    start, end = period_range(freq, key)
    if freq == "weekly":
        return f"{start.month}월 {start.day}일 – {end.month}월 {end.day}일"
    if freq == "monthly":
        return f"{start.year}년 {start.month}월"
    return f"{start.month}월 {start.day}일"


# ── 불러오기 ──────────────────────────────────────────────────────────────

_ITEM_SQL = """
    SELECT i.id, i.location_id, l.name AS location_name, l.sort_order AS location_order, i.item_type, i.title,
           i.frequency, i.base_weekday, i.base_day, i.due_timing, i.photo_required, i.note, i.sort_order, i.is_active,
           (i.created_at AT TIME ZONE 'Asia/Seoul')::date AS created_on
      FROM ankle_breaker.facility_check_items i
      JOIN ankle_breaker.facility_locations l ON l.id = i.location_id
"""

_CHECK_SQL = """
    SELECT c.id, c.item_id, c.frequency, c.period_key, c.check_date, c.result, c.note, c.cost, c.cost_method,
           c.checked_by, c.checked_at, COALESCE(NULLIF(s.nickname, ''), s.name) AS checked_by_name,
           f.id AS photo_id, f.original_filename AS photo_name
      FROM ankle_breaker.facility_checks c
      LEFT JOIN ankle_breaker.staff s ON s.id = c.checked_by
      LEFT JOIN ankle_breaker.files f ON f.id = c.photo_file_id
"""


def _items(cur, branch_id, where="i.is_active", params=()):
    cur.execute(_ITEM_SQL + f" WHERE i.branch_id = %s AND {where} ORDER BY l.sort_order, l.id, i.sort_order, i.id",
                (branch_id, *params))
    return cur.fetchall()


def _me():
    u = getattr(g, "current_user", None)
    return u["id"] if u else None


def _check_out(c, item=None, today=None):
    if not c:
        return None
    today = today or kst_today()
    due = due_date(item, c["check_date"]) if item else None
    return {
        "id": c["id"],
        "result": c["result"],
        "note": c["note"],
        "photo": {"id": c["photo_id"], "original_filename": c["photo_name"]} if c["photo_id"] else None,
        "cost": c["cost"],
        "cost_method": c["cost_method"],
        "checked_by": c["checked_by"],
        "checked_by_name": c["checked_by_name"],
        "checked_at": iso(c["checked_at"]),
        "check_date": c["check_date"].isoformat(),
        "late": bool(due and c["check_date"] > due),
        "can_undo": c["checked_by"] == _me() and c["check_date"] == today,
    }


def _item_out(it, day, check=None, extra=None):
    due = due_date(it, day)
    return {
        "id": it["id"],
        "location_id": it["location_id"],
        "title": it["title"],
        "item_type": it["item_type"],
        "frequency": it["frequency"],
        "base_weekday": it["base_weekday"],
        "base_day": it["base_day"],
        "due_timing": it["due_timing"],
        "photo_required": it["photo_required"],
        "note": it["note"],
        "period_key": period_key(it["frequency"], day),
        "due_date": due.isoformat() if due else None,
        "late": bool(due and due < day and not check),
        "check": _check_out(check, it, day) if it["frequency"] != "as_needed" else None,
        **(extra or {}),
    }


def _group(items):
    """[(item_row, item_out)] → 장소별 묶음"""
    groups = []
    for row, out in items:
        if not groups or groups[-1]["location_id"] != row["location_id"]:
            groups.append({"location_id": row["location_id"], "name": row["location_name"], "items": [], "done": 0, "total": 0})
        grp = groups[-1]
        grp["items"].append(out)
        if row["frequency"] != "as_needed":
            grp["total"] += 1
            grp["done"] += 1 if out["check"] else 0
    return groups


def _waste_today(cur, branch_id, day):
    cur.execute(
        """SELECT id, waste_type, vendor_name, vendor_phone, note FROM ankle_breaker.waste_schedules
            WHERE branch_id = %s AND weekday = %s AND is_active ORDER BY waste_type, id""",
        (branch_id, day.isoweekday()),
    )
    return cur.fetchall()


# ── 화면(오늘・이번 주・이번 달・수시) ─────────────────────────────────────

def board(branch_id, day=None):
    day = day or kst_today()
    fac.ensure_defaults(branch_id)
    with get_db() as cur:
        items = _items(cur, branch_id)
        keys = [period_key(f, day) for f in ("daily", "weekly", "monthly")]
        cur.execute(_CHECK_SQL + " WHERE c.branch_id = %s AND c.frequency <> 'as_needed' AND c.period_key = ANY(%s)",
                    (branch_id, keys))
        checks = {(c["item_id"], c["period_key"]): c for c in cur.fetchall()}
        cur.execute(_CHECK_SQL + " WHERE c.branch_id = %s AND c.frequency = 'as_needed' AND c.check_date = %s ORDER BY c.checked_at DESC",
                    (branch_id, day))
        today_needed = {}
        for c in cur.fetchall():
            today_needed.setdefault(c["item_id"], []).append(c)
        cur.execute(
            """SELECT DISTINCT ON (c.item_id) c.item_id, c.checked_at, COALESCE(NULLIF(s.nickname, ''), s.name) AS checked_by_name
                 FROM ankle_breaker.facility_checks c LEFT JOIN ankle_breaker.staff s ON s.id = c.checked_by
                WHERE c.branch_id = %s AND c.frequency = 'as_needed' ORDER BY c.item_id, c.checked_at DESC""",
            (branch_id,),
        )
        last_needed = {r["item_id"]: r for r in cur.fetchall()}
        waste = _waste_today(cur, branch_id, day)

    waste_labels = [fac_waste_label(w["waste_type"]) for w in waste]
    tabs = {"today": [], "week": [], "month": [], "as_needed": []}
    for it in items:
        freq = it["frequency"]
        if freq == "as_needed":
            last = last_needed.get(it["id"])
            tabs["as_needed"].append((it, _item_out(it, day, extra={
                "checks": [_check_out(c, it, day) for c in today_needed.get(it["id"], [])],
                "last_checked_at": iso(last["checked_at"]) if last else None,
                "last_checked_by_name": last["checked_by_name"] if last else None,
            })))
            continue
        check = checks.get((it["id"], period_key(freq, day)))
        extra = {"waste": waste_labels} if freq == "daily" and nfc(it["title"]).replace(" ", "") == "쓰레기배출" else None
        out = _item_out(it, day, check, extra)
        if freq == "daily":
            tabs["today"].append((it, out))
            continue
        due = due_date(it, day)
        on_today = due is not None and (due == day or (due < day and (not check or check["check_date"] == day)))
        tabs["today" if on_today else ("week" if freq == "weekly" else "month")].append((it, out))

    groups = {k: _group(v) for k, v in tabs.items()}
    done = sum(gr["done"] for gr in groups["today"])
    total = sum(gr["total"] for gr in groups["today"])
    return {
        "date": day.isoformat(),
        "week_key": keys[1],
        "month_key": keys[2],
        "progress": {"done": done, "total": total},
        "waste": waste,
        "tabs": groups,
        "counts": {k: {"done": sum(gr["done"] for gr in v), "total": sum(gr["total"] for gr in v)} for k, v in groups.items()},
        "is_manager": enrollment_service.is_manager(branch_id),
        "me": _me(),
    }


_WASTE_LABELS = {"general": "일반", "recycle": "재활용", "food": "음식물", "bulky": "대형", "vinyl": "비닐류", "nonflammable": "불연성"}


def fac_waste_label(code):
    return _WASTE_LABELS.get(code, code)


# ── 체크・취소 ─────────────────────────────────────────────────────────────

def check(branch_id, data):
    day = kst_today()
    f = Form(data)
    item_id = f.ref("item_id", "점검 항목", required=True)
    result = f.choice("result", "결과", RESULTS, "ok")
    note = nfc(f.text("note", "메모", 500))
    cost = f.integer("cost", "비용", lo=1, hi=MAX_COST)
    method = data.get("cost_method") if isinstance(data, dict) else None
    if method in ("", None):
        method = None
    elif method not in finance_service.METHODS:
        f.errors["cost_method"] = "결제 수단을 선택하세요."
    f.check()
    photo_id = file_service.check_attachable(data.get("photo_file_id"), PHOTO_FEATURE, branch_id)

    with get_db() as cur:
        cur.execute(_ITEM_SQL + " WHERE i.id = %s AND i.branch_id = %s", (item_id, branch_id))
        it = cur.fetchone()
        if not it:
            raise ApiError(404, "NOT_FOUND", "점검 항목을 찾을 수 없습니다.")
        if not it["is_active"]:
            raise ApiError(409, "INACTIVE", "비활성화된 점검 항목입니다.")
        errs = {}
        if it["photo_required"] and not photo_id:
            errs["photo_file_id"] = "사진을 올리세요."
        if result == "issue" and not note:
            errs["note"] = "이상 내용을 입력하세요."
        if cost is not None and it["item_type"] != "order":
            errs["cost"] = "주문 항목에만 비용을 입력할 수 있습니다."
        if method and cost is None:
            errs["cost"] = "비용을 입력하세요."
        if errs:
            raise ApiError(400, "VALIDATION_ERROR", "입력값을 확인하세요.", errs)
        try:
            cur.execute(
                """INSERT INTO ankle_breaker.facility_checks
                          (branch_id, item_id, frequency, period_key, check_date, result, note, photo_file_id, cost, cost_method, checked_by)
                   VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s) RETURNING id""",
                (branch_id, item_id, it["frequency"], period_key(it["frequency"], day), day, result, note, photo_id,
                 cost, method if cost else None, _me()),
            )
        except errors.UniqueViolation:
            raise ApiError(409, "ALREADY_CHECKED", "이미 체크된 항목입니다. 새로고침한 뒤 확인하세요.") from None
        cid = cur.fetchone()["id"]
        if cost:
            finance_service.sync_source(cur, FINANCE_SOURCE, cid)
    return board(branch_id, day)


def undo(branch_id, check_id):
    day = kst_today()
    with get_db() as cur:
        cur.execute("SELECT id, checked_by, check_date FROM ankle_breaker.facility_checks WHERE id = %s AND branch_id = %s FOR UPDATE",
                    (check_id, branch_id))
        c = cur.fetchone()
        if not c:
            raise ApiError(404, "NOT_FOUND", "체크 기록을 찾을 수 없습니다.")
        if c["checked_by"] != _me():
            raise ApiError(403, "FORBIDDEN", "본인이 한 체크만 취소할 수 있습니다.")
        if c["check_date"] != day:
            raise ApiError(409, "TOO_LATE", "체크한 날이 지나 취소할 수 없습니다.")
        finance_service.remove_source(cur, FINANCE_SOURCE, check_id)
        cur.execute("DELETE FROM ankle_breaker.facility_checks WHERE id = %s", (check_id,))
    return board(branch_id, day)


# ── 기간별 판정(이력・완료율・미완료) ─────────────────────────────────────

def _period_rows(cur, branch_id, freq, keys, today):
    """[(key, item, check | None, status)] — 주기 key마다 그 주기에 해야 했던 항목.
    항목은 주기가 끝나기 전에 만들어졌고, 지금 활성이거나 그 주기에 체크가 있는 것.
    status: ok / issue / missed(주기가 끝남) / open(진행 중)"""
    if not keys:
        return []
    items = _items(cur, branch_id, "i.frequency = %s", (freq,))
    cur.execute(_CHECK_SQL + " WHERE c.branch_id = %s AND c.frequency = %s AND c.period_key = ANY(%s)",
                (branch_id, freq, list(keys)))
    checks = {(c["item_id"], c["period_key"]): c for c in cur.fetchall()}
    out = []
    for key in keys:
        start, end = period_range(freq, key)
        for it in items:
            c = checks.get((it["id"], key))
            if not c and (not it["is_active"] or it["created_on"] > end):
                continue
            status = c["result"] if c else ("missed" if end < today else "open")
            out.append((key, it, c, status))
    return out


def _mode_key(mode, value):
    freq = {"day": "daily", "week": "weekly", "month": "monthly"}.get(mode)
    if not freq or not isinstance(value, str):
        raise ApiError(400, "VALIDATION_ERROR", "기간을 확인하세요.")
    if freq != "daily" and len(value) == 10:  # 날짜를 주면 그날이 든 주・달
        try:
            value = period_key(freq, date.fromisoformat(value))
        except ValueError:
            raise ApiError(400, "VALIDATION_ERROR", "기간을 확인하세요.") from None
    try:
        start, end = period_range(freq, value)
    except (ValueError, TypeError):
        raise ApiError(400, "VALIDATION_ERROR", "기간을 확인하세요.") from None
    if period_key(freq, start) != value:
        raise ApiError(400, "VALIDATION_ERROR", "기간을 확인하세요.")
    return freq, value, start, end


def history(branch_id, mode, value):
    """기간(day 'YYYY-MM-DD' · week 'YYYY-Www' · month 'YYYY-MM')의 항목별 체크 현황.
    day는 매일 항목 + 그날 한 매주・매월・수시 체크(others)."""
    today = kst_today()
    freq, value, start, end = _mode_key(mode, value)
    with get_db() as cur:
        rows = _period_rows(cur, branch_id, freq, [value], today)
        others = []
        if freq == "daily":
            cur.execute(_CHECK_SQL + " WHERE c.branch_id = %s AND c.frequency <> 'daily' AND c.check_date = %s ORDER BY c.checked_at",
                        (branch_id, start))
            other_checks = cur.fetchall()
            if other_checks:
                ids = list({c["item_id"] for c in other_checks})
                cur.execute(_ITEM_SQL + " WHERE i.id = ANY(%s)", (ids,))
                by_id = {i["id"]: i for i in cur.fetchall()}
                others = [(by_id[c["item_id"]], c) for c in other_checks if c["item_id"] in by_id]
                others.sort(key=lambda p: (p[0]["location_order"], p[0]["location_id"], p[0]["sort_order"], p[0]["id"], p[1]["checked_at"]))

    def entry(it, c, status):
        return {"id": it["id"], "location_id": it["location_id"], "location_name": it["location_name"], "title": it["title"],
                "item_type": it["item_type"], "frequency": it["frequency"], "base_weekday": it["base_weekday"],
                "base_day": it["base_day"], "due_timing": it["due_timing"], "photo_required": it["photo_required"],
                "status": status, "check": _check_out(c, it, today)}

    groups = []
    for _key, it, c, status in rows:
        if not groups or groups[-1]["location_id"] != it["location_id"]:
            groups.append({"location_id": it["location_id"], "name": it["location_name"], "items": []})
        groups[-1]["items"].append(entry(it, c, status))
    summary = {s: sum(1 for r in rows if r[3] == s) for s in ("ok", "issue", "missed", "open")}
    return {
        "mode": mode,
        "value": value,
        "label": period_label(freq, value),
        "start": start.isoformat(),
        "end": end.isoformat(),
        "groups": groups,
        "summary": {**summary, "total": len(rows)},
        "others": [entry(it, c, c["result"]) for it, c in others],
    }


def _month_keys(month_start, month_end, until):
    """월 안의 주기 key (일・ISO 주(목요일이 그 달) ・월) — until(포함) 이후 시작하는 주기는 뺀다"""
    days = [month_start + timedelta(days=i) for i in range((month_end - month_start).days + 1)]
    daily = [d.isoformat() for d in days if d <= until]
    weekly = sorted({period_key("weekly", d) for d in days if d.isoweekday() == 4 and d - timedelta(days=3) <= until})
    monthly = [period_key("monthly", month_start)] if month_start <= until else []
    return {"daily": daily, "weekly": weekly, "monthly": monthly}


def monthly_stats(branch_id, month):
    """매니저: 그 달의 장소별 완료율. 끝난 주기 전부 + 진행 중 주기 가운데 이미 끝낸 것을 센다."""
    if not enrollment_service.is_manager(branch_id):
        raise ApiError(403, "FORBIDDEN", "매니저만 볼 수 있습니다.")
    today = kst_today()
    _freq, month, start, end = _mode_key("month", month)
    keys = _month_keys(start, end, today)
    per = {}
    with get_db() as cur:
        cur.execute("SELECT id, name, sort_order FROM ankle_breaker.facility_locations WHERE branch_id = %s ORDER BY sort_order, id",
                    (branch_id,))
        locs = cur.fetchall()
        for freq, ks in keys.items():
            for _key, it, _c, status in _period_rows(cur, branch_id, freq, ks, today):
                if status == "open":
                    continue
                p = per.setdefault(it["location_id"], {"expected": 0, "done": 0, "issue": 0})
                p["expected"] += 1
                p["done"] += 1 if status in ("ok", "issue") else 0
                p["issue"] += 1 if status == "issue" else 0
    rows = []
    for loc in locs:
        p = per.get(loc["id"])
        if not p:
            continue
        rows.append({"location_id": loc["id"], "name": loc["name"], **p,
                     "rate": round(p["done"] * 100 / p["expected"]) if p["expected"] else None})
    exp = sum(r["expected"] for r in rows)
    done = sum(r["done"] for r in rows)
    return {"month": month, "label": period_label("monthly", month), "locations": rows,
            "total": {"expected": exp, "done": done, "rate": round(done * 100 / exp) if exp else None}}


def overdue(branch_id, until_day=None, days=7):
    """지난 주기의 미완료 항목(운영현황 30 「시설 점검 미완료」).
    until_day 전에 끝난 주기만 본다: 매일은 최근 days일, 매주는 바로 전 주, 매월은 바로 전 달."""
    until_day = until_day or kst_today()
    last = until_day - timedelta(days=1)
    keys = {
        "daily": [(until_day - timedelta(days=i)).isoformat() for i in range(days, 0, -1)],
        "weekly": [period_key("weekly", last - timedelta(days=last.isoweekday() % 7))],
        "monthly": [period_key("monthly", until_day.replace(day=1) - timedelta(days=1))],
    }
    out = []
    with get_db() as cur:
        for freq, ks in keys.items():
            for key, it, _c, status in _period_rows(cur, branch_id, freq, ks, until_day):
                if status != "missed":
                    continue
                start, end = period_range(freq, key)
                due = due_date(it, start)
                out.append({"item_id": it["id"], "title": it["title"], "location_id": it["location_id"],
                            "location_name": it["location_name"], "frequency": freq, "period_key": key,
                            "period_label": period_label(freq, key), "period_end": end.isoformat(),
                            "due_date": due.isoformat() if due else None})
    return out


def recent_issues(branch_id, since_day):
    """since_day 이후의 "이상 있음" 체크(운영현황 30 알림용)"""
    with get_db() as cur:
        cur.execute(_CHECK_SQL + """ JOIN ankle_breaker.facility_check_items i ON i.id = c.item_id
                     WHERE c.branch_id = %s AND c.result = 'issue' AND c.check_date >= %s ORDER BY c.checked_at DESC""",
                    (branch_id, since_day))
        rows = cur.fetchall()
        ids = list({r["item_id"] for r in rows})
        cur.execute(_ITEM_SQL + " WHERE i.id = ANY(%s)", (ids,))
        items = {i["id"]: i for i in cur.fetchall()}
    return [{"item_id": r["item_id"], "title": items[r["item_id"]]["title"], "location_name": items[r["item_id"]]["location_name"],
             **_check_out(r, items[r["item_id"]])} for r in rows if r["item_id"] in items]


# ── 지출(28) ──────────────────────────────────────────────────────────────

def _order_loader(cur, cid):
    cur.execute(
        """SELECT c.branch_id, c.cost, c.cost_method, c.check_date, c.checked_by, i.title
             FROM ankle_breaker.facility_checks c JOIN ankle_breaker.facility_check_items i ON i.id = c.item_id
            WHERE c.id = %s""",
        (cid,),
    )
    r = cur.fetchone()
    if not r:
        return None
    if not r["cost"]:
        return r["branch_id"], None
    return r["branch_id"], {"category_code": "supplies", "tx_date": r["check_date"], "amount": r["cost"], "method": r["cost_method"],
                            "description": f"시설 점검 · {r['title']}"[:200], "created_by": r["checked_by"]}


finance_service.register_source(FINANCE_SOURCE, "시설 점검 주문", "/coach/facility-inspection", _order_loader,
                                "SELECT id FROM ankle_breaker.facility_checks WHERE cost IS NOT NULL")
