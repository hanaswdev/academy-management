"""차량 관리 (04_VEHICLE.md).

- 안전수칙・정비 항목: 학원 공통
- 차량・정비업체: 지점별(현재 지점). 보험・정비 이력은 차량을 따라간다.
- 보험료 납부・정비 비용의 지출 등록(28_FINANCE)은 재무 화면을 만들 때 잇는다. 지금은 값만 저장한다.
"""
import re

from psycopg2 import errors

from handler.db_handler import get_db
from handler.response_handler import ApiError, iso
from services import file_service, finance_service
from utils.forms import Form as _Form
from utils.clock import today as kst_today

FREQUENCIES = ("daily", "weekly", "monthly", "yearly", "2y", "3y", "5y", "as_needed")
USAGES = ("shuttle", "business", "other")
_VIN = re.compile(r"^[A-Z0-9]{11,17}$")
_URL = re.compile(r"^https?://\S+$", re.I)
EXPIRING_DAYS = 30


# ── 입력 검증 ──────────────────────────────────────────────────────────────

def _not_found(what="대상"):
    return ApiError(404, "NOT_FOUND", f"{what}을(를) 찾을 수 없습니다.")


def _reorder(table, ids):
    if not isinstance(ids, list) or not all(isinstance(i, int) for i in ids):
        raise ApiError(400, "VALIDATION_ERROR", "순서가 올바르지 않습니다.")
    with get_db() as cur:
        cur.execute(f"SELECT id FROM ankle_breaker.{table}")
        existing = {r["id"] for r in cur.fetchall()}
        if set(ids) != existing or len(ids) != len(existing):
            raise ApiError(400, "VALIDATION_ERROR", "목록이 바뀌었습니다. 새로고침한 뒤 다시 시도하세요.")
        for order, i in enumerate(ids, start=1):
            cur.execute(f"UPDATE ankle_breaker.{table} SET sort_order = %s WHERE id = %s AND sort_order <> %s",
                        (order, i, order))


# ── 안전수칙 (공통) ────────────────────────────────────────────────────────

def _rule(row):
    return {**{k: row[k] for k in ("id", "category", "title", "content", "sort_order", "is_active")},
            "created_at": iso(row["created_at"])}


def list_rules(include_inactive):
    with get_db() as cur:
        cur.execute(
            "SELECT * FROM ankle_breaker.vehicle_safety_rules WHERE %s OR is_active ORDER BY sort_order, id",
            (include_inactive,),
        )
        return [_rule(r) for r in cur.fetchall()]


def _rule_values(data):
    f = _Form(data)
    values = {
        "category": f.text("category", "카테고리", 50, required=True),
        "title": f.text("title", "항목", 100, required=True),
        "content": f.text("content", "내용", 1000, required=True),
        "is_active": f.flag("is_active", True),
    }
    f.check()
    return values


def create_rule(data):
    v = _rule_values(data)
    with get_db() as cur:
        cur.execute(
            """
            INSERT INTO ankle_breaker.vehicle_safety_rules (category, title, content, is_active, sort_order)
            VALUES (%(category)s, %(title)s, %(content)s, %(is_active)s,
                    (SELECT COALESCE(max(sort_order), 0) + 1 FROM ankle_breaker.vehicle_safety_rules))
            RETURNING *
            """,
            v,
        )
        return _rule(cur.fetchone())


def update_rule(rule_id, data):
    v = _rule_values(data)
    with get_db() as cur:
        cur.execute(
            """
            UPDATE ankle_breaker.vehicle_safety_rules
               SET category = %(category)s, title = %(title)s, content = %(content)s, is_active = %(is_active)s
             WHERE id = %(id)s RETURNING *
            """,
            {**v, "id": rule_id},
        )
        row = cur.fetchone()
    if not row:
        raise _not_found("안전수칙")
    return _rule(row)


def reorder_rules(ids):
    _reorder("vehicle_safety_rules", ids)
    return list_rules(True)


# ── 정비 항목 (공통) ───────────────────────────────────────────────────────

def _item(row):
    return {**{k: row[k] for k in ("id", "name", "frequency", "interval_km", "note", "sort_order", "is_active")}}


def list_items(include_inactive):
    with get_db() as cur:
        cur.execute(
            "SELECT * FROM ankle_breaker.vehicle_maintenance_items WHERE %s OR is_active ORDER BY sort_order, id",
            (include_inactive,),
        )
        return [_item(r) for r in cur.fetchall()]


