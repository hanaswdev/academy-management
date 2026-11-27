"""시설관리 (06_FACILITY_CHECKLIST.md). 모두 지점별.

- 장소: 지점마다 직접 추가・수정. 처음 열 때 기본 장소 7개와 점검 항목 28개를 한 번 채운다(branch_seeds).
- 점검 항목: 장소별로 묶고, sort_order는 같은 장소 안의 순서.
- 쓰레기 배출 일정: 요일・품목별.
- 체크(22)와 "주문" 지출 등록(28)은 그 화면을 만들 때 잇는다.
"""
from psycopg2 import errors

from handler.db_handler import get_db
from handler.response_handler import ApiError
from utils.forms import Form

ITEM_TYPES = ("cleaning", "tidying", "inspection", "order")
FREQUENCIES = ("daily", "weekly", "monthly", "as_needed")
DUE_TIMINGS = ("before_open", "after_close", "none")
WASTE_TYPES = ("general", "recycle", "food", "bulky", "vinyl", "nonflammable")

DEFAULT_LOCATIONS = ("출입구", "코트", "화장실", "라운지", "코치 라운지", "사무실", "공통")
# (장소, 유형, 제목, 빈도) — 명세의 실제 데이터, 장소 안 순서대로
DEFAULT_ITEMS = (
    ("출입구", "cleaning", "실외 신발장 닦기", "weekly"),
    ("출입구", "tidying", "철제 신발 매트 정리", "weekly"),
    ("출입구", "cleaning", "재떨이 비우기", "weekly"),
    ("출입구", "inspection", "전면 슬라이딩 도어 닫기", "daily"),
    ("코트", "cleaning", "바닥 마른걸레질", "daily"),
    ("코트", "tidying", "농구공 랙에 정리", "daily"),
    ("화장실", "inspection", "화장지 채우기", "daily"),
    ("화장실", "inspection", "세면대 상태 확인", "daily"),
    ("화장실", "inspection", "변기 점검", "daily"),
    ("화장실", "inspection", "바닥 점검", "daily"),
    ("화장실", "tidying", "슬리퍼 정돈", "daily"),
    ("라운지", "cleaning", "쓰레기통 반 채워지면 비우기", "daily"),
    ("라운지", "inspection", "종이컵 채우기", "daily"),
    ("라운지", "tidying", "종이컵 수거함 비우기", "daily"),
    ("라운지", "tidying", "정수기 퇴수통 비우기", "daily"),
    ("라운지", "cleaning", "테이블 닦기", "daily"),
    ("라운지", "tidying", "의자 정돈", "daily"),
    ("코치 라운지", "cleaning", "전자레인지 청소", "weekly"),
    ("코치 라운지", "cleaning", "라면조리기 청소", "weekly"),
    ("코치 라운지", "cleaning", "냉장고 닦기", "monthly"),
    ("코치 라운지", "cleaning", "유통기한 경과 식품 폐기", "monthly"),
    ("사무실", "tidying", "책상 정돈", "daily"),
    ("공통", "cleaning", "쓰레기 배출", "daily"),
    ("공통", "inspection", "냉난방기 전원 off", "daily"),
    ("공통", "inspection", "창문 닫기 및 잠금 확인", "daily"),
    ("공통", "order", "종이컵 주문하기", "monthly"),
    ("공통", "order", "화장지 주문하기", "monthly"),
    ("공통", "order", "청소용품 주문하기", "monthly"),
)


def _not_found(what):
    return ApiError(404, "NOT_FOUND", f"{what}을(를) 찾을 수 없습니다.")


