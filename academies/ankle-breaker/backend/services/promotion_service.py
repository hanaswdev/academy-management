"""홍보: 현수막 (07_BANNERS.md), 전단지 (08_BROCHURES.md). 모두 지점별.

- 비용: 선금・잔금・게시비는 금액과 지급일이 있으면 지급일에 한 건씩 지출로 등록된다(28, 2026-11-26 결정).
  취소해도 이미 낸 돈은 지출로 남는다(돌려받았다면 지급일을 지운다).
- 현수막 설치 상태: 저장은 active/removed/cancelled. 화면 상태는 날짜로 계산한다(scheduled/installed/overdue).
- 학원일정(29): 현수막 설치 기간, 전단지 단지 게시 기간・현장 배포.
"""
from datetime import time

from flask import g
from psycopg2 import errors

from handler.db_handler import get_db
from handler.response_handler import ApiError
from services import file_service, finance_service, schedule_service, staff_service
from utils.forms import Form
from utils.clock import today as kst_today

PRODUCTION_STATUSES = ("in_progress", "completed", "cancelled")
INSTALL_STATUSES = ("active", "removed", "cancelled")
REMOVE_SOON_DAYS = 3


def _not_found(what):
    return ApiError(404, "NOT_FOUND", f"{what}을(를) 찾을 수 없습니다.")


def _d(v):
    return v.isoformat() if v else None


def _phone(f, key):
    v = f.phone(key)
    return v.replace("-", "") if v else v


def _money(f, data):
    """선금・잔금. 금액이 0이면 지급일은 지운다."""
    v = {
        "deposit_amount": f.integer("deposit_amount", "선금", lo=0, hi=100_000_000) or 0,
        "deposit_paid_on": f.day("deposit_paid_on", "선금 지급일"),
        "balance_amount": f.integer("balance_amount", "잔금", lo=0, hi=100_000_000) or 0,
        "balance_paid_on": f.day("balance_paid_on", "잔금 지급일"),
    }
    for k in ("deposit", "balance"):
        if not v[f"{k}_amount"]:
            v[f"{k}_paid_on"] = None
    return v


def _money_out(r):
    return {
        "deposit_amount": r["deposit_amount"],
        "deposit_paid_on": _d(r["deposit_paid_on"]),
        "balance_amount": r["balance_amount"],
        "balance_paid_on": _d(r["balance_paid_on"]),
        "total_amount": r["deposit_amount"] + r["balance_amount"],
        "unpaid_amount": (0 if r["deposit_paid_on"] else r["deposit_amount"]) + (0 if r["balance_paid_on"] else r["balance_amount"]),
    }


# ── 첨부 파일 (여러 개) ───────────────────────────────────────────────────

def _file_ids(data):
    v = data.get("file_ids") if isinstance(data, dict) else None
    if v in (None, ""):
        return []
    if not isinstance(v, list) or not all(isinstance(i, int) and not isinstance(i, bool) for i in v):
        raise ApiError(400, "VALIDATION_ERROR", "첨부 파일이 올바르지 않습니다.", {"file_ids": "첨부 파일이 올바르지 않습니다."})
    return list(dict.fromkeys(v))[:20]


def _save_files(cur, owner_type, owner_id, file_ids, feature, branch_id):
    for fid in file_ids:
        file_service.check_attachable(fid, feature, branch_id)
    cur.execute("DELETE FROM ankle_breaker.promotion_files WHERE owner_type = %s AND owner_id = %s", (owner_type, owner_id))
    for n, fid in enumerate(file_ids):
        cur.execute(
            "INSERT INTO ankle_breaker.promotion_files (owner_type, owner_id, file_id, sort_order) VALUES (%s, %s, %s, %s)",
            (owner_type, owner_id, fid, n),
        )


def _files_by_owner(cur, owner_type, ids):
    if not ids:
        return {}
    cur.execute(
        """SELECT pf.owner_id, f.id, f.original_filename, f.content_type, f.size_bytes, f.created_at
             FROM ankle_breaker.promotion_files pf JOIN ankle_breaker.files f ON f.id = pf.file_id
            WHERE pf.owner_type = %s AND pf.owner_id = ANY(%s) ORDER BY pf.sort_order, f.id""",
        (owner_type, list(ids)),
    )
    out = {}
    for r in cur.fetchall():
        out.setdefault(r["owner_id"], []).append(file_service.serialize(r))
    return out


def _drop_files(cur, owner_type, owner_id):
    cur.execute("DELETE FROM ankle_breaker.promotion_files WHERE owner_type = %s AND owner_id = %s", (owner_type, owner_id))


# ── 현수막 제작 ───────────────────────────────────────────────────────────

def _banner(r, files):
    return {
        "id": r["id"],
        "title": r["title"],
        "content": r["content"],
        "size": r["size"],
        "quantity": r["quantity"],
        **_money_out(r),
        "produced_on": _d(r["produced_on"]),
        "vendor_name": r["vendor_name"],
        "vendor_phone": r["vendor_phone"],
        "status": r["status"],
        "note": r["note"],
        "installation_count": r["installation_count"],
        "files": files.get(r["id"], []),
    }


def list_banners(branch_id):
    with get_db() as cur:
        cur.execute(
            """SELECT b.*, (SELECT count(*) FROM ankle_breaker.banner_installations i WHERE i.banner_id = b.id) AS installation_count
                 FROM ankle_breaker.banners b WHERE b.branch_id = %s
                ORDER BY (b.status = 'cancelled'), b.produced_on DESC NULLS FIRST, b.id DESC""",
            (branch_id,),
        )
        rows = cur.fetchall()
        files = _files_by_owner(cur, "banner", [r["id"] for r in rows])
    return [_banner(r, files) for r in rows]


