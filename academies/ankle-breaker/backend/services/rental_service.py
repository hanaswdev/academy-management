"""렌탈: 가격표・이용수칙 (09_RENTAL_MANAGEMENT.md), 예약현황 (10_RENTAL_RESERVATIONS.md). 모두 지점별.

연동
- 수입・지출(28): 예약금・잔금은 입금 확인한 날 대관료 수입, 환불은 환불일에 대관료 환불 지출(finance SOURCES).
- 학원일정(29): "대관 예약" 종류. 예약대기는 임시(흐리게).
- 메시지(27): 저장 시 RENTAL_DEPOSIT_GUIDE, 예약금 확인 시 RENTAL_DEPOSIT_PAID, 이용 1시간 전 RENTAL_BALANCE_GUIDE(예약 발송),
  잔금 확인 시 RENTAL_BALANCE_PAID, 학원 사정 취소 시 RENTAL_CANCELLED_BY_ACADEMY. 모두 자동 발송(템플릿이 켜져 있을 때).
결제는 지금 오프라인만(관리자 입금 확인). 온라인(토스)은 결제 기능 때 더한다.
"""
import math
import re
from datetime import datetime, time, timedelta, timezone
from decimal import Decimal

from flask import g
from psycopg2 import errors

from handler.db_handler import get_db
from handler.response_handler import ApiError, iso
from services import court_service, finance_service, message_service, schedule_service
from utils.forms import Form
from utils.clock import today as kst_today

PURPOSES = {"game": "게임", "filming": "촬영"}
UNITS = {"court": "코트", "person": "1인"}
STATUSES = {"pending": "예약대기", "confirmed": "예약완료", "completed": "이용완료", "cancelled": "취소"}
PAY_METHODS = ("transfer", "card", "cash")
NOTICE_TYPES = ("rule", "procedure")
WEEKDAYS = "월화수목금토일"
KST = timezone(timedelta(hours=9))
SOURCE = "rental_reservation"
BALANCE_GUIDE_BEFORE = timedelta(hours=1)

DEFAULT_RULES = (
    "실내 전용 운동화 착용 필수 - 외부 신발 착용 금지",
    "음식물 반입 제한 - 물, 이온음료 제외",
    "시설 및 장비 훼손 금지 - 파손 시 변상 책임 발생",
    "이용 시간 준수 - 예약 시간 및 인원 초과 시 추가 요금 부과",
    "사용 후 정리 정돈 필수 - 쓰레기 수거 및 장비 원위치",
    "과도한 소음 및 비매너 행동 금지",
    "안전사고 예방을 위한 기본 수칙 준수",
)
DEFAULT_PROCEDURES = (
    "대관 문의 010-9740-0980 문자",
    "보증금(대관료 50%) 입금 시 예약 확정",
    "입금 시 환불 불가",
)


def _nf(what):
    return ApiError(404, "NOT_FOUND", f"{what}을(를) 찾을 수 없습니다.")


def _d(v):
    return v.isoformat() if v else None


def _hm(t):
    return t.strftime("%H:%M") if t else None


def _num(v):
    return float(v) if isinstance(v, Decimal) else v


def _hours_text(h):
    h = _num(h)
    return f"{int(h)}" if float(h).is_integer() else f"{h}"


# ── 설정・안내문 ──────────────────────────────────────────────────────────

def ensure_defaults(branch_id):
    """지점의 기본 이용 규칙・대관 절차를 한 번 채운다."""
    with get_db() as cur:
        cur.execute(
            "INSERT INTO ankle_breaker.branch_seeds (branch_id, feature) VALUES (%s, 'rental') ON CONFLICT DO NOTHING RETURNING branch_id",
            (branch_id,),
        )
        if not cur.fetchone():
            return
        for kind, items in (("rule", DEFAULT_RULES), ("procedure", DEFAULT_PROCEDURES)):
            for n, content in enumerate(items, 1):
                cur.execute(
                    "INSERT INTO ankle_breaker.rental_notices (branch_id, notice_type, content, sort_order) VALUES (%s, %s, %s, %s)",
                    (branch_id, kind, content, n),
                )
        cur.execute("INSERT INTO ankle_breaker.rental_settings (branch_id) VALUES (%s) ON CONFLICT DO NOTHING", (branch_id,))


def get_settings(branch_id):
    with get_db() as cur:
        cur.execute("SELECT * FROM ankle_breaker.rental_settings WHERE branch_id = %s", (branch_id,))
        r = cur.fetchone()
    if not r:
        return {"deposit_rate": 50.0, "inquiry_phone": None, "bank_account": None, "deposit_overdue_hours": 24}
    return {"deposit_rate": _num(r["deposit_rate"]), "inquiry_phone": r["inquiry_phone"], "bank_account": r["bank_account"],
            "deposit_overdue_hours": r["deposit_overdue_hours"]}


def update_settings(branch_id, data):
    f = Form(data)
    v = {
        "deposit_rate": f.decimal("deposit_rate", "보증금 비율", lo=0, hi=100, required=True),
        "inquiry_phone": f.phone("inquiry_phone"),
        "bank_account": f.text("bank_account", "입금 계좌", 200),
        "deposit_overdue_hours": f.integer("deposit_overdue_hours", "예약금 미입금 표시 시간", lo=1, hi=720) or 24,
    }
    f.check()
    with get_db() as cur:
        cur.execute(
            """INSERT INTO ankle_breaker.rental_settings (branch_id, deposit_rate, inquiry_phone, bank_account, deposit_overdue_hours)
               VALUES (%(b)s, %(deposit_rate)s, %(inquiry_phone)s, %(bank_account)s, %(deposit_overdue_hours)s)
               ON CONFLICT (branch_id) DO UPDATE SET deposit_rate = EXCLUDED.deposit_rate, inquiry_phone = EXCLUDED.inquiry_phone,
                   bank_account = EXCLUDED.bank_account, deposit_overdue_hours = EXCLUDED.deposit_overdue_hours""",
            {**v, "b": branch_id},
        )
    return get_settings(branch_id)