def ensure_defaults(branch_id):
    """지점의 기본 장소・항목을 한 번만 채운다."""
    with get_db() as cur:
        cur.execute(
            "INSERT INTO ankle_breaker.branch_seeds (branch_id, feature) VALUES (%s, 'facility') ON CONFLICT DO NOTHING RETURNING branch_id",
            (branch_id,),
        )
        if not cur.fetchone():
            return
        ids = {}
        for order, name in enumerate(DEFAULT_LOCATIONS, start=1):
            cur.execute(
                """
                INSERT INTO ankle_breaker.facility_locations (branch_id, name, sort_order) VALUES (%s, %s, %s)
                ON CONFLICT (branch_id, name) DO UPDATE SET name = EXCLUDED.name RETURNING id
                """,
                (branch_id, name, order),
            )
            ids[name] = cur.fetchone()["id"]
        counters = {}
        for loc, item_type, title, freq in DEFAULT_ITEMS:
            counters[loc] = counters.get(loc, 0) + 1
            cur.execute(
                """
                INSERT INTO ankle_breaker.facility_check_items
                       (branch_id, location_id, item_type, title, frequency, due_timing, sort_order)
                VALUES (%s, %s, %s, %s, %s, %s, %s)
                """,
                (branch_id, ids[loc], item_type, title, freq,
                 "after_close" if title == "냉난방기 전원 off" else "none", counters[loc]),
            )


# ── 장소 ───────────────────────────────────────────────────────────────────

def list_locations(branch_id):
    ensure_defaults(branch_id)
    with get_db() as cur:
        cur.execute(
            """
            SELECT l.id, l.name, l.sort_order, l.is_active,
                   count(i.id) FILTER (WHERE i.is_active) AS active_count, count(i.id) AS item_count
              FROM ankle_breaker.facility_locations l
              LEFT JOIN ankle_breaker.facility_check_items i ON i.location_id = l.id
             WHERE l.branch_id = %s
             GROUP BY l.id
             ORDER BY l.sort_order, l.id
            """,
            (branch_id,),
        )
        return cur.fetchall()


def _location_values(data):
    f = Form(data)
    v = {"name": f.text("name", "장소", 30, required=True), "is_active": f.flag("is_active", True)}
    f.check()
    return v


def _location_dup():
    return ApiError(409, "CONFLICT", "이미 있는 장소입니다.", {"name": "이미 있는 장소입니다."})


def create_location(branch_id, data):
    v = _location_values(data)
    try:
        with get_db() as cur:
            cur.execute(
                """
                INSERT INTO ankle_breaker.facility_locations (branch_id, name, is_active, sort_order)
                VALUES (%(branch_id)s, %(name)s, %(is_active)s,
                        (SELECT COALESCE(max(sort_order), 0) + 1 FROM ankle_breaker.facility_locations WHERE branch_id = %(branch_id)s))
                RETURNING id, name, sort_order, is_active
                """,
                {**v, "branch_id": branch_id},
            )
            return cur.fetchone()
    except errors.UniqueViolation:
        raise _location_dup() from None


def update_location(branch_id, location_id, data):
    v = _location_values(data)
    try:
        with get_db() as cur:
            cur.execute(
                """
                UPDATE ankle_breaker.facility_locations SET name = %(name)s, is_active = %(is_active)s
                 WHERE id = %(id)s AND branch_id = %(branch_id)s RETURNING id, name, sort_order, is_active
                """,
                {**v, "id": location_id, "branch_id": branch_id},
            )
            row = cur.fetchone()
    except errors.UniqueViolation:
        raise _location_dup() from None
    if not row:
        raise _not_found("장소")
    return row


def delete_location(branch_id, location_id):
    """항목이 없는 장소만 지운다."""
    with get_db() as cur:
        cur.execute("SELECT 1 FROM ankle_breaker.facility_check_items WHERE location_id = %s LIMIT 1", (location_id,))
        if cur.fetchone():
            raise ApiError(409, "IN_USE", "점검 항목이 있는 장소는 지울 수 없습니다. 항목을 옮기거나 장소를 비활성화하세요.")
        cur.execute("DELETE FROM ankle_breaker.facility_locations WHERE id = %s AND branch_id = %s", (location_id, branch_id))
        if cur.rowcount == 0:
            raise _not_found("장소")