def _banner_values(data):
    f = Form(data)
    v = {
        "title": f.text("title", "제목", 100, required=True),
        "content": f.text("content", "문구", 255),
        "size": f.text("size", "규격", 50),
        "quantity": f.integer("quantity", "수량", lo=1, hi=100_000),
        **_money(f, data),
        "produced_on": f.day("produced_on", "제작일"),
        "vendor_name": f.text("vendor_name", "제작업체", 100),
        "vendor_phone": _phone(f, "vendor_phone"),
        "status": f.choice("status", "상태", PRODUCTION_STATUSES, default="in_progress"),
        "note": f.text("note", "메모", 2000),
    }
    f.check()
    return v


_BANNER_COLS = ("title", "content", "size", "quantity", "deposit_amount", "deposit_paid_on", "balance_amount",
                "balance_paid_on", "produced_on", "vendor_name", "vendor_phone", "status", "note")


def _sync_banner(cur, banner_id):
    finance_service.sync_source(cur, "banner_deposit", banner_id)
    finance_service.sync_source(cur, "banner_balance", banner_id)


def _get_banner(cur, branch_id, banner_id):
    cur.execute(
        """SELECT b.*, (SELECT count(*) FROM ankle_breaker.banner_installations i WHERE i.banner_id = b.id) AS installation_count
             FROM ankle_breaker.banners b WHERE b.id = %s AND b.branch_id = %s""",
        (banner_id, branch_id),
    )
    row = cur.fetchone()
    if not row:
        raise _not_found("현수막")
    return row


def create_banner(branch_id, data):
    v = _banner_values(data)
    file_ids = _file_ids(data)
    with get_db() as cur:
        cols = (*_BANNER_COLS, "branch_id", "created_by")
        cur.execute(
            f"INSERT INTO ankle_breaker.banners ({', '.join(cols)}) VALUES ({', '.join(['%s'] * len(cols))}) RETURNING id",
            [v[c] for c in _BANNER_COLS] + [branch_id, g.current_user["id"]],
        )
        bid = cur.fetchone()["id"]
        _save_files(cur, "banner", bid, file_ids, "banner_file", branch_id)
        _sync_banner(cur, bid)
        row = _get_banner(cur, branch_id, bid)
        return _banner(row, _files_by_owner(cur, "banner", [bid]))


def update_banner(branch_id, banner_id, data):
    v = _banner_values(data)
    file_ids = _file_ids(data)
    with get_db() as cur:
        _get_banner(cur, branch_id, banner_id)
        cur.execute(
            f"UPDATE ankle_breaker.banners SET {', '.join(f'{c} = %s' for c in _BANNER_COLS)} WHERE id = %s",
            [v[c] for c in _BANNER_COLS] + [banner_id],
        )
        _save_files(cur, "banner", banner_id, file_ids, "banner_file", branch_id)
        _sync_banner(cur, banner_id)
        row = _get_banner(cur, branch_id, banner_id)
        return _banner(row, _files_by_owner(cur, "banner", [banner_id]))


def delete_banner(branch_id, banner_id):
    with get_db() as cur:
        row = _get_banner(cur, branch_id, banner_id)
        if row["installation_count"]:
            raise ApiError(409, "CONFLICT", "설치 기록이 있는 현수막은 지울 수 없습니다. 취소로 바꾸세요.")
        for st in ("banner_deposit", "banner_balance"):
            finance_service.remove_source(cur, st, banner_id)
        _drop_files(cur, "banner", banner_id)
        cur.execute("DELETE FROM ankle_breaker.banners WHERE id = %s", (banner_id,))


# ── 현수막 설치 ───────────────────────────────────────────────────────────

def install_state(r, today=None):
    """화면 상태: cancelled / removed / scheduled / installed / overdue(철거 확인 필요)"""
    today = today or kst_today()
    if r["status"] in ("cancelled", "removed"):
        return r["status"]
    if today < r["installed_on"]:
        return "scheduled"
    if today <= r["remove_on"]:
        return "installed"
    return "overdue"


def _installation(r, files):
    state = install_state(r)
    days_left = (r["remove_on"] - kst_today()).days
    return {
        "id": r["id"],
        "banner_id": r["banner_id"],
        "banner_title": r["banner_title"],
        "location": r["location"],
        "vendor_name": r["vendor_name"],
        "vendor_phone": r["vendor_phone"],
        "installed_on": _d(r["installed_on"]),
        "remove_on": _d(r["remove_on"]),
        "removed_on": _d(r["removed_on"]),
        **_money_out(r),
        "permit_reported": r["permit_reported"],
        "permit_contact": r["permit_contact"],
        "status": r["status"],
        "state": state,
        "days_to_remove": days_left,
        "remove_soon": state == "installed" and days_left <= REMOVE_SOON_DAYS,
        "note": r["note"],
        "files": files.get(r["id"], []),
    }


_INSTALL_SELECT = """
    SELECT i.*, b.title AS banner_title
      FROM ankle_breaker.banner_installations i JOIN ankle_breaker.banners b ON b.id = i.banner_id
"""


def list_installations(branch_id, banner_id=None):
    with get_db() as cur:
        cur.execute(
            _INSTALL_SELECT + """ WHERE i.branch_id = %s AND (%s::bigint IS NULL OR i.banner_id = %s)
                 ORDER BY (i.status <> 'active'), i.installed_on DESC, i.id DESC""",
            (branch_id, banner_id, banner_id),
        )
        rows = cur.fetchall()
        files = _files_by_owner(cur, "banner_installation", [r["id"] for r in rows])
    return [_installation(r, files) for r in rows]