def _item_values(data):
    f = _Form(data)
    values = {
        "name": f.text("name", "정비항목", 100, required=True),
        "frequency": f.choice("frequency", "빈도", FREQUENCIES),
        "interval_km": f.integer("interval_km", "운행거리", lo=1, hi=1_000_000),
        "note": f.text("note", "비고", 500),
        "is_active": f.flag("is_active", True),
    }
    f.check()
    return values


def create_item(data):
    v = _item_values(data)
    with get_db() as cur:
        cur.execute(
            """
            INSERT INTO ankle_breaker.vehicle_maintenance_items (name, frequency, interval_km, note, is_active, sort_order)
            VALUES (%(name)s, %(frequency)s, %(interval_km)s, %(note)s, %(is_active)s,
                    (SELECT COALESCE(max(sort_order), 0) + 1 FROM ankle_breaker.vehicle_maintenance_items))
            RETURNING *
            """,
            v,
        )
        return _item(cur.fetchone())


def update_item(item_id, data):
    v = _item_values(data)
    with get_db() as cur:
        cur.execute(
            """
            UPDATE ankle_breaker.vehicle_maintenance_items
               SET name = %(name)s, frequency = %(frequency)s, interval_km = %(interval_km)s,
                   note = %(note)s, is_active = %(is_active)s
             WHERE id = %(id)s RETURNING *
            """,
            {**v, "id": item_id},
        )
        row = cur.fetchone()
    if not row:
        raise _not_found("정비항목")
    return _item(row)


def reorder_items(ids):
    _reorder("vehicle_maintenance_items", ids)
    return list_items(True)


# ── 차량 (지점별) ─────────────────────────────────────────────────────────

_FILE_COLS = "f.id AS f_id, f.original_filename AS f_name, f.content_type AS f_type"


def _file_ref(row, prefix="f"):
    fid = row.get(f"{prefix}_id")
    return {"id": fid, "original_filename": row[f"{prefix}_name"], "content_type": row[f"{prefix}_type"]} if fid else None


def _vehicle(row):
    keys = ("id", "branch_id", "plate_no", "model", "vin", "model_year", "fuel_type", "seats", "usage",
            "current_mileage", "school_bus_registered", "is_active")
    out = {k: row[k] for k in keys}
    out["school_bus_file"] = _file_ref(row)
    out["created_at"] = iso(row["created_at"])
    return out


def _vehicle_row(cur, branch_id, vehicle_id):
    cur.execute(
        f"""
        SELECT v.*, {_FILE_COLS}
          FROM ankle_breaker.vehicles v
          LEFT JOIN ankle_breaker.files f ON f.id = v.school_bus_file_id
         WHERE v.id = %s AND v.branch_id = %s
        """,
        (vehicle_id, branch_id),
    )
    row = cur.fetchone()
    if not row:
        raise _not_found("차량")
    return row


def list_vehicles(branch_id, include_inactive):
    with get_db() as cur:
        cur.execute(
            f"""
            SELECT v.*, {_FILE_COLS}
              FROM ankle_breaker.vehicles v
              LEFT JOIN ankle_breaker.files f ON f.id = v.school_bus_file_id
             WHERE v.branch_id = %s AND (%s OR v.is_active)
             ORDER BY v.is_active DESC, v.created_at, v.id
            """,
            (branch_id, include_inactive),
        )
        return [_vehicle(r) for r in cur.fetchall()]


def _vehicle_values(data, branch_id):
    f = _Form(data)
    plate = f.text("plate_no", "차량번호", 20, required=True)
    vin = f.text("vin", "차대번호", 17)
    if vin:
        vin = vin.upper()
        if not _VIN.match(vin):
            f.errors["vin"] = "영문과 숫자 11~17자로 입력하세요."
    values = {
        "plate_no": plate.replace(" ", "") if plate else plate,
        "model": f.text("model", "차량 모델", 50, required=True),
        "vin": vin,
        "model_year": f.integer("model_year", "연식", lo=1980, hi=kst_today().year + 1),
        "fuel_type": f.text("fuel_type", "연료", 20),
        "seats": f.integer("seats", "승차정원", lo=1, hi=99),
        "usage": f.choice("usage", "용도", USAGES, "shuttle"),
        "current_mileage": f.integer("current_mileage", "주행거리", lo=0, hi=9_999_999) or 0,
        "school_bus_registered": f.flag("school_bus_registered", False),
        "is_active": f.flag("is_active", True),
    }
    f.check()
    values["school_bus_file_id"] = file_service.check_attachable(data.get("school_bus_file_id"), "vehicle_school_bus", branch_id)
    return values