def _check_ids(cur, table, ids, where, params):
    if not isinstance(ids, list) or not all(isinstance(i, int) and not isinstance(i, bool) for i in ids):
        raise ApiError(400, "VALIDATION_ERROR", "순서가 올바르지 않습니다.")
    cur.execute(f"SELECT id FROM ankle_breaker.{table} WHERE {where}", params)
    existing = {r["id"] for r in cur.fetchall()}
    if set(ids) != existing or len(ids) != len(existing):
        raise ApiError(400, "VALIDATION_ERROR", "목록이 바뀌었습니다. 새로고침한 뒤 다시 시도하세요.")
    for order, i in enumerate(ids, start=1):
        cur.execute(f"UPDATE ankle_breaker.{table} SET sort_order = %s WHERE id = %s AND sort_order <> %s", (order, i, order))


def reorder_locations(branch_id, ids):
    with get_db() as cur:
        _check_ids(cur, "facility_locations", ids, "branch_id = %s", (branch_id,))
    return list_locations(branch_id)


# ── 점검 항목 ──────────────────────────────────────────────────────────────

_ITEM_KEYS = ("id", "location_id", "item_type", "title", "frequency", "base_weekday", "base_day", "due_timing",
              "photo_required", "note", "sort_order", "is_active")


def list_items(branch_id):
    ensure_defaults(branch_id)
    with get_db() as cur:
        cur.execute(
            f"""
            SELECT {", ".join("i." + k for k in _ITEM_KEYS)}
              FROM ankle_breaker.facility_check_items i
              JOIN ankle_breaker.facility_locations l ON l.id = i.location_id
             WHERE i.branch_id = %s
             ORDER BY l.sort_order, i.sort_order, i.id
            """,
            (branch_id,),
        )
        return cur.fetchall()


def _item_values(cur, branch_id, data):
    f = Form(data)
    v = {
        "location_id": f.ref("location_id", "장소", required=True),
        "item_type": f.choice("item_type", "항목", ITEM_TYPES),
        "title": f.text("title", "제목", 100, required=True),
        "frequency": f.choice("frequency", "빈도", FREQUENCIES),
        "base_weekday": f.integer("base_weekday", "기준 요일", lo=1, hi=7),
        "base_day": f.integer("base_day", "기준 일", lo=1, hi=31),
        "due_timing": f.choice("due_timing", "마감 시점", DUE_TIMINGS, "none"),
        "photo_required": f.flag("photo_required", False),
        "note": f.text("note", "메모", 500),
        "is_active": f.flag("is_active", True),
    }
    f.check()
    # 빈도에 맞지 않는 기준값은 버린다
    if v["frequency"] != "weekly":
        v["base_weekday"] = None
    if v["frequency"] != "monthly":
        v["base_day"] = None
    cur.execute("SELECT 1 FROM ankle_breaker.facility_locations WHERE id = %s AND branch_id = %s", (v["location_id"], branch_id))
    if not cur.fetchone():
        raise ApiError(400, "VALIDATION_ERROR", "장소를 확인하세요.", {"location_id": "이 지점의 장소를 고르세요."})
    return v


def _item_row(cur, item_id):
    cur.execute(f"SELECT {', '.join(_ITEM_KEYS)} FROM ankle_breaker.facility_check_items WHERE id = %s", (item_id,))
    return cur.fetchone()


def create_item(branch_id, data):
    with get_db() as cur:
        v = _item_values(cur, branch_id, data)
        cur.execute(
            """
            INSERT INTO ankle_breaker.facility_check_items
                   (branch_id, location_id, item_type, title, frequency, base_weekday, base_day, due_timing,
                    photo_required, note, is_active, sort_order)
            VALUES (%(branch_id)s, %(location_id)s, %(item_type)s, %(title)s, %(frequency)s, %(base_weekday)s, %(base_day)s,
                    %(due_timing)s, %(photo_required)s, %(note)s, %(is_active)s,
                    (SELECT COALESCE(max(sort_order), 0) + 1 FROM ankle_breaker.facility_check_items WHERE location_id = %(location_id)s))
            RETURNING id
            """,
            {**v, "branch_id": branch_id},
        )
        return _item_row(cur, cur.fetchone()["id"])