def _installation_values(cur, branch_id, data):
    f = Form(data)
    v = {
        "banner_id": f.ref("banner_id", "현수막", required=True),
        "location": f.text("location", "장소", 200, required=True),
        "vendor_name": f.text("vendor_name", "설치업체", 100),
        "vendor_phone": _phone(f, "vendor_phone"),
        "installed_on": f.day("installed_on", "설치일", required=True),
        "remove_on": f.day("remove_on", "철거 예정일", required=True),
        **_money(f, data),
        "permit_reported": f.flag("permit_reported", False),
        "permit_contact": f.text("permit_contact", "구청 담당자", 200),
        "status": f.choice("status", "상태", INSTALL_STATUSES, default="active"),
        "removed_on": f.day("removed_on", "철거일"),
        "note": f.text("note", "메모", 2000),
    }
    if v["installed_on"] and v["remove_on"] and v["remove_on"] < v["installed_on"]:
        f.errors["remove_on"] = "철거 예정일은 설치일과 같거나 뒤여야 합니다."
    if v["status"] == "removed":
        v["removed_on"] = v["removed_on"] or kst_today()
    else:
        v["removed_on"] = None
    f.check()
    cur.execute("SELECT 1 FROM ankle_breaker.banners WHERE id = %s AND branch_id = %s", (v["banner_id"], branch_id))
    if not cur.fetchone():
        raise ApiError(400, "VALIDATION_ERROR", "입력값을 확인하세요.", {"banner_id": "이 지점의 현수막을 선택하세요."})
    return v


_INSTALL_COLS = ("banner_id", "location", "vendor_name", "vendor_phone", "installed_on", "remove_on", "removed_on",
                 "deposit_amount", "deposit_paid_on", "balance_amount", "balance_paid_on", "permit_reported",
                 "permit_contact", "status", "note")


def _sync_installation(cur, iid):
    finance_service.sync_source(cur, "banner_install_deposit", iid)
    finance_service.sync_source(cur, "banner_install_balance", iid)


def _get_installation(cur, branch_id, iid):
    cur.execute(_INSTALL_SELECT + " WHERE i.id = %s AND i.branch_id = %s", (iid, branch_id))
    row = cur.fetchone()
    if not row:
        raise _not_found("설치 기록")
    return row


def _installation_out(cur, branch_id, iid):
    return _installation(_get_installation(cur, branch_id, iid), _files_by_owner(cur, "banner_installation", [iid]))


def create_installation(branch_id, data):
    file_ids = _file_ids(data)
    with get_db() as cur:
        v = _installation_values(cur, branch_id, data)
        cols = (*_INSTALL_COLS, "branch_id", "created_by")
        cur.execute(
            f"INSERT INTO ankle_breaker.banner_installations ({', '.join(cols)}) VALUES ({', '.join(['%s'] * len(cols))}) RETURNING id",
            [v[c] for c in _INSTALL_COLS] + [branch_id, g.current_user["id"]],
        )
        iid = cur.fetchone()["id"]
        _save_files(cur, "banner_installation", iid, file_ids, "banner_file", branch_id)
        _sync_installation(cur, iid)
        return _installation_out(cur, branch_id, iid)


def update_installation(branch_id, iid, data):
    file_ids = _file_ids(data)
    with get_db() as cur:
        _get_installation(cur, branch_id, iid)
        v = _installation_values(cur, branch_id, data)
        cur.execute(
            f"UPDATE ankle_breaker.banner_installations SET {', '.join(f'{c} = %s' for c in _INSTALL_COLS)} WHERE id = %s",
            [v[c] for c in _INSTALL_COLS] + [iid],
        )
        _save_files(cur, "banner_installation", iid, file_ids, "banner_file", branch_id)
        _sync_installation(cur, iid)
        return _installation_out(cur, branch_id, iid)


def confirm_removal(branch_id, iid, data):
    """철거 확인 (철거일 기본 오늘)"""
    f = Form(data)
    removed_on = f.day("removed_on", "철거일") or kst_today()
    f.check()
    with get_db() as cur:
        row = _get_installation(cur, branch_id, iid)
        if row["status"] == "cancelled":
            raise ApiError(409, "CONFLICT", "취소한 설치는 철거 확인할 수 없습니다.")
        if removed_on < row["installed_on"]:
            raise ApiError(400, "VALIDATION_ERROR", "입력값을 확인하세요.", {"removed_on": "철거일은 설치일 뒤여야 합니다."})
        cur.execute(
            "UPDATE ankle_breaker.banner_installations SET status = 'removed', removed_on = %s WHERE id = %s",
            (removed_on, iid),
        )
        return _installation_out(cur, branch_id, iid)


def delete_installation(branch_id, iid):
    with get_db() as cur:
        _get_installation(cur, branch_id, iid)
        for st in ("banner_install_deposit", "banner_install_balance"):
            finance_service.remove_source(cur, st, iid)
        _drop_files(cur, "banner_installation", iid)
        cur.execute("DELETE FROM ankle_breaker.banner_installations WHERE id = %s", (iid,))


# ── 전단지 제작 ───────────────────────────────────────────────────────────

_BROCHURE_SELECT = """
    SELECT b.*,
           COALESCE((SELECT sum(quantity) FROM ankle_breaker.brochure_distributions d WHERE d.brochure_id = b.id), 0) AS complex_qty,
           COALESCE((SELECT sum(quantity) FROM ankle_breaker.brochure_street_distributions s WHERE s.brochure_id = b.id), 0) AS street_qty,
           (SELECT count(*) FROM ankle_breaker.brochure_distributions d WHERE d.brochure_id = b.id)
         + (SELECT count(*) FROM ankle_breaker.brochure_street_distributions s WHERE s.brochure_id = b.id) AS distribution_count
      FROM ankle_breaker.brochures b
"""