def _plate_conflict():
    return ApiError(409, "CONFLICT", "이미 등록된 차량번호입니다.", {"plate_no": "이미 등록된 차량번호입니다."})


def create_vehicle(branch_id, data):
    v = _vehicle_values(data, branch_id)
    try:
        with get_db() as cur:
            cur.execute(
                """
                INSERT INTO ankle_breaker.vehicles
                       (branch_id, plate_no, model, vin, model_year, fuel_type, seats, usage, current_mileage,
                        school_bus_registered, school_bus_file_id, is_active)
                VALUES (%(branch_id)s, %(plate_no)s, %(model)s, %(vin)s, %(model_year)s, %(fuel_type)s, %(seats)s,
                        %(usage)s, %(current_mileage)s, %(school_bus_registered)s, %(school_bus_file_id)s, %(is_active)s)
                RETURNING id
                """,
                {**v, "branch_id": branch_id},
            )
            new_id = cur.fetchone()["id"]
            return _vehicle(_vehicle_row(cur, branch_id, new_id))
    except errors.UniqueViolation:
        raise _plate_conflict() from None


def update_vehicle(branch_id, vehicle_id, data):
    v = _vehicle_values(data, branch_id)
    try:
        with get_db() as cur:
            _vehicle_row(cur, branch_id, vehicle_id)
            cur.execute(
                """
                UPDATE ankle_breaker.vehicles
                   SET plate_no = %(plate_no)s, model = %(model)s, vin = %(vin)s, model_year = %(model_year)s,
                       fuel_type = %(fuel_type)s, seats = %(seats)s, usage = %(usage)s,
                       current_mileage = %(current_mileage)s, school_bus_registered = %(school_bus_registered)s,
                       school_bus_file_id = %(school_bus_file_id)s, is_active = %(is_active)s
                 WHERE id = %(id)s
                """,
                {**v, "id": vehicle_id},
            )
            return _vehicle(_vehicle_row(cur, branch_id, vehicle_id))
    except errors.UniqueViolation:
        raise _plate_conflict() from None


# ── 보험 (차량별, 이력) ───────────────────────────────────────────────────

def insurance_status(start, end, today=None):
    today = today or kst_today()
    if today < start:
        return "upcoming"
    if today > end:
        return "expired"
    return "expiring" if (end - today).days <= EXPIRING_DAYS else "valid"


def _insurance(row):
    keys = ("id", "vehicle_id", "insurer", "contract_no", "premium", "contact_phone")
    out = {k: row[k] for k in keys}
    out.update(
        start_date=row["start_date"].isoformat(),
        end_date=row["end_date"].isoformat(),
        paid_at=row["paid_at"].isoformat() if row["paid_at"] else None,
        status=insurance_status(row["start_date"], row["end_date"]),
        file=_file_ref(row),
    )
    return out


def list_insurances(branch_id, vehicle_id):
    with get_db() as cur:
        _vehicle_row(cur, branch_id, vehicle_id)
        cur.execute(
            f"""
            SELECT i.*, {_FILE_COLS}
              FROM ankle_breaker.vehicle_insurances i
              LEFT JOIN ankle_breaker.files f ON f.id = i.file_id
             WHERE i.vehicle_id = %s
             ORDER BY i.end_date DESC, i.id DESC
            """,
            (vehicle_id,),
        )
        return [_insurance(r) for r in cur.fetchall()]


def _insurance_values(data, branch_id):
    f = _Form(data)
    values = {
        "insurer": f.text("insurer", "보험사", 50, required=True),
        "contract_no": f.text("contract_no", "계약번호", 50),
        "start_date": f.day("start_date", "보험시작일", required=True),
        "end_date": f.day("end_date", "보험종료일", required=True),
        "premium": f.integer("premium", "보험료", lo=0, hi=100_000_000),
        "paid_at": f.day("paid_at", "납부일"),
        "contact_phone": f.phone("contact_phone"),
    }
    if values["start_date"] and values["end_date"] and values["end_date"] < values["start_date"]:
        f.errors["end_date"] = "보험종료일은 시작일 이후여야 합니다."
    f.check()
    values["file_id"] = file_service.check_attachable(data.get("file_id"), "vehicle_insurance", branch_id)
    return values