def update_item(branch_id, item_id, data):
    with get_db() as cur:
        cur.execute("SELECT location_id FROM ankle_breaker.facility_check_items WHERE id = %s AND branch_id = %s", (item_id, branch_id))
        old = cur.fetchone()
        if not old:
            raise _not_found("점검 항목")
        v = _item_values(cur, branch_id, data)
        moved = v["location_id"] != old["location_id"]
        cur.execute(
            """
            UPDATE ankle_breaker.facility_check_items
               SET location_id = %(location_id)s, item_type = %(item_type)s, title = %(title)s, frequency = %(frequency)s,
                   base_weekday = %(base_weekday)s, base_day = %(base_day)s, due_timing = %(due_timing)s,
                   photo_required = %(photo_required)s, note = %(note)s, is_active = %(is_active)s,
                   sort_order = CASE WHEN %(moved)s
                       THEN (SELECT COALESCE(max(sort_order), 0) + 1 FROM ankle_breaker.facility_check_items
                              WHERE location_id = %(location_id)s)
                       ELSE sort_order END
             WHERE id = %(id)s
            """,
            {**v, "id": item_id, "moved": moved},
        )
        return _item_row(cur, item_id)


def reorder_items(branch_id, location_id, ids):
    with get_db() as cur:
        _check_ids(cur, "facility_check_items", ids, "branch_id = %s AND location_id = %s", (branch_id, location_id))
    return list_items(branch_id)


# ── 쓰레기 배출 일정 ───────────────────────────────────────────────────────

_WASTE_KEYS = ("id", "weekday", "waste_type", "vendor_name", "vendor_phone", "note", "is_active")


def list_waste(branch_id):
    with get_db() as cur:
        cur.execute(
            f"SELECT {', '.join(_WASTE_KEYS)} FROM ankle_breaker.waste_schedules WHERE branch_id = %s ORDER BY weekday, waste_type, id",
            (branch_id,),
        )
        return cur.fetchall()


def _waste_values(data):
    f = Form(data)
    v = {
        "weekday": f.integer("weekday", "요일", lo=1, hi=7, required=True),
        "waste_type": f.choice("waste_type", "배출 품목", WASTE_TYPES),
        "vendor_name": f.text("vendor_name", "수거 업체", 100),
        "vendor_phone": f.phone("vendor_phone"),
        "note": f.text("note", "메모", 255),
        "is_active": f.flag("is_active", True),
    }
    f.check()
    if v["vendor_phone"]:
        v["vendor_phone"] = v["vendor_phone"].replace("-", "")
    return v


def create_waste(branch_id, data):
    v = _waste_values(data)
    with get_db() as cur:
        cur.execute(
            f"""
            INSERT INTO ankle_breaker.waste_schedules (branch_id, weekday, waste_type, vendor_name, vendor_phone, note, is_active)
            VALUES (%(branch_id)s, %(weekday)s, %(waste_type)s, %(vendor_name)s, %(vendor_phone)s, %(note)s, %(is_active)s)
            RETURNING {', '.join(_WASTE_KEYS)}
            """,
            {**v, "branch_id": branch_id},
        )
        return cur.fetchone()


def update_waste(branch_id, waste_id, data):
    v = _waste_values(data)
    with get_db() as cur:
        cur.execute(
            f"""
            UPDATE ankle_breaker.waste_schedules
               SET weekday = %(weekday)s, waste_type = %(waste_type)s, vendor_name = %(vendor_name)s,
                   vendor_phone = %(vendor_phone)s, note = %(note)s, is_active = %(is_active)s
             WHERE id = %(id)s AND branch_id = %(branch_id)s
            RETURNING {', '.join(_WASTE_KEYS)}
            """,
            {**v, "id": waste_id, "branch_id": branch_id},
        )
        row = cur.fetchone()
    if not row:
        raise _not_found("배출 일정")
    return row


def delete_waste(branch_id, waste_id):
    with get_db() as cur:
        cur.execute("DELETE FROM ankle_breaker.waste_schedules WHERE id = %s AND branch_id = %s", (waste_id, branch_id))
        if cur.rowcount == 0:
            raise _not_found("배출 일정")