def _brochure(r, files):
    used = int(r["complex_qty"]) + int(r["street_qty"])
    return {
        "id": r["id"],
        "title": r["title"],
        "quantity": r["quantity"],
        **_money_out(r),
        "produced_on": _d(r["produced_on"]),
        "vendor_name": r["vendor_name"],
        "vendor_phone": r["vendor_phone"],
        "status": r["status"],
        "note": r["note"],
        "complex_qty": int(r["complex_qty"]),
        "street_qty": int(r["street_qty"]),
        "stock": r["quantity"] - used,
        "distribution_count": r["distribution_count"],
        "files": files.get(r["id"], []),
    }


def list_brochures(branch_id):
    with get_db() as cur:
        cur.execute(
            _BROCHURE_SELECT + " WHERE b.branch_id = %s ORDER BY (b.status = 'cancelled'), b.produced_on DESC NULLS FIRST, b.id DESC",
            (branch_id,),
        )
        rows = cur.fetchall()
        files = _files_by_owner(cur, "brochure", [r["id"] for r in rows])
    return [_brochure(r, files) for r in rows]


def _brochure_values(data):
    f = Form(data)
    v = {
        "title": f.text("title", "제목", 100, required=True),
        "quantity": f.integer("quantity", "부수", lo=0, hi=10_000_000, required=True),
        **_money(f, data),
        "produced_on": f.day("produced_on", "제작일"),
        "vendor_name": f.text("vendor_name", "제작업체", 100),
        "vendor_phone": _phone(f, "vendor_phone"),
        "status": f.choice("status", "상태", PRODUCTION_STATUSES, default="in_progress"),
        "note": f.text("note", "메모", 2000),
    }
    f.check()
    return v


_BROCHURE_COLS = ("title", "quantity", "deposit_amount", "deposit_paid_on", "balance_amount", "balance_paid_on",
                  "produced_on", "vendor_name", "vendor_phone", "status", "note")


def _get_brochure(cur, branch_id, bid):
    cur.execute(_BROCHURE_SELECT + " WHERE b.id = %s AND b.branch_id = %s", (bid, branch_id))
    row = cur.fetchone()
    if not row:
        raise _not_found("전단지")
    return row


def _sync_brochure(cur, bid):
    finance_service.sync_source(cur, "brochure_deposit", bid)
    finance_service.sync_source(cur, "brochure_balance", bid)


def create_brochure(branch_id, data):
    v = _brochure_values(data)
    file_ids = _file_ids(data)
    with get_db() as cur:
        cols = (*_BROCHURE_COLS, "branch_id", "created_by")
        cur.execute(
            f"INSERT INTO ankle_breaker.brochures ({', '.join(cols)}) VALUES ({', '.join(['%s'] * len(cols))}) RETURNING id",
            [v[c] for c in _BROCHURE_COLS] + [branch_id, g.current_user["id"]],
        )
        bid = cur.fetchone()["id"]
        _save_files(cur, "brochure", bid, file_ids, "brochure_file", branch_id)
        _sync_brochure(cur, bid)
        return _brochure(_get_brochure(cur, branch_id, bid), _files_by_owner(cur, "brochure", [bid]))


def update_brochure(branch_id, bid, data):
    v = _brochure_values(data)
    file_ids = _file_ids(data)
    with get_db() as cur:
        _get_brochure(cur, branch_id, bid)
        cur.execute(
            f"UPDATE ankle_breaker.brochures SET {', '.join(f'{c} = %s' for c in _BROCHURE_COLS)} WHERE id = %s",
            [v[c] for c in _BROCHURE_COLS] + [bid],
        )
        _save_files(cur, "brochure", bid, file_ids, "brochure_file", branch_id)
        _sync_brochure(cur, bid)
        return _brochure(_get_brochure(cur, branch_id, bid), _files_by_owner(cur, "brochure", [bid]))


def delete_brochure(branch_id, bid):
    with get_db() as cur:
        row = _get_brochure(cur, branch_id, bid)
        if row["distribution_count"]:
            raise ApiError(409, "CONFLICT", "배포 기록이 있는 전단지는 지울 수 없습니다. 취소로 바꾸세요.")
        for st in ("brochure_deposit", "brochure_balance"):
            finance_service.remove_source(cur, st, bid)
        _drop_files(cur, "brochure", bid)
        cur.execute("DELETE FROM ankle_breaker.brochures WHERE id = %s", (bid,))


# ── 아파트 단지 ───────────────────────────────────────────────────────────

def _complex(r):
    return {
        "id": r["id"],
        "name": r["name"],
        "nearby_schools": list(r["nearby_schools"]),
        "map_url": r["map_url"],
        "office_phone": r["office_phone"],
        "households": r["households"],
        "buildings": r["buildings"],
        "boards": r["boards"],
        "default_fee": r["default_fee"],
        "apply_weekday": r["apply_weekday"],
        "apply_note": r["apply_note"],
        "is_active": r["is_active"],
        "distribution_count": r["distribution_count"],
        "last_distributed_on": _d(r["last_distributed_on"]),
    }


_COMPLEX_SELECT = """
    SELECT c.*, (SELECT count(*) FROM ankle_breaker.brochure_distributions d WHERE d.complex_id = c.id) AS distribution_count,
           (SELECT max(distributed_on) FROM ankle_breaker.brochure_distributions d WHERE d.complex_id = c.id) AS last_distributed_on
      FROM ankle_breaker.apartment_complexes c
"""