def _insurance_row(cur, insurance_id):
    cur.execute(
        f"""
        SELECT i.*, {_FILE_COLS}
          FROM ankle_breaker.vehicle_insurances i
          LEFT JOIN ankle_breaker.files f ON f.id = i.file_id
         WHERE i.id = %s
        """,
        (insurance_id,),
    )
    return cur.fetchone()


def create_insurance(branch_id, vehicle_id, data):
    v = _insurance_values(data, branch_id)
    with get_db() as cur:
        _vehicle_row(cur, branch_id, vehicle_id)
        cur.execute(
            """
            INSERT INTO ankle_breaker.vehicle_insurances
                   (vehicle_id, insurer, contract_no, start_date, end_date, premium, paid_at, contact_phone, file_id)
            VALUES (%(vehicle_id)s, %(insurer)s, %(contract_no)s, %(start_date)s, %(end_date)s, %(premium)s,
                    %(paid_at)s, %(contact_phone)s, %(file_id)s)
            RETURNING id
            """,
            {**v, "vehicle_id": vehicle_id},
        )
        insurance_id = cur.fetchone()["id"]
        finance_service.sync_source(cur, "vehicle_insurance", insurance_id)  # 보험료 → 지출 (28)
        return _insurance(_insurance_row(cur, insurance_id))


def _owned_insurance(cur, branch_id, insurance_id):
    cur.execute(
        """
        SELECT i.id FROM ankle_breaker.vehicle_insurances i
          JOIN ankle_breaker.vehicles v ON v.id = i.vehicle_id
         WHERE i.id = %s AND v.branch_id = %s
        """,
        (insurance_id, branch_id),
    )
    if not cur.fetchone():
        raise _not_found("보험")


def update_insurance(branch_id, insurance_id, data):
    v = _insurance_values(data, branch_id)
    with get_db() as cur:
        _owned_insurance(cur, branch_id, insurance_id)
        cur.execute(
            """
            UPDATE ankle_breaker.vehicle_insurances
               SET insurer = %(insurer)s, contract_no = %(contract_no)s, start_date = %(start_date)s,
                   end_date = %(end_date)s, premium = %(premium)s, paid_at = %(paid_at)s,
                   contact_phone = %(contact_phone)s, file_id = %(file_id)s
             WHERE id = %(id)s
            """,
            {**v, "id": insurance_id},
        )
        finance_service.sync_source(cur, "vehicle_insurance", insurance_id)
        return _insurance(_insurance_row(cur, insurance_id))


def delete_insurance(branch_id, insurance_id):
    with get_db() as cur:
        _owned_insurance(cur, branch_id, insurance_id)
        finance_service.remove_source(cur, "vehicle_insurance", insurance_id)
        cur.execute("DELETE FROM ankle_breaker.vehicle_insurances WHERE id = %s", (insurance_id,))


# ── 정비업체 (지점별) ─────────────────────────────────────────────────────

def _shop(row):
    return {k: row[k] for k in ("id", "name", "phone", "address", "address_detail", "map_url", "note", "is_active")}


def list_shops(branch_id, include_inactive):
    with get_db() as cur:
        cur.execute(
            """
            SELECT * FROM ankle_breaker.vehicle_shops
             WHERE branch_id = %s AND (%s OR is_active)
             ORDER BY is_active DESC, name, id
            """,
            (branch_id, include_inactive),
        )
        return [_shop(r) for r in cur.fetchall()]


def _shop_values(data):
    f = _Form(data)
    values = {
        "name": f.text("name", "업체명", 100, required=True),
        "phone": f.phone("phone"),
        "address": f.text("address", "주소", 255),
        "address_detail": f.text("address_detail", "세부 주소", 255),
        "map_url": f.text("map_url", "지도", 500),
        "note": f.text("note", "노트", 500),
        "is_active": f.flag("is_active", True),
    }
    if values["map_url"] and not _URL.match(values["map_url"]):
        f.errors["map_url"] = "http:// 또는 https://로 시작하는 주소를 입력하세요."
    f.check()
    return values


def create_shop(branch_id, data):
    v = _shop_values(data)
    with get_db() as cur:
        cur.execute(
            """
            INSERT INTO ankle_breaker.vehicle_shops (branch_id, name, phone, address, address_detail, map_url, note, is_active)
            VALUES (%(branch_id)s, %(name)s, %(phone)s, %(address)s, %(address_detail)s, %(map_url)s, %(note)s, %(is_active)s)
            RETURNING *
            """,
            {**v, "branch_id": branch_id},
        )
        return _shop(cur.fetchone())