def list_notices(branch_id):
    ensure_defaults(branch_id)
    with get_db() as cur:
        cur.execute(
            "SELECT id, notice_type, content, sort_order, is_active FROM ankle_breaker.rental_notices WHERE branch_id = %s ORDER BY notice_type DESC, sort_order, id",
            (branch_id,),
        )
        return cur.fetchall()


def _notice_values(data, creating):
    f = Form(data)
    v = {"content": f.text("content", "내용", 255, required=True), "is_active": f.flag("is_active", True)}
    if creating:
        v["notice_type"] = f.choice("notice_type", "구분", NOTICE_TYPES)
    f.check()
    return v


def create_notice(branch_id, data):
    v = _notice_values(data, True)
    with get_db() as cur:
        cur.execute(
            """INSERT INTO ankle_breaker.rental_notices (branch_id, notice_type, content, is_active, sort_order)
               VALUES (%s, %s, %s, %s, (SELECT COALESCE(max(sort_order), 0) + 1 FROM ankle_breaker.rental_notices
                                        WHERE branch_id = %s AND notice_type = %s))""",
            (branch_id, v["notice_type"], v["content"], v["is_active"], branch_id, v["notice_type"]),
        )
    return list_notices(branch_id)


def update_notice(branch_id, nid, data):
    v = _notice_values(data, False)
    with get_db() as cur:
        cur.execute(
            "UPDATE ankle_breaker.rental_notices SET content = %s, is_active = %s WHERE id = %s AND branch_id = %s RETURNING id",
            (v["content"], v["is_active"], nid, branch_id),
        )
        if not cur.fetchone():
            raise _nf("안내 항목")
    return list_notices(branch_id)


def delete_notice(branch_id, nid):
    with get_db() as cur:
        cur.execute("DELETE FROM ankle_breaker.rental_notices WHERE id = %s AND branch_id = %s RETURNING id", (nid, branch_id))
        if not cur.fetchone():
            raise _nf("안내 항목")
    return list_notices(branch_id)


def reorder_notices(branch_id, notice_type, ids):
    if notice_type not in NOTICE_TYPES or not isinstance(ids, list) or not all(isinstance(i, int) for i in ids):
        raise ApiError(400, "VALIDATION_ERROR", "순서를 확인하세요.")
    with get_db() as cur:
        cur.execute("SELECT id FROM ankle_breaker.rental_notices WHERE branch_id = %s AND notice_type = %s", (branch_id, notice_type))
        if sorted(r["id"] for r in cur.fetchall()) != sorted(ids):
            raise ApiError(400, "VALIDATION_ERROR", "목록이 바뀌었습니다. 새로 고친 뒤 다시 시도하세요.")
        for n, nid in enumerate(ids, 1):
            cur.execute("UPDATE ankle_breaker.rental_notices SET sort_order = %s WHERE id = %s AND sort_order <> %s", (n, nid, n))
    return list_notices(branch_id)


def _notice_text(branch_id, notice_type):
    rows = [n for n in list_notices(branch_id) if n["notice_type"] == notice_type and n["is_active"]]
    return "\n".join(f"{i}. {n['content']}" for i, n in enumerate(rows, 1))


# ── 대관 가능 시간 ────────────────────────────────────────────────────────

def list_hours(branch_id):
    with get_db() as cur:
        cur.execute(
            "SELECT id, weekday, start_time, end_time FROM ankle_breaker.rental_available_hours WHERE branch_id = %s ORDER BY weekday, start_time",
            (branch_id,),
        )
        return [{"id": r["id"], "weekday": r["weekday"], "start_time": _hm(r["start_time"]), "end_time": _hm(r["end_time"])} for r in cur.fetchall()]


def _time(f, key, label, required=True):
    v = f.data.get(key)
    if v in (None, ""):
        if required:
            f.errors[key] = f"{label}을(를) 선택하세요."
        return None
    try:
        return time.fromisoformat(str(v)[:5])
    except ValueError:
        f.errors[key] = f"{label}이(가) 올바르지 않습니다."
        return None


def save_hours(branch_id, data):
    """요일별 시간대 전체를 바꾼다: {ranges: [{weekday, start_time, end_time}]}"""
    ranges = data.get("ranges") if isinstance(data, dict) else None
    if not isinstance(ranges, list) or len(ranges) > 50:
        raise ApiError(400, "VALIDATION_ERROR", "대관 가능 시간을 확인하세요.")
    clean, errs = [], {}
    for i, r in enumerate(ranges):
        f = Form(r)
        wd = f.integer("weekday", "요일", lo=1, hi=7, required=True)
        st, et = _time(f, "start_time", "시작 시각"), _time(f, "end_time", "종료 시각")
        if st and et and et <= st:
            f.errors["end_time"] = "종료 시각은 시작 시각보다 뒤여야 합니다."
        if f.errors:
            errs[f"ranges.{i}"] = next(iter(f.errors.values()))
            continue
        clean.append((wd, st, et))
    for wd in range(1, 8):
        day = sorted((s, e) for w, s, e in clean if w == wd)
        for (s1, e1), (s2, _e2) in zip(day, day[1:]):
            if s2 < e1:
                errs[f"weekday.{wd}"] = f"{WEEKDAYS[wd - 1]}요일 시간대가 겹칩니다."
    if errs:
        raise ApiError(400, "VALIDATION_ERROR", "대관 가능 시간을 확인하세요.", errs)
    with get_db() as cur:
        cur.execute("DELETE FROM ankle_breaker.rental_available_hours WHERE branch_id = %s", (branch_id,))
        for wd, st, et in clean:
            cur.execute(
                "INSERT INTO ankle_breaker.rental_available_hours (branch_id, weekday, start_time, end_time) VALUES (%s, %s, %s, %s)",
                (branch_id, wd, st, et),
            )
    return list_hours(branch_id)