def list_complexes(branch_id):
    with get_db() as cur:
        cur.execute(_COMPLEX_SELECT + " WHERE c.branch_id = %s ORDER BY NOT c.is_active, c.name", (branch_id,))
        return [_complex(r) for r in cur.fetchall()]


def _url(f, key):
    v = f.text(key, "지도", 500)
    if v and not v.startswith(("http://", "https://")):
        f.errors[key] = "http:// 또는 https://로 시작하는 주소를 입력하세요."
    return v


def _complex_values(data):
    f = Form(data)
    schools = data.get("nearby_schools") if isinstance(data, dict) else None
    if schools in (None, ""):
        schools = []
    if not isinstance(schools, list) or not all(isinstance(s, str) for s in schools):
        f.errors["nearby_schools"] = "주변 학교를 다시 입력하세요."
        schools = []
    schools = list(dict.fromkeys(s.strip()[:30] for s in schools if s.strip()))[:20]
    v = {
        "name": f.text("name", "단지 이름", 100, required=True),
        "nearby_schools": schools,
        "map_url": _url(f, "map_url"),
        "office_phone": _phone(f, "office_phone"),
        "households": f.integer("households", "가구 수", lo=0, hi=100_000),
        "buildings": f.integer("buildings", "동수", lo=0, hi=1000),
        "boards": f.integer("boards", "게시판 수", lo=0, hi=10_000),
        "default_fee": f.integer("default_fee", "게시 비용", lo=0, hi=10_000_000),
        "apply_weekday": f.integer("apply_weekday", "신청 요일", lo=1, hi=7),
        "apply_note": f.text("apply_note", "게시 신청 안내", 255),
        "is_active": f.flag("is_active", True),
    }
    f.check()
    return v


_COMPLEX_COLS = ("name", "nearby_schools", "map_url", "office_phone", "households", "buildings", "boards",
                 "default_fee", "apply_weekday", "apply_note", "is_active")


def _dup_complex():
    return ApiError(409, "CONFLICT", "이미 있는 단지 이름입니다.", {"name": "이미 있는 단지 이름입니다."})


def _get_complex(cur, branch_id, cid):
    cur.execute(_COMPLEX_SELECT + " WHERE c.id = %s AND c.branch_id = %s", (cid, branch_id))
    row = cur.fetchone()
    if not row:
        raise _not_found("단지")
    return row


def create_complex(branch_id, data):
    v = _complex_values(data)
    try:
        with get_db() as cur:
            cols = (*_COMPLEX_COLS, "branch_id")
            cur.execute(
                f"INSERT INTO ankle_breaker.apartment_complexes ({', '.join(cols)}) VALUES ({', '.join(['%s'] * len(cols))}) RETURNING id",
                [v[c] for c in _COMPLEX_COLS] + [branch_id],
            )
            return _complex(_get_complex(cur, branch_id, cur.fetchone()["id"]))
    except errors.UniqueViolation as exc:
        raise _dup_complex() from exc


def update_complex(branch_id, cid, data):
    v = _complex_values(data)
    try:
        with get_db() as cur:
            _get_complex(cur, branch_id, cid)
            cur.execute(
                f"UPDATE ankle_breaker.apartment_complexes SET {', '.join(f'{c} = %s' for c in _COMPLEX_COLS)} WHERE id = %s",
                [v[c] for c in _COMPLEX_COLS] + [cid],
            )
            return _complex(_get_complex(cur, branch_id, cid))
    except errors.UniqueViolation as exc:
        raise _dup_complex() from exc


def delete_complex(branch_id, cid):
    with get_db() as cur:
        row = _get_complex(cur, branch_id, cid)
        if row["distribution_count"]:
            raise ApiError(409, "CONFLICT", "배포 기록이 있는 단지는 지울 수 없습니다. 비활성화하세요.")
        cur.execute("DELETE FROM ankle_breaker.apartment_complexes WHERE id = %s", (cid,))


# ── 단지 배포 ─────────────────────────────────────────────────────────────

_DIST_SELECT = """
    SELECT d.*, c.name AS complex_name, b.title AS brochure_title
      FROM ankle_breaker.brochure_distributions d
      JOIN ankle_breaker.apartment_complexes c ON c.id = d.complex_id
      JOIN ankle_breaker.brochures b ON b.id = d.brochure_id
"""


def _distribution(r):
    return {
        "id": r["id"],
        "brochure_id": r["brochure_id"],
        "brochure_title": r["brochure_title"],
        "complex_id": r["complex_id"],
        "complex_name": r["complex_name"],
        "distributed_on": _d(r["distributed_on"]),
        "quantity": r["quantity"],
        "post_start": _d(r["post_start"]),
        "post_end": _d(r["post_end"]),
        "fee": r["fee"],
        "paid_on": _d(r["paid_on"]),
        "note": r["note"],
    }


def list_distributions(branch_id):
    with get_db() as cur:
        cur.execute(_DIST_SELECT + " WHERE d.branch_id = %s ORDER BY d.distributed_on DESC, d.id DESC", (branch_id,))
        return [_distribution(r) for r in cur.fetchall()]


def _check_brochure(cur, branch_id, bid, f):
    cur.execute("SELECT 1 FROM ankle_breaker.brochures WHERE id = %s AND branch_id = %s", (bid, branch_id))
    if not cur.fetchone():
        f.errors["brochure_id"] = "이 지점의 전단지를 선택하세요."