def update_shop(branch_id, shop_id, data):
    v = _shop_values(data)
    with get_db() as cur:
        cur.execute(
            """
            UPDATE ankle_breaker.vehicle_shops
               SET name = %(name)s, phone = %(phone)s, address = %(address)s, address_detail = %(address_detail)s,
                   map_url = %(map_url)s,
                   note = %(note)s, is_active = %(is_active)s
             WHERE id = %(id)s AND branch_id = %(branch_id)s RETURNING *
            """,
            {**v, "id": shop_id, "branch_id": branch_id},
        )
        row = cur.fetchone()
    if not row:
        raise _not_found("정비업체")
    return _shop(row)


# ── 정비 이력 (차량별) ────────────────────────────────────────────────────

def _record(row):
    return {
        "id": row["id"],
        "vehicle_id": row["vehicle_id"],
        "plate_no": row["plate_no"],
        "vehicle_model": row["model"],
        "maintained_on": row["maintained_on"].isoformat(),
        "mileage": row["mileage"],
        "shop_id": row["shop_id"],
        "shop_name": row["shop_name"],
        "cost": row["cost"],
        "note": row["note"],
        "items": row["items"] or [],
        "file": _file_ref(row),
        "created_by_name": row["created_by_name"],
        "created_at": iso(row["created_at"]),
    }


_RECORD_SELECT = f"""
    SELECT r.*, v.plate_no, v.model, s.name AS shop_name, st.name AS created_by_name, {_FILE_COLS},
           (SELECT json_agg(json_build_object('id', mi.id, 'name', mi.name) ORDER BY mi.sort_order)
              FROM ankle_breaker.vehicle_maintenance_record_items ri
              JOIN ankle_breaker.vehicle_maintenance_items mi ON mi.id = ri.item_id
             WHERE ri.record_id = r.id) AS items
      FROM ankle_breaker.vehicle_maintenance_records r
      JOIN ankle_breaker.vehicles v ON v.id = r.vehicle_id
      LEFT JOIN ankle_breaker.vehicle_shops s ON s.id = r.shop_id
      LEFT JOIN ankle_breaker.staff st ON st.id = r.created_by
      LEFT JOIN ankle_breaker.files f ON f.id = r.file_id
"""


def list_records(branch_id, vehicle_id=None):
    with get_db() as cur:
        cur.execute(
            _RECORD_SELECT + """
             WHERE v.branch_id = %s AND (%s::bigint IS NULL OR r.vehicle_id = %s)
             ORDER BY r.maintained_on DESC, r.id DESC
            """,
            (branch_id, vehicle_id, vehicle_id),
        )
        return [_record(r) for r in cur.fetchall()]


def _record_values(cur, data, branch_id):
    f = _Form(data)
    values = {
        "vehicle_id": f.integer("vehicle_id", "차량", required=True),
        "maintained_on": f.day("maintained_on", "정비일", required=True),
        "mileage": f.integer("mileage", "주행거리", lo=0, hi=9_999_999),
        "shop_id": f.integer("shop_id", "정비업체"),
        "cost": f.integer("cost", "비용", lo=0, hi=100_000_000),
        "note": f.text("note", "메모", 1000),
    }
    if values["maintained_on"] and values["maintained_on"] > kst_today():
        f.errors["maintained_on"] = "오늘 이후 날짜는 기록할 수 없습니다."
    item_ids = data.get("item_ids") if isinstance(data, dict) else None
    if not isinstance(item_ids, list) or not item_ids or not all(isinstance(i, int) for i in item_ids):
        f.errors["item_ids"] = "정비항목을 하나 이상 선택하세요."
        item_ids = []
    f.check()
    cur.execute("SELECT 1 FROM ankle_breaker.vehicles WHERE id = %s AND branch_id = %s",
                (values["vehicle_id"], branch_id))
    if not cur.fetchone():
        raise ApiError(400, "VALIDATION_ERROR", "차량을 확인하세요.", {"vehicle_id": "이 지점의 차량을 선택하세요."})
    if values["shop_id"]:
        cur.execute("SELECT 1 FROM ankle_breaker.vehicle_shops WHERE id = %s AND branch_id = %s",
                    (values["shop_id"], branch_id))
        if not cur.fetchone():
            raise ApiError(400, "VALIDATION_ERROR", "정비업체를 확인하세요.", {"shop_id": "이 지점의 정비업체를 선택하세요."})
    item_ids = sorted(set(item_ids))
    cur.execute("SELECT count(*) AS n FROM ankle_breaker.vehicle_maintenance_items WHERE id = ANY(%s)", (item_ids,))
    if cur.fetchone()["n"] != len(item_ids):
        raise ApiError(400, "VALIDATION_ERROR", "정비항목을 확인하세요.", {"item_ids": "없는 정비항목이 있습니다."})
    # 셔틀 화면에서 정비 완료로 만든 기록은 영수증이 shuttle_receipt (수정할 때 그대로 둘 수 있게)
    values["file_id"] = file_service.check_attachable(data.get("file_id"), ("vehicle_receipt", "shuttle_receipt"), branch_id)
    return values, item_ids