# ── 코트・가격표 ──────────────────────────────────────────────────────────

def courts(branch_id):
    """대관에 쓰는 코트(활성)와 도면"""
    return {"courts": court_service.list_courts(branch_id, False), "floor_plan": court_service.get_floor_plan(branch_id)}


_PRICE_SELECT = """
    SELECT p.*, c.name AS court_name, c.parent_id, c.is_active AS court_active, (c.map_x IS NOT NULL) AS has_map, s.name AS sport_name, t.name AS court_type_name,
           (SELECT count(*) FROM ankle_breaker.rental_reservations r WHERE r.rental_price_id = p.id) AS reservation_count
      FROM ankle_breaker.rental_prices p
      JOIN ankle_breaker.courts c ON c.id = p.court_id
      JOIN ankle_breaker.court_sports s ON s.id = c.sport_id
      LEFT JOIN ankle_breaker.court_types t ON t.id = c.court_type_id
"""


def _price(r, today=None):
    return {
        "id": r["id"],
        "court_id": r["court_id"],
        "court_name": r["court_name"],
        "court_active": r["court_active"],
        "sport_name": r["sport_name"],
        "court_type_name": r["court_type_name"],
        "has_map": r["has_map"],
        "purpose": r["purpose"],
        "hours": _num(r["hours"]),
        "price": r["price"],
        "unit": r["unit"],
        "note": r["note"],
        "effective_from": _d(r["effective_from"]),
        "is_active": r["is_active"],
        "reservation_count": r["reservation_count"],
    }


def list_prices(branch_id):
    with get_db() as cur:
        cur.execute(_PRICE_SELECT + " WHERE p.branch_id = %s ORDER BY c.name, p.purpose, p.hours, p.effective_from DESC", (branch_id,))
        rows = [_price(r) for r in cur.fetchall()]
    # 같은 코트・용도・시간 중 오늘 적용되는 가격 표시
    today = kst_today().isoformat()
    current = {}
    for r in rows:
        k = (r["court_id"], r["purpose"], r["hours"])
        if r["is_active"] and r["effective_from"] <= today and k not in current:
            current[k] = r["id"]
    for r in rows:
        k = (r["court_id"], r["purpose"], r["hours"])
        r["state"] = "current" if current.get(k) == r["id"] else ("scheduled" if r["effective_from"] > today and r["is_active"] else "past")
    return rows


def _price_values(cur, branch_id, data):
    f = Form(data)
    v = {
        "court_id": f.ref("court_id", "코트", required=True),
        "purpose": f.choice("purpose", "용도", tuple(PURPOSES)),
        "hours": f.decimal("hours", "시간", lo=0.5, hi=24, required=True),
        "price": f.integer("price", "비용", lo=0, hi=100_000_000, required=True),
        "unit": f.choice("unit", "과금 단위", tuple(UNITS)),
        "note": f.text("note", "노트", 255),
        "effective_from": f.day("effective_from", "적용 시작일", required=True),
        "is_active": f.flag("is_active", True),
    }
    if v["hours"] is not None and (v["hours"] * 2) % 1:
        f.errors["hours"] = "30분(0.5시간) 단위로 입력하세요."
    f.check()
    cur.execute("SELECT is_active FROM ankle_breaker.courts WHERE id = %s AND branch_id = %s", (v["court_id"], branch_id))
    c = cur.fetchone()
    if not c:
        raise ApiError(400, "VALIDATION_ERROR", "입력값을 확인하세요.", {"court_id": "이 지점의 코트를 선택하세요."})
    return v, c


def _dup_price():
    return ApiError(409, "CONFLICT", "같은 코트・용도・시간・적용 시작일의 가격이 이미 있습니다.",
                    {"effective_from": "같은 날 시작하는 가격이 이미 있습니다. 적용 시작일을 바꾸세요."})


def create_price(branch_id, data):
    try:
        with get_db() as cur:
            v, court = _price_values(cur, branch_id, data)
            if not court["is_active"]:
                raise ApiError(400, "VALIDATION_ERROR", "입력값을 확인하세요.", {"court_id": "비활성 코트는 선택할 수 없습니다."})
            cur.execute(
                """INSERT INTO ankle_breaker.rental_prices (branch_id, court_id, purpose, hours, price, unit, note, effective_from, is_active)
                   VALUES (%(b)s, %(court_id)s, %(purpose)s, %(hours)s, %(price)s, %(unit)s, %(note)s, %(effective_from)s, %(is_active)s)""",
                {**v, "b": branch_id},
            )
    except errors.UniqueViolation as exc:
        raise _dup_price() from exc
    return list_prices(branch_id)


def update_price(branch_id, pid, data):
    try:
        with get_db() as cur:
            cur.execute(_PRICE_SELECT + " WHERE p.id = %s AND p.branch_id = %s", (pid, branch_id))
            row = cur.fetchone()
            if not row:
                raise _nf("가격")
            v, _court = _price_values(cur, branch_id, data)
            # 예약에 쓴 가격은 금액・조건을 바꾸지 않는다(새 적용 시작일로 새 행을 더한다)
            if row["reservation_count"] and any(
                str(_num(row[k])) != str(_num(v[k])) if k == "hours" else row[k] != v[k]
                for k in ("court_id", "purpose", "hours", "price", "unit", "effective_from")
            ):
                raise ApiError(409, "CONFLICT", "예약에 쓴 가격은 바꿀 수 없습니다. 새 적용 시작일로 가격을 추가하세요.")
            cur.execute(
                """UPDATE ankle_breaker.rental_prices SET court_id = %(court_id)s, purpose = %(purpose)s, hours = %(hours)s, price = %(price)s,
                          unit = %(unit)s, note = %(note)s, effective_from = %(effective_from)s, is_active = %(is_active)s WHERE id = %(id)s""",
                {**v, "id": pid},
            )
    except errors.UniqueViolation as exc:
        raise _dup_price() from exc
    return list_prices(branch_id)