def _distribution_values(cur, branch_id, data):
    f = Form(data)
    v = {
        "brochure_id": f.ref("brochure_id", "전단지", required=True),
        "complex_id": f.ref("complex_id", "단지", required=True),
        "distributed_on": f.day("distributed_on", "날짜", required=True),
        "quantity": f.integer("quantity", "부수", lo=1, hi=1_000_000, required=True),
        "post_start": f.day("post_start", "게시 시작일"),
        "post_end": f.day("post_end", "게시 종료일"),
        "fee": f.integer("fee", "비용", lo=0, hi=10_000_000) or 0,
        "paid_on": f.day("paid_on", "지급일"),
        "note": f.text("note", "노트", 2000),
    }
    if v["post_start"] and v["post_end"] and v["post_end"] < v["post_start"]:
        f.errors["post_end"] = "게시 종료일은 시작일과 같거나 뒤여야 합니다."
    if not v["fee"]:
        v["paid_on"] = None
    f.check()
    _check_brochure(cur, branch_id, v["brochure_id"], f)
    cur.execute("SELECT 1 FROM ankle_breaker.apartment_complexes WHERE id = %s AND branch_id = %s", (v["complex_id"], branch_id))
    if not cur.fetchone():
        f.errors["complex_id"] = "이 지점의 단지를 선택하세요."
    f.check()
    return v


_DIST_COLS = ("brochure_id", "complex_id", "distributed_on", "quantity", "post_start", "post_end", "fee", "paid_on", "note")


def _get_distribution(cur, branch_id, did):
    cur.execute(_DIST_SELECT + " WHERE d.id = %s AND d.branch_id = %s", (did, branch_id))
    row = cur.fetchone()
    if not row:
        raise _not_found("배포 기록")
    return row


def create_distribution(branch_id, data):
    with get_db() as cur:
        v = _distribution_values(cur, branch_id, data)
        cols = (*_DIST_COLS, "branch_id", "created_by")
        cur.execute(
            f"INSERT INTO ankle_breaker.brochure_distributions ({', '.join(cols)}) VALUES ({', '.join(['%s'] * len(cols))}) RETURNING id",
            [v[c] for c in _DIST_COLS] + [branch_id, g.current_user["id"]],
        )
        did = cur.fetchone()["id"]
        finance_service.sync_source(cur, "brochure_post_fee", did)
        return _distribution(_get_distribution(cur, branch_id, did))


def update_distribution(branch_id, did, data):
    with get_db() as cur:
        _get_distribution(cur, branch_id, did)
        v = _distribution_values(cur, branch_id, data)
        cur.execute(
            f"UPDATE ankle_breaker.brochure_distributions SET {', '.join(f'{c} = %s' for c in _DIST_COLS)} WHERE id = %s",
            [v[c] for c in _DIST_COLS] + [did],
        )
        finance_service.sync_source(cur, "brochure_post_fee", did)
        return _distribution(_get_distribution(cur, branch_id, did))


def delete_distribution(branch_id, did):
    with get_db() as cur:
        _get_distribution(cur, branch_id, did)
        finance_service.remove_source(cur, "brochure_post_fee", did)
        cur.execute("DELETE FROM ankle_breaker.brochure_distributions WHERE id = %s", (did,))


# ── 현장 배포 ─────────────────────────────────────────────────────────────

_STREET_SELECT = """
    SELECT s.*, b.title AS brochure_title,
           COALESCE((SELECT array_agg(st.id ORDER BY st.name) FROM ankle_breaker.brochure_street_staff x
                       JOIN ankle_breaker.staff st ON st.id = x.staff_id WHERE x.street_distribution_id = s.id), '{}') AS staff_ids,
           COALESCE((SELECT array_agg(st.name ORDER BY st.name) FROM ankle_breaker.brochure_street_staff x
                       JOIN ankle_breaker.staff st ON st.id = x.staff_id WHERE x.street_distribution_id = s.id), '{}') AS staff_names
      FROM ankle_breaker.brochure_street_distributions s
      JOIN ankle_breaker.brochures b ON b.id = s.brochure_id
"""


def _hm(t):
    return t.strftime("%H:%M") if t else None


def _street(r):
    return {
        "id": r["id"],
        "brochure_id": r["brochure_id"],
        "brochure_title": r["brochure_title"],
        "distributed_on": _d(r["distributed_on"]),
        "start_time": _hm(r["start_time"]),
        "end_time": _hm(r["end_time"]),
        "quantity": r["quantity"],
        "location": r["location"],
        "map_url": r["map_url"],
        "note": r["note"],
        "staff_ids": list(r["staff_ids"]),
        "staff_names": list(r["staff_names"]),
    }


def list_street(branch_id):
    with get_db() as cur:
        cur.execute(_STREET_SELECT + " WHERE s.branch_id = %s ORDER BY s.distributed_on DESC, s.start_time NULLS LAST, s.id DESC", (branch_id,))
        return [_street(r) for r in cur.fetchall()]


def _time(f, key, label):
    v = f.data.get(key)
    if v in (None, ""):
        return None
    try:
        return time.fromisoformat(str(v)[:5])
    except ValueError:
        f.errors[key] = f"{label}이(가) 올바르지 않습니다."
        return None