def _save_record_items(cur, record_id, item_ids):
    cur.execute("DELETE FROM ankle_breaker.vehicle_maintenance_record_items WHERE record_id = %s", (record_id,))
    for item_id in item_ids:
        cur.execute(
            "INSERT INTO ankle_breaker.vehicle_maintenance_record_items (record_id, item_id) VALUES (%s, %s)",
            (record_id, item_id),
        )


def _bump_mileage(cur, vehicle_id, mileage):
    """입력한 주행거리가 차량의 현재 주행거리보다 크면 차량 정보도 갱신한다."""
    if mileage is not None:
        cur.execute(
            "UPDATE ankle_breaker.vehicles SET current_mileage = %s WHERE id = %s AND current_mileage < %s",
            (mileage, vehicle_id, mileage),
        )


def _record_row(cur, record_id):
    cur.execute(_RECORD_SELECT + " WHERE r.id = %s", (record_id,))
    return _record(cur.fetchone())


def create_record(branch_id, staff_id, data):
    with get_db() as cur:
        v, item_ids = _record_values(cur, data, branch_id)
        cur.execute(
            """
            INSERT INTO ankle_breaker.vehicle_maintenance_records
                   (vehicle_id, maintained_on, mileage, shop_id, cost, note, file_id, created_by)
            VALUES (%(vehicle_id)s, %(maintained_on)s, %(mileage)s, %(shop_id)s, %(cost)s, %(note)s, %(file_id)s,
                    %(created_by)s)
            RETURNING id
            """,
            {**v, "created_by": staff_id},
        )
        record_id = cur.fetchone()["id"]
        _save_record_items(cur, record_id, item_ids)
        _bump_mileage(cur, v["vehicle_id"], v["mileage"])
        finance_service.sync_source(cur, "vehicle_maintenance", record_id)  # 정비 비용 → 지출 (28)
        return _record_row(cur, record_id)


def _owned_record(cur, branch_id, record_id):
    cur.execute(
        """
        SELECT r.id FROM ankle_breaker.vehicle_maintenance_records r
          JOIN ankle_breaker.vehicles v ON v.id = r.vehicle_id
         WHERE r.id = %s AND v.branch_id = %s
        """,
        (record_id, branch_id),
    )
    if not cur.fetchone():
        raise _not_found("정비 이력")


def update_record(branch_id, record_id, data):
    with get_db() as cur:
        _owned_record(cur, branch_id, record_id)
        v, item_ids = _record_values(cur, data, branch_id)
        cur.execute(
            """
            UPDATE ankle_breaker.vehicle_maintenance_records
               SET vehicle_id = %(vehicle_id)s, maintained_on = %(maintained_on)s, mileage = %(mileage)s,
                   shop_id = %(shop_id)s, cost = %(cost)s, note = %(note)s, file_id = %(file_id)s
             WHERE id = %(id)s
            """,
            {**v, "id": record_id},
        )
        _save_record_items(cur, record_id, item_ids)
        _bump_mileage(cur, v["vehicle_id"], v["mileage"])
        finance_service.sync_source(cur, "vehicle_maintenance", record_id)  # 정비 비용 → 지출 (28)
        return _record_row(cur, record_id)


def delete_record(branch_id, record_id):
    with get_db() as cur:
        _owned_record(cur, branch_id, record_id)
        finance_service.remove_source(cur, "vehicle_maintenance", record_id)
        cur.execute("DELETE FROM ankle_breaker.vehicle_maintenance_records WHERE id = %s", (record_id,))