def delete_price(branch_id, pid):
    with get_db() as cur:
        cur.execute(_PRICE_SELECT + " WHERE p.id = %s AND p.branch_id = %s", (pid, branch_id))
        row = cur.fetchone()
        if not row:
            raise _nf("가격")
        if row["reservation_count"]:
            raise ApiError(409, "CONFLICT", "예약에 쓴 가격은 지울 수 없습니다. 비활성화하세요.")
        cur.execute("DELETE FROM ankle_breaker.rental_prices WHERE id = %s", (pid,))
    return list_prices(branch_id)


def price_options(branch_id, court_id, purpose, on_date):
    """예약할 때 고를 수 있는 이용 시간: 그 날 적용되는 가격(시간별 최신 적용 시작일)"""
    with get_db() as cur:
        cur.execute(
            """SELECT DISTINCT ON (p.hours) p.id, p.hours, p.price, p.unit, p.note, p.effective_from
                 FROM ankle_breaker.rental_prices p JOIN ankle_breaker.courts c ON c.id = p.court_id
                WHERE p.branch_id = %s AND p.court_id = %s AND p.purpose = %s AND p.is_active AND c.is_active
                  AND p.effective_from <= %s
                ORDER BY p.hours, p.effective_from DESC""",
            (branch_id, court_id, purpose, on_date),
        )
        return [{"id": r["id"], "hours": _num(r["hours"]), "price": r["price"], "unit": r["unit"], "note": r["note"],
                 "effective_from": _d(r["effective_from"])} for r in cur.fetchall()]


# ── 예약 ─────────────────────────────────────────────────────────────────

_RES_SELECT = """
    SELECT r.*, c.name AS court_name, c.parent_id AS court_parent_id, s.name AS sport_name, t.name AS court_type_name,
           st.name AS created_by_name
      FROM ankle_breaker.rental_reservations r
      JOIN ankle_breaker.courts c ON c.id = r.court_id
      JOIN ankle_breaker.court_sports s ON s.id = c.sport_id
      LEFT JOIN ankle_breaker.court_types t ON t.id = c.court_type_id
      LEFT JOIN ankle_breaker.staff st ON st.id = r.created_by
"""


def _start_dt(r):
    return datetime.combine(r["rental_date"], r["start_time"], KST)


def _end_dt(r):
    return datetime.combine(r["rental_date"], r["end_time"], KST)


def _court_label(r):
    return f"{r['court_name']}({r['court_type_name']})" if r.get("court_type_name") else r["court_name"]


def _when_text(r):
    wd = WEEKDAYS[r["rental_date"].weekday()]
    return f"{r['rental_date'].isoformat()}({wd}) {_hm(r['start_time'])}~{_hm(r['end_time'])}"


def _reservation(r, overdue_hours=24):
    now = datetime.now(KST)
    created = r["created_at"].astimezone(KST) if r["created_at"] else now
    return {
        "id": r["id"],
        "member_id": r["member_id"],
        "reservee_name": r["reservee_name"],
        "reservee_phone": r["reservee_phone"],
        "court_id": r["court_id"],
        "court_name": r["court_name"],
        "court_label": _court_label(r),
        "sport_name": r["sport_name"],
        "court_type_name": r["court_type_name"],
        "purpose": r["purpose"],
        "rental_price_id": r["rental_price_id"],
        "rental_date": _d(r["rental_date"]),
        "start_time": _hm(r["start_time"]),
        "end_time": _hm(r["end_time"]),
        "hours": _num(r["hours"]),
        "headcount": r["headcount"],
        "unit": r["unit"],
        "unit_price": r["unit_price"],
        "base_amount": r["base_amount"],
        "adjust_amount": r["adjust_amount"],
        "adjust_reason": r["adjust_reason"],
        "total_amount": r["total_amount"],
        "deposit_amount": r["deposit_amount"],
        "balance_amount": r["balance_amount"],
        "deposit_method": r["deposit_method"],
        "balance_method": r["balance_method"],
        "deposit_paid_on": _d(r["deposit_paid_on"]),
        "deposit_paid_method": r["deposit_paid_method"],
        "balance_paid_on": _d(r["balance_paid_on"]),
        "balance_paid_method": r["balance_paid_method"],
        "status": r["status"],
        "cancelled_by": r["cancelled_by"],
        "cancelled_reason": r["cancelled_reason"],
        "cancelled_at": iso(r["cancelled_at"]),
        "refund_amount": r["refund_amount"],
        "refunded_on": _d(r["refunded_on"]),
        "refund_method": r["refund_method"],
        "note": r["note"],
        "created_by_name": r["created_by_name"],
        "created_at": iso(r["created_at"]),
        # 강조 표시(10): 예약금 미입금(예약대기로 설정 시간 경과), 잔금 미수(이용 끝났는데 잔금 미확인)
        "deposit_overdue": r["status"] == "pending" and now - created > timedelta(hours=overdue_hours),
        "balance_overdue": r["status"] == "confirmed" and r["balance_amount"] > 0 and not r["balance_paid_on"] and now > _end_dt(r),
    }


def list_reservations(branch_id, start, end, status=None, q=None):
    if start is None or end is None or end < start:
        raise ApiError(400, "VALIDATION_ERROR", "조회 기간을 확인하세요.")
    hours = get_settings(branch_id)["deposit_overdue_hours"]
    where = ["r.branch_id = %(b)s", "r.rental_date BETWEEN %(s)s AND %(e)s"]
    p = {"b": branch_id, "s": start, "e": end}
    if status in STATUSES:
        where.append("r.status = %(st)s")
        p["st"] = status
    if q:
        where.append("(r.reservee_name ILIKE %(q)s OR r.reservee_phone LIKE %(qd)s)")
        p["q"] = f"%{q}%"
        p["qd"] = f"%{re.sub(r'[^0-9]', '', q) or '__none__'}%"
    with get_db() as cur:
        cur.execute(_RES_SELECT + f" WHERE {' AND '.join(where)} ORDER BY r.rental_date, r.start_time, r.id", p)
        return [_reservation(r, hours) for r in cur.fetchall()]