def _street_values(cur, branch_id, data):
    f = Form(data)
    v = {
        "brochure_id": f.ref("brochure_id", "전단지", required=True),
        "distributed_on": f.day("distributed_on", "날짜", required=True),
        "start_time": _time(f, "start_time", "시작 시각"),
        "end_time": _time(f, "end_time", "종료 시각"),
        "quantity": f.integer("quantity", "부수", lo=1, hi=1_000_000, required=True),
        "location": f.text("location", "장소", 200, required=True),
        "map_url": _url(f, "map_url"),
        "note": f.text("note", "노트", 2000),
    }
    if v["start_time"] and v["end_time"] and v["end_time"] <= v["start_time"]:
        f.errors["end_time"] = "종료 시각은 시작 시각보다 뒤여야 합니다."
    staff = data.get("staff_ids") or []
    if not isinstance(staff, list) or not all(isinstance(i, int) for i in staff):
        f.errors["staff_ids"] = "담당자를 다시 선택하세요."
        staff = []
    if not staff:
        f.errors["staff_ids"] = "담당자를 한 명 이상 선택하세요."
    f.check()
    allowed = {s["id"] for s in staff_service.options(g.academy["id"], branch_id)}
    if not set(staff) <= allowed:
        f.errors["staff_ids"] = "이 지점 스태프만 선택할 수 있습니다."
    _check_brochure(cur, branch_id, v["brochure_id"], f)
    f.check()
    return v, list(dict.fromkeys(staff))


_STREET_COLS = ("brochure_id", "distributed_on", "start_time", "end_time", "quantity", "location", "map_url", "note")


def _get_street(cur, branch_id, sid):
    cur.execute(_STREET_SELECT + " WHERE s.id = %s AND s.branch_id = %s", (sid, branch_id))
    row = cur.fetchone()
    if not row:
        raise _not_found("현장 배포 기록")
    return row


def _save_street_staff(cur, sid, staff_ids):
    cur.execute("DELETE FROM ankle_breaker.brochure_street_staff WHERE street_distribution_id = %s", (sid,))
    for st in staff_ids:
        cur.execute("INSERT INTO ankle_breaker.brochure_street_staff (street_distribution_id, staff_id) VALUES (%s, %s)", (sid, st))


def create_street(branch_id, data):
    with get_db() as cur:
        v, staff = _street_values(cur, branch_id, data)
        cols = (*_STREET_COLS, "branch_id", "created_by")
        cur.execute(
            f"INSERT INTO ankle_breaker.brochure_street_distributions ({', '.join(cols)}) VALUES ({', '.join(['%s'] * len(cols))}) RETURNING id",
            [v[c] for c in _STREET_COLS] + [branch_id, g.current_user["id"]],
        )
        sid = cur.fetchone()["id"]
        _save_street_staff(cur, sid, staff)
        return _street(_get_street(cur, branch_id, sid))


def update_street(branch_id, sid, data):
    with get_db() as cur:
        _get_street(cur, branch_id, sid)
        v, staff = _street_values(cur, branch_id, data)
        cur.execute(
            f"UPDATE ankle_breaker.brochure_street_distributions SET {', '.join(f'{c} = %s' for c in _STREET_COLS)} WHERE id = %s",
            [v[c] for c in _STREET_COLS] + [sid],
        )
        _save_street_staff(cur, sid, staff)
        return _street(_get_street(cur, branch_id, sid))


def delete_street(branch_id, sid):
    with get_db() as cur:
        _get_street(cur, branch_id, sid)
        cur.execute("DELETE FROM ankle_breaker.brochure_street_distributions WHERE id = %s", (sid,))


def brochure_options(branch_id):
    staff = [{"id": s["id"], "name": s["name"], "role": s["role"]} for s in staff_service.options(g.academy["id"], branch_id)]
    return {"staff": staff}


# ── 수입・지출(28) 원천 ──────────────────────────────────────────────────

def _pay_loader(sql, amount_key, date_key, category, describe, counterparty):
    def load(cur, source_id):
        cur.execute(sql, (source_id,))
        r = cur.fetchone()
        if not r:
            return None
        if not r[amount_key] or not r[date_key]:
            return r["branch_id"], None
        return r["branch_id"], {
            "category_code": category,
            "tx_date": r[date_key],
            "amount": r[amount_key],
            "description": describe(r)[:200],
            "counterparty": counterparty(r),
            "created_by": r.get("created_by"),
        }

    return load


_B_SQL = "SELECT * FROM ankle_breaker.banners WHERE id = %s"
_I_SQL = """SELECT i.*, b.title FROM ankle_breaker.banner_installations i
              JOIN ankle_breaker.banners b ON b.id = i.banner_id WHERE i.id = %s"""
_BR_SQL = "SELECT * FROM ankle_breaker.brochures WHERE id = %s"
_D_SQL = """SELECT d.*, c.name AS complex_name, b.title FROM ankle_breaker.brochure_distributions d
              JOIN ankle_breaker.apartment_complexes c ON c.id = d.complex_id
              JOIN ankle_breaker.brochures b ON b.id = d.brochure_id WHERE d.id = %s"""
_vendor = lambda r: r["vendor_name"]  # noqa: E731