def _get(cur, branch_id, rid, lock=False):
    cur.execute(_RES_SELECT + " WHERE r.id = %s AND r.branch_id = %s" + (" FOR UPDATE OF r" if lock else ""), (rid, branch_id))
    row = cur.fetchone()
    if not row:
        raise _nf("예약")
    return row


def get_reservation(branch_id, rid):
    with get_db() as cur:
        row = _get(cur, branch_id, rid)
    return _reservation(row, get_settings(branch_id)["deposit_overdue_hours"])


def reservee_suggestions(branch_id, q):
    q = (q or "").strip()
    if len(q) < 1:
        return []
    with get_db() as cur:
        cur.execute(
            """SELECT reservee_name AS name, reservee_phone AS phone, max(rental_date) AS last_date, count(*) AS n
                 FROM ankle_breaker.rental_reservations
                WHERE branch_id = %s AND (reservee_name ILIKE %s OR reservee_phone LIKE %s)
                GROUP BY reservee_name, reservee_phone ORDER BY max(rental_date) DESC LIMIT 10""",
            (branch_id, f"%{q}%", f"%{re.sub(r'[^0-9]', '', q) or '__none__'}%"),
        )
        return [{"name": r["name"], "phone": r["phone"], "last_date": _d(r["last_date"]), "count": r["n"]} for r in cur.fetchall()]


def _related_courts(cur, court_id):
    """충돌 규칙(05): 자신, 상위 코트, 하위 코트"""
    cur.execute(
        """SELECT id FROM ankle_breaker.courts
            WHERE id = %(c)s OR id = (SELECT parent_id FROM ankle_breaker.courts WHERE id = %(c)s) OR parent_id = %(c)s""",
        {"c": court_id},
    )
    return [r["id"] for r in cur.fetchall()]


def _check_conflicts(cur, branch_id, v, exclude_id=None):
    # 대관 가능 시간 (지점에 정해 둔 시간대가 있을 때만)
    cur.execute("SELECT weekday, start_time, end_time FROM ankle_breaker.rental_available_hours WHERE branch_id = %s", (branch_id,))
    ranges = cur.fetchall()
    if ranges:
        wd = v["rental_date"].isoweekday()
        if not any(r["weekday"] == wd and r["start_time"] <= v["start_time"] and v["end_time"] <= r["end_time"] for r in ranges):
            day = [f"{_hm(r['start_time'])}~{_hm(r['end_time'])}" for r in ranges if r["weekday"] == wd]
            raise ApiError(409, "CONFLICT", "대관 가능 시간이 아닙니다.",
                           {"start_time": f"{WEEKDAYS[wd - 1]}요일 대관 가능 시간: {', '.join(day) if day else '없음'}"})
    # 다른 예약 + 상위・하위 코트 (취소 제외)
    cur.execute(
        """SELECT r.id, r.reservee_name, r.start_time, r.end_time, c.name AS court_name
             FROM ankle_breaker.rental_reservations r JOIN ankle_breaker.courts c ON c.id = r.court_id
            WHERE r.branch_id = %s AND r.rental_date = %s AND r.status <> 'cancelled' AND r.court_id = ANY(%s)
              AND r.start_time < %s AND r.end_time > %s AND (%s::bigint IS NULL OR r.id <> %s)
            LIMIT 1""",
        (branch_id, v["rental_date"], _related_courts(cur, v["court_id"]), v["end_time"], v["start_time"], exclude_id, exclude_id),
    )
    c = cur.fetchone()
    if c:
        raise ApiError(409, "CONFLICT", "겹치는 예약이 있습니다.",
                       {"start_time": f"{c['court_name']} {_hm(c['start_time'])}~{_hm(c['end_time'])} {c['reservee_name']} 예약과 겹칩니다."})
    # 수업시간표(17)의 날짜별 수업(휴강 제외)
    from services.class_schedule_service import session_conflict

    msg = session_conflict(cur, branch_id, v["rental_date"], v["start_time"], v["end_time"], court_id=v["court_id"])
    if msg:
        raise ApiError(409, "CONFLICT", "그 시간에 수업이 있습니다.", {"start_time": msg})


def _values(cur, branch_id, data, existing=None):
    f = Form(data)
    v = {
        "reservee_name": f.text("reservee_name", "예약자 이름", 50, required=True),
        "reservee_phone": f.phone("reservee_phone"),
        "purpose": f.choice("purpose", "용도", tuple(PURPOSES)),
        "court_id": f.ref("court_id", "코트", required=True),
        "rental_date": f.day("rental_date", "날짜", required=True),
        "start_time": _time(f, "start_time", "시작 시각"),
        "rental_price_id": f.ref("rental_price_id", "이용 시간", required=True),
        "headcount": f.integer("headcount", "인원 수", lo=1, hi=1000),
        "adjust_amount": f.integer("adjust_amount", "조정 금액", lo=-100_000_000, hi=100_000_000) or 0,
        "adjust_reason": f.text("adjust_reason", "조정 사유", 255),
        "note": f.text("note", "노트", 500),
    }
    if not v["reservee_phone"]:
        f.errors["reservee_phone"] = "연락처를 입력하세요."
    else:
        v["reservee_phone"] = v["reservee_phone"].replace("-", "")
    if v["adjust_amount"] and not v["adjust_reason"]:
        f.errors["adjust_reason"] = "조정 사유를 입력하세요."
    if not v["adjust_amount"]:
        v["adjust_reason"] = None
    f.check()
    cur.execute("SELECT is_active FROM ankle_breaker.courts WHERE id = %s AND branch_id = %s", (v["court_id"], branch_id))
    court = cur.fetchone()
    if not court:
        f.errors["court_id"] = "이 지점의 코트를 선택하세요."
    elif not court["is_active"] and not (existing and existing["court_id"] == v["court_id"]):
        f.errors["court_id"] = "비활성 코트는 선택할 수 없습니다."
    f.check()
    keep_price = existing and existing["rental_price_id"] == v["rental_price_id"]
    valid_ids = {p["id"] for p in price_options(branch_id, v["court_id"], v["purpose"], v["rental_date"])}
    cur.execute("SELECT * FROM ankle_breaker.rental_prices WHERE id = %s AND branch_id = %s", (v["rental_price_id"], branch_id))
    price = cur.fetchone()
    if not price or price["court_id"] != v["court_id"] or price["purpose"] != v["purpose"] or (v["rental_price_id"] not in valid_ids and not keep_price):
        f.errors["rental_price_id"] = "가격표에 있는 이용 시간을 고르세요."
        f.check()
    start = datetime.combine(v["rental_date"], v["start_time"])
    end = start + timedelta(hours=float(price["hours"]))
    if end.date() != start.date():
        f.errors["start_time"] = "자정을 넘는 예약은 나눠서 등록하세요."
    if price["unit"] == "person" and not v["headcount"]:
        f.errors["headcount"] = "1인 단위 가격은 인원 수가 필요합니다."
    f.check()
    v["end_time"] = end.time()
    v["hours"] = price["hours"]
    v["unit"] = price["unit"]
    v["unit_price"] = price["price"]
    v["base_amount"] = price["price"] * (v["headcount"] if price["unit"] == "person" else 1)
    v["total_amount"] = v["base_amount"] + v["adjust_amount"]
    if v["total_amount"] < 0:
        raise ApiError(400, "VALIDATION_ERROR", "입력값을 확인하세요.", {"adjust_amount": "총 가격이 0원보다 작아집니다."})
    if existing and existing["deposit_paid_on"]:
        v["deposit_amount"] = existing["deposit_amount"]  # 받은 예약금은 그대로
        if v["total_amount"] < v["deposit_amount"]:
            raise ApiError(400, "VALIDATION_ERROR", "입력값을 확인하세요.", {"adjust_amount": "총 가격이 이미 받은 예약금보다 작아집니다."})
    else:
        rate = Decimal(str(get_settings(branch_id)["deposit_rate"]))
        v["deposit_amount"] = int(math.floor(Decimal(v["total_amount"]) * rate / 100))
    v["balance_amount"] = v["total_amount"] - v["deposit_amount"]
    v["deposit_method"] = v["balance_method"] = "offline"
    return v


_COLS = ("reservee_name", "reservee_phone", "court_id", "purpose", "rental_price_id", "rental_date", "start_time", "end_time",
         "hours", "headcount", "unit", "unit_price", "base_amount", "adjust_amount", "adjust_reason", "total_amount",
         "deposit_amount", "balance_amount", "deposit_method", "balance_method", "note")


def _money(n):
    return f"{n:,}원"


def _message_vars(branch_id, r):
    s = get_settings(branch_id)
    return {
        "예약자": r["reservee_name"],
        "일시": _when_text(r),
        "코트": _court_label(r),
        "총액": _money(r["total_amount"]),
        "예약금": _money(r["deposit_amount"]),
        "잔금": _money(r["balance_amount"]),
        "금액": _money(r["balance_amount"]),
        "입금계좌": s["bank_account"] or "",
        "이용규칙": _notice_text(branch_id, "rule"),
        "대관절차": _notice_text(branch_id, "procedure"),
        "환불금액": _money(r["refund_amount"]),
        "사유": r["cancelled_reason"] or "",
    }


def _notify(branch_id, rid, trigger, scheduled_at=None, automatic=True):
    """메시지 발송(실패해도 예약 처리는 그대로)"""
    with get_db() as cur:
        r = _get(cur, branch_id, rid)
    try:
        return message_service.send(
            trigger, branch_id, [{"name": r["reservee_name"], "phone": r["reservee_phone"], "member_id": r["member_id"],
                                  "variables": _message_vars(branch_id, r)}],
            source_type=SOURCE, source_id=rid, automatic=automatic, scheduled_at=scheduled_at,
        )
    except ApiError as e:
        if not automatic:
            raise
        return e


def _schedule_balance_guide(branch_id, rid):
    """잔금 안내를 이용 1시간 전으로 예약(오프라인 잔금, 예약완료, 잔금 남음)"""
    message_service.cancel_scheduled(SOURCE, rid, ["RENTAL_BALANCE_GUIDE"])
    with get_db() as cur:
        r = _get(cur, branch_id, rid)
    if r["status"] != "confirmed" or r["balance_amount"] <= 0 or r["balance_paid_on"]:
        return
    at = _start_dt(r) - BALANCE_GUIDE_BEFORE
    if at > datetime.now(KST):
        _notify(branch_id, rid, "RENTAL_BALANCE_GUIDE", scheduled_at=at)


def _out(branch_id, rid):
    return get_reservation(branch_id, rid)


def create_reservation(branch_id, data):
    with get_db() as cur:
        v = _values(cur, branch_id, data)
        _check_conflicts(cur, branch_id, v)
        cols = (*_COLS, "branch_id", "created_by")
        cur.execute(
            f"INSERT INTO ankle_breaker.rental_reservations ({', '.join(cols)}) VALUES ({', '.join(['%s'] * len(cols))}) RETURNING id",
            [v[c] for c in _COLS] + [branch_id, g.current_user["id"]],
        )
        rid = cur.fetchone()["id"]
    _notify(branch_id, rid, "RENTAL_DEPOSIT_GUIDE")
    return _out(branch_id, rid)