for _st, _label, _link, _sql, _amt, _date, _cat, _desc, _cp, _ids in (
    ("banner_deposit", "현수막 제작", "/promotion/banners", _B_SQL, "deposit_amount", "deposit_paid_on", "promo_banner",
     lambda r: f"현수막 제작 선금 · {r['title']}", _vendor, "SELECT id FROM ankle_breaker.banners"),
    ("banner_balance", "현수막 제작", "/promotion/banners", _B_SQL, "balance_amount", "balance_paid_on", "promo_banner",
     lambda r: f"현수막 제작 잔금 · {r['title']}", _vendor, "SELECT id FROM ankle_breaker.banners"),
    ("banner_install_deposit", "현수막 설치", "/promotion/banners", _I_SQL, "deposit_amount", "deposit_paid_on", "promo_banner",
     lambda r: f"현수막 설치 선금 · {r['location']} ({r['title']})", _vendor, "SELECT id FROM ankle_breaker.banner_installations"),
    ("banner_install_balance", "현수막 설치", "/promotion/banners", _I_SQL, "balance_amount", "balance_paid_on", "promo_banner",
     lambda r: f"현수막 설치 잔금 · {r['location']} ({r['title']})", _vendor, "SELECT id FROM ankle_breaker.banner_installations"),
    ("brochure_deposit", "전단지 제작", "/promotion/brochures", _BR_SQL, "deposit_amount", "deposit_paid_on", "promo_brochure",
     lambda r: f"전단지 제작 선금 · {r['title']}", _vendor, "SELECT id FROM ankle_breaker.brochures"),
    ("brochure_balance", "전단지 제작", "/promotion/brochures", _BR_SQL, "balance_amount", "balance_paid_on", "promo_brochure",
     lambda r: f"전단지 제작 잔금 · {r['title']}", _vendor, "SELECT id FROM ankle_breaker.brochures"),
    ("brochure_post_fee", "전단지 단지 게시", "/promotion/brochures", _D_SQL, "fee", "paid_on", "promo_brochure",
     lambda r: f"전단지 게시비 · {r['complex_name']} ({r['title']})", lambda r: r["complex_name"],
     "SELECT id FROM ankle_breaker.brochure_distributions"),
):
    finance_service.register_source(_st, _label, _link, _pay_loader(_sql, _amt, _date, _cat, _desc, _cp), _ids)


# ── 학원일정(29) 원천 ────────────────────────────────────────────────────

def _item(key, kind, title, sub, start, end, link, details, start_time=None, end_time=None, source_type=None, source_id=None):
    return {
        "key": key,
        "kind": kind,
        "title": title,
        "sub": sub,
        "start_date": start.isoformat(),
        "end_date": end.isoformat(),
        "start_time": start_time,
        "end_time": end_time,
        "all_day": start_time is None,
        "source_type": source_type,
        "source_id": source_id,
        "occurrence_date": start.isoformat(),
        "link": link,
        "editable": False,
        "tentative": False,
        "details": details,
    }


_STATE_LABELS = {"scheduled": "설치예정", "installed": "설치중", "overdue": "철거 확인 필요", "removed": "철거・종료"}


def _banner_items(branch_id, start, end, _kinds):
    with get_db() as cur:
        cur.execute(
            _INSTALL_SELECT + """ WHERE i.branch_id = %s AND i.status <> 'cancelled'
                 AND i.installed_on <= %s AND COALESCE(i.removed_on, i.remove_on) >= %s""",
            (branch_id, end, start),
        )
        rows = cur.fetchall()
    out = []
    for r in rows:
        stop = r["removed_on"] or r["remove_on"]
        state = install_state(r)
        details = [
            {"label": "현수막", "value": r["banner_title"]},
            {"label": "장소", "value": r["location"]},
            {"label": "기간", "value": f"{r['installed_on'].isoformat()} ~ {r['remove_on'].isoformat()}"},
            {"label": "상태", "value": _STATE_LABELS[state]},
        ]
        if r["vendor_name"]:
            details.append({"label": "설치업체", "value": r["vendor_name"]})
        out.append(_item(f"banner:{r['id']}", "banner", f"현수막 · {r['location']}", r["banner_title"], r["installed_on"], stop,
                         "/promotion/banners", details, source_type="banner_installation", source_id=r["id"]))
    return out


def _brochure_items(branch_id, start, end, _kinds):
    with get_db() as cur:
        cur.execute(
            _DIST_SELECT + """ WHERE d.branch_id = %s
                 AND COALESCE(d.post_start, d.distributed_on) <= %s AND COALESCE(d.post_end, d.post_start, d.distributed_on) >= %s""",
            (branch_id, end, start),
        )
        dists = cur.fetchall()
        cur.execute(_STREET_SELECT + " WHERE s.branch_id = %s AND s.distributed_on BETWEEN %s AND %s", (branch_id, start, end))
        streets = cur.fetchall()
    out = []
    for r in dists:
        s = r["post_start"] or r["distributed_on"]
        e = r["post_end"] or s
        out.append(_item(f"brochure_post:{r['id']}", "brochure", f"전단지 게시 · {r['complex_name']}", r["brochure_title"], s, e,
                         "/promotion/brochures", [
                             {"label": "전단지", "value": r["brochure_title"]},
                             {"label": "단지", "value": r["complex_name"]},
                             {"label": "부수", "value": f"{r['quantity']:,}부"},
                         ], source_type="brochure_distribution", source_id=r["id"]))
    for r in streets:
        names = ", ".join(r["staff_names"])
        out.append(_item(f"brochure_street:{r['id']}", "brochure", f"현장 배포 · {r['location']}", names or r["brochure_title"],
                         r["distributed_on"], r["distributed_on"], "/promotion/brochures", [
                             {"label": "전단지", "value": r["brochure_title"]},
                             {"label": "장소", "value": r["location"]},
                             {"label": "부수", "value": f"{r['quantity']:,}부"},
                             {"label": "담당자", "value": names or "-"},
                         ], start_time=_hm(r["start_time"]) if r["start_time"] and r["end_time"] else None,
                         end_time=_hm(r["end_time"]) if r["start_time"] and r["end_time"] else None,
                         source_type="brochure_street", source_id=r["id"]))
    return out


schedule_service.register_kind(40, "banner", "현수막 설치 기간", True, _banner_items)
schedule_service.register_kind(45, "brochure", "전단지 게시・배포", True, _brochure_items)