def update_reservation(branch_id, rid, data):
    with get_db() as cur:
        row = _get(cur, branch_id, rid, lock=True)
        if row["status"] not in ("pending", "confirmed"):
            raise ApiError(409, "CONFLICT", "이용완료・취소한 예약은 고칠 수 없습니다.")
        v = _values(cur, branch_id, data, existing=row)
        _check_conflicts(cur, branch_id, v, exclude_id=rid)
        cur.execute(
            f"UPDATE ankle_breaker.rental_reservations SET {', '.join(f'{c} = %s' for c in _COLS)} WHERE id = %s",
            [v[c] for c in _COLS] + [rid],
        )
        finance_service.sync_source(cur, "rental_deposit", rid)
    _schedule_balance_guide(branch_id, rid)
    return _out(branch_id, rid)


def _pay_values(data):
    f = Form(data)
    paid_on = f.day("paid_on", "입금일", required=True)
    method = f.choice("method", "입금 수단", PAY_METHODS)
    f.check()
    if paid_on > kst_today():
        raise ApiError(400, "VALIDATION_ERROR", "입력값을 확인하세요.", {"paid_on": "오늘 이후 날짜는 입력할 수 없습니다."})
    return paid_on, method


def confirm_deposit(branch_id, rid, data):
    paid_on, method = _pay_values(data)
    with get_db() as cur:
        row = _get(cur, branch_id, rid, lock=True)
        if row["status"] != "pending":
            raise ApiError(409, "CONFLICT", "예약대기 상태에서만 예약금 입금을 확인할 수 있습니다.")
        cur.execute(
            "UPDATE ankle_breaker.rental_reservations SET status = 'confirmed', deposit_paid_on = %s, deposit_paid_method = %s WHERE id = %s",
            (paid_on, method, rid),
        )
        finance_service.sync_source(cur, "rental_deposit", rid)
    _notify(branch_id, rid, "RENTAL_DEPOSIT_PAID")
    _schedule_balance_guide(branch_id, rid)
    return _out(branch_id, rid)


def undo_deposit(branch_id, rid):
    with get_db() as cur:
        row = _get(cur, branch_id, rid, lock=True)
        if row["status"] != "confirmed":
            raise ApiError(409, "CONFLICT", "예약완료 상태에서만 예약금 확인을 되돌릴 수 있습니다.")
        cur.execute(
            "UPDATE ankle_breaker.rental_reservations SET status = 'pending', deposit_paid_on = NULL, deposit_paid_method = NULL WHERE id = %s",
            (rid,),
        )
        finance_service.sync_source(cur, "rental_deposit", rid)
    message_service.cancel_scheduled(SOURCE, rid, ["RENTAL_BALANCE_GUIDE"])
    return _out(branch_id, rid)


def confirm_balance(branch_id, rid, data):
    paid_on, method = _pay_values(data)
    with get_db() as cur:
        row = _get(cur, branch_id, rid, lock=True)
        if row["status"] != "confirmed":
            raise ApiError(409, "CONFLICT", "예약완료 상태에서만 잔금 입금을 확인할 수 있습니다.")
        cur.execute(
            """UPDATE ankle_breaker.rental_reservations SET status = 'completed', balance_paid_on = %s, balance_paid_method = %s
                WHERE id = %s""",
            (paid_on if row["balance_amount"] else None, method if row["balance_amount"] else None, rid),
        )
        finance_service.sync_source(cur, "rental_balance", rid)
    message_service.cancel_scheduled(SOURCE, rid, ["RENTAL_BALANCE_GUIDE"])
    if row["balance_amount"]:
        _notify(branch_id, rid, "RENTAL_BALANCE_PAID")
    return _out(branch_id, rid)


def undo_balance(branch_id, rid):
    with get_db() as cur:
        row = _get(cur, branch_id, rid, lock=True)
        if row["status"] != "completed":
            raise ApiError(409, "CONFLICT", "이용완료 상태에서만 잔금 확인을 되돌릴 수 있습니다.")
        cur.execute(
            "UPDATE ankle_breaker.rental_reservations SET status = 'confirmed', balance_paid_on = NULL, balance_paid_method = NULL WHERE id = %s",
            (rid,),
        )
        finance_service.sync_source(cur, "rental_balance", rid)
    _schedule_balance_guide(branch_id, rid)
    return _out(branch_id, rid)


def refund_preview(row, by):
    """취소할 때 돌려줄 금액(10): 예약자 사정 = 낸 잔금만, 학원 사정 = 낸 금액 전부"""
    paid_deposit = row["deposit_amount"] if row["deposit_paid_on"] else 0
    paid_balance = row["balance_amount"] if row["balance_paid_on"] else 0
    return paid_balance if by == "customer" else paid_deposit + paid_balance


def cancel_reservation(branch_id, rid, data):
    f = Form(data)
    by = f.choice("cancelled_by", "취소 주체", ("customer", "academy"))
    reason = f.text("cancelled_reason", "취소 사유", 255, required=True)
    f.check()
    with get_db() as cur:
        row = _get(cur, branch_id, rid, lock=True)
        if row["status"] == "cancelled":
            raise ApiError(409, "CONFLICT", "이미 취소한 예약입니다.")
        refund = refund_preview(row, by)
        refunded_on = method = None
        if refund:
            refunded_on = f.day("refunded_on", "환불일", required=True)
            method = f.choice("refund_method", "환불 수단", PAY_METHODS)
            f.check()
        cur.execute(
            """UPDATE ankle_breaker.rental_reservations
                  SET status = 'cancelled', cancelled_by = %s, cancelled_reason = %s, cancelled_at = now(),
                      refund_amount = %s, refunded_on = %s, refund_method = %s WHERE id = %s""",
            (by, reason, refund, refunded_on, method, rid),
        )
        finance_service.sync_source(cur, "rental_refund", rid)
    message_service.cancel_scheduled(SOURCE, rid)
    if by == "academy":
        _notify(branch_id, rid, "RENTAL_CANCELLED_BY_ACADEMY")
    return _out(branch_id, rid)


MANUAL_MESSAGES = {
    "deposit_guide": "RENTAL_DEPOSIT_GUIDE",
    "balance_guide": "RENTAL_BALANCE_GUIDE",
    "deposit_paid": "RENTAL_DEPOSIT_PAID",
    "balance_paid": "RENTAL_BALANCE_PAID",
}


def send_message(branch_id, rid, kind):
    """예약 화면의 "메시지 보내기"(자동 발송 설정과 관계없이 보냄)"""
    trigger = MANUAL_MESSAGES.get(kind)
    if not trigger:
        raise ApiError(400, "VALIDATION_ERROR", "메시지 종류를 확인하세요.")
    ids = _notify(branch_id, rid, trigger, automatic=False)
    return message_service.get_log(branch_id, ids[0])


def messages_for(branch_id, rid):
    with get_db() as cur:
        cur.execute(
            """SELECT id, trigger_code, template_title, channel, status, fail_reason, scheduled_at, sent_at, created_at
                 FROM ankle_breaker.message_logs WHERE branch_id = %s AND source_type = %s AND source_id = %s ORDER BY id DESC""",
            (branch_id, SOURCE, rid),
        )
        return [{**r, "scheduled_at": iso(r["scheduled_at"]), "sent_at": iso(r["sent_at"]), "created_at": iso(r["created_at"])}
                for r in cur.fetchall()]


def reservation_options(branch_id):
    ensure_defaults(branch_id)
    return {
        **courts(branch_id),
        "settings": get_settings(branch_id),
        "hours": list_hours(branch_id),
        "purposes": [{"value": k, "label": v} for k, v in PURPOSES.items()],
    }


# ── 수입・지출(28) 원천 ──────────────────────────────────────────────────

_FIN_SQL = """SELECT r.*, c.name AS court_name, t.name AS court_type_name FROM ankle_breaker.rental_reservations r
                JOIN ankle_breaker.courts c ON c.id = r.court_id LEFT JOIN ankle_breaker.court_types t ON t.id = c.court_type_id
               WHERE r.id = %s"""


def _fin_loader(amount_key, date_key, method_key, category, label):
    def load(cur, sid):
        cur.execute(_FIN_SQL, (sid,))
        r = cur.fetchone()
        if not r:
            return None
        if not r[amount_key] or not r[date_key]:
            return r["branch_id"], None
        return r["branch_id"], {
            "category_code": category,
            "tx_date": r[date_key],
            "amount": r[amount_key],
            "method": r[method_key],
            "description": f"대관 {label} · {r['reservee_name']} ({r['rental_date'].isoformat()} {_court_label(r)})"[:200],
            "counterparty": r["reservee_name"],
            "created_by": r["created_by"],
        }

    return load


_IDS = "SELECT id FROM ankle_breaker.rental_reservations"
finance_service.register_source("rental_deposit", "대관 예약", "/rental/reservations",
                                _fin_loader("deposit_amount", "deposit_paid_on", "deposit_paid_method", "rental", "예약금"), _IDS)
finance_service.register_source("rental_balance", "대관 예약", "/rental/reservations",
                                _fin_loader("balance_amount", "balance_paid_on", "balance_paid_method", "rental", "잔금"), _IDS)
finance_service.register_source("rental_refund", "대관 예약", "/rental/reservations",
                                _fin_loader("refund_amount", "refunded_on", "refund_method", "rental_refund", "환불"), _IDS)



def _receivables(branches):
    """미수금(28・30): 이용이 끝났는데 잔금을 받지 않은 확정 예약"""
    from utils.clock import today as kst_today
    with get_db() as cur:
        cur.execute(
            """SELECT r.id, r.reservee_name, r.rental_date, r.balance_amount, r.court_id
                 FROM ankle_breaker.rental_reservations r
                WHERE r.branch_id = ANY(%s) AND r.status IN ('confirmed', 'completed') AND r.balance_amount > 0
                  AND r.balance_paid_on IS NULL AND r.rental_date < %s
                ORDER BY r.rental_date""",
            (list(branches), kst_today()),
        )
        return [{"key": f"rental:{r['id']}", "source": "대관 잔금", "target": r["reservee_name"], "description": "대관 잔금",
                 "amount": r["balance_amount"], "base_date": r["rental_date"].isoformat(), "base_label": "이용일",
                 "link": "/rental/reservations"} for r in cur.fetchall()]


finance_service.RECEIVABLES = finance_service.RECEIVABLES + (_receivables,)

# ── 학원일정(29) 원천 ────────────────────────────────────────────────────

def _schedule_items(branch_id, start, end, _kinds):
    with get_db() as cur:
        cur.execute(
            _RES_SELECT + " WHERE r.branch_id = %s AND r.rental_date BETWEEN %s AND %s AND r.status <> 'cancelled'",
            (branch_id, start, end),
        )
        rows = cur.fetchall()
    out = []
    for r in rows:
        details = [
            {"label": "예약자", "value": f"{r['reservee_name']} · {r['reservee_phone']}"},
            {"label": "코트", "value": _court_label(r)},
            {"label": "용도", "value": PURPOSES[r["purpose"]]},
            {"label": "상태", "value": STATUSES[r["status"]]},
            {"label": "총 가격", "value": _money(r["total_amount"])},
        ]
        if r["headcount"]:
            details.insert(3, {"label": "인원", "value": f"{r['headcount']}명"})
        out.append({
            "key": f"rental:{r['id']}",
            "kind": "rental",
            "title": f"{r['reservee_name']} · {r['court_name']}",
            "sub": f"{STATUSES[r['status']]} · {PURPOSES[r['purpose']]}",
            "start_date": r["rental_date"].isoformat(),
            "end_date": r["rental_date"].isoformat(),
            "start_time": _hm(r["start_time"]),
            "end_time": _hm(r["end_time"]),
            "all_day": False,
            "source_type": SOURCE,
            "source_id": r["id"],
            "occurrence_date": r["rental_date"].isoformat(),
            "link": "/rental/reservations",
            "editable": False,
            "tentative": r["status"] == "pending",
            "details": details,
        })
    return out


schedule_service.register_kind(30, "rental", "대관 예약", True, _schedule_items)
