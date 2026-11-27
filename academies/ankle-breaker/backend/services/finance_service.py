"""수입・지출 공통 모듈 (28_FINANCE.md, 00_COMMON.md §6.1).

- 카테고리: 학원 공통. code가 있는 기본 카테고리는 다른 기능이 자동 등록에 쓴다(지울 수 없고 이름은 바꿀 수 있음).
  비공개 카테고리(인건비 등)의 거래는 원장・개발자만 보고, 합계에서도 다른 사람에게는 빠진다.
- 거래: 수동 등록(이 화면)과 자동 등록(다른 기능). 자동 등록 거래는 이 화면에서 고칠 수 없다.
- 자동 등록 잇기: 원천을 저장한 같은 트랜잭션(cur)에서 sync_source(cur, source_type, source_id)를 부른다.
  SOURCES[source_type]가 원천 행을 읽어 거래 한 행을 만들거나 고치거나(금액・날짜가 없으면) 지운다.
  원천을 지우기 전에는 remove_source(cur, source_type, source_id).
- 미수금: RECEIVABLES의 불러오기 함수가 원천에서 모은다(거래로 등록하지 않음). 수강・대관・대회를 만들 때 더한다.
"""
import csv
import io
from datetime import date, timedelta

from flask import g
from psycopg2 import errors

from handler.db_handler import get_db
from handler.response_handler import ApiError, iso
from services import file_service
from services.menu_service import is_owner
from utils.forms import Form
from utils.clock import today as kst_today

TYPES = {"income": "수입", "expense": "지출"}
METHODS = {"toss": "토스(온라인)", "transfer": "계좌이체", "card": "카드", "cash": "현금"}
STATUSES = {"completed": "완료", "cancelled": "취소"}
MAX_RANGE_DAYS = 366 * 3
PAGE_MAX = 100


def _can_private():
    return is_owner(g.current_user)


# ── 자동 등록 원천 ─────────────────────────────────────────────────────────
# source_type → (원천 이름, 이동 경로, 불러오기(cur, id) → (branch_id, 거래 값 | None) | None)

def _vehicle_insurance(cur, source_id):
    cur.execute(
        """SELECT i.id, i.insurer, i.premium, i.paid_at, v.branch_id, v.model, v.plate_no
             FROM ankle_breaker.vehicle_insurances i JOIN ankle_breaker.vehicles v ON v.id = i.vehicle_id
            WHERE i.id = %s""",
        (source_id,),
    )
    r = cur.fetchone()
    if not r:
        return None
    if not r["premium"] or not r["paid_at"]:
        return r["branch_id"], None
    return r["branch_id"], {
        "category_code": "vehicle_insurance",
        "tx_date": r["paid_at"],
        "amount": r["premium"],
        "description": f"{r['model']} {r['plate_no']} 보험료",
        "counterparty": r["insurer"],
    }


def _vehicle_maintenance(cur, source_id):
    cur.execute(
        """SELECT r.id, r.maintained_on, r.cost, r.created_by, v.branch_id, v.model, v.plate_no, s.name AS shop_name,
                  (SELECT string_agg(mi.name, ', ' ORDER BY mi.sort_order)
                     FROM ankle_breaker.vehicle_maintenance_record_items ri
                     JOIN ankle_breaker.vehicle_maintenance_items mi ON mi.id = ri.item_id
                    WHERE ri.record_id = r.id) AS items
             FROM ankle_breaker.vehicle_maintenance_records r
             JOIN ankle_breaker.vehicles v ON v.id = r.vehicle_id
             LEFT JOIN ankle_breaker.vehicle_shops s ON s.id = r.shop_id
            WHERE r.id = %s""",
        (source_id,),
    )
    r = cur.fetchone()
    if not r:
        return None
    if not r["cost"]:
        return r["branch_id"], None
    desc = f"{r['model']} {r['plate_no']} 정비" + (f" ({r['items']})" if r["items"] else "")
    return r["branch_id"], {
        "category_code": "vehicle_maintenance",
        "tx_date": r["maintained_on"],
        "amount": r["cost"],
        "description": desc[:200],
        "counterparty": r["shop_name"],
        "created_by": r["created_by"],
    }


# source_type → (원천 이름, 이동 경로, 불러오기, 전체 id 조회 SQL(backfill용))
SOURCES = {
    "vehicle_insurance": ("차량 보험", "/vehicle/management", _vehicle_insurance,
                          "SELECT id FROM ankle_breaker.vehicle_insurances"),
    "vehicle_maintenance": ("차량 정비 이력", "/vehicle/management", _vehicle_maintenance,
                            "SELECT id FROM ankle_breaker.vehicle_maintenance_records"),
}


def register_source(source_type, label, link, load, ids_sql):
    """다른 서비스가 자기 원천을 등록한다(모듈을 불러올 때 한 번)."""
    SOURCES[source_type] = (label, link, load, ids_sql)


def _category_id(cur, code):
    cur.execute("SELECT id, type FROM ankle_breaker.finance_categories WHERE code = %s", (code,))
    row = cur.fetchone()
    if not row:
        raise RuntimeError(f"finance category code 없음: {code}")
    return row


def sync_source(cur, source_type, source_id):
    """원천 한 건의 자동 거래를 맞춘다. 원천이 없거나 금액・날짜가 없으면 거래를 지운다."""
    loaded = SOURCES[source_type][2](cur, source_id)
    entry = loaded[1] if loaded else None
    if not entry:
        remove_source(cur, source_type, source_id)
        return None
    branch_id = loaded[0]
    cat = _category_id(cur, entry["category_code"])
    actor = getattr(g, "current_user", None)
    actor_id = actor["id"] if actor else None
    cur.execute(
        """INSERT INTO ankle_breaker.finance_transactions
                  (branch_id, tx_date, type, category_id, description, amount, method, counterparty,
                   source_type, source_id, created_by, updated_by)
           VALUES (%(branch)s, %(tx_date)s, %(type)s, %(cat)s, %(description)s, %(amount)s, %(method)s, %(counterparty)s,
                   %(st)s, %(sid)s, %(created_by)s, %(actor)s)
           ON CONFLICT (source_type, source_id) WHERE source_type IS NOT NULL DO UPDATE
              SET branch_id = EXCLUDED.branch_id, tx_date = EXCLUDED.tx_date, type = EXCLUDED.type,
                  category_id = EXCLUDED.category_id, description = EXCLUDED.description, amount = EXCLUDED.amount,
                  method = EXCLUDED.method, counterparty = EXCLUDED.counterparty, updated_by = EXCLUDED.updated_by
           RETURNING id""",
        {
            "branch": branch_id,
            "tx_date": entry["tx_date"],
            "type": cat["type"],
            "cat": cat["id"],
            "description": entry["description"],
            "amount": entry["amount"],
            "method": entry.get("method"),
            "counterparty": entry.get("counterparty"),
            "st": source_type,
            "sid": source_id,
            "created_by": entry.get("created_by") or actor_id,
            "actor": actor_id,
        },
    )
    return cur.fetchone()["id"]


def remove_source(cur, source_type, source_id):
    cur.execute(
        "DELETE FROM ankle_breaker.finance_transactions WHERE source_type = %s AND source_id = %s",
        (source_type, source_id),
    )


def backfill_sources():
    """기존 원천 기록을 한 번에 거래로 만든다(init-db 뒤 한 번, 다시 돌려도 같다)."""
    with get_db() as cur:
        for source_type, (_label, _link, _load, ids_sql) in list(SOURCES.items()):
            cur.execute(ids_sql)
            for r in cur.fetchall():
                sync_source(cur, source_type, r["id"])
        # 원천이 사라진 자동 거래 정리
        for source_type, (_label, _link, _load, ids_sql) in list(SOURCES.items()):
            cur.execute(
                f"DELETE FROM ankle_breaker.finance_transactions WHERE source_type = %s AND source_id NOT IN ({ids_sql})",
                (source_type,),
            )


# ── 카테고리 ─────────────────────────────────────────────────────────────

def list_categories(include_inactive=True):
    with get_db() as cur:
        cur.execute(
            """SELECT c.id, c.type, c.code, c.name, c.is_private, c.sort_order, c.is_active,
                      (SELECT count(*) FROM ankle_breaker.finance_transactions t WHERE t.category_id = c.id) AS tx_count
                 FROM ankle_breaker.finance_categories c
                WHERE (%s OR c.is_active) AND (%s OR NOT c.is_private)
                ORDER BY c.type DESC, c.sort_order, c.id""",
            (include_inactive, _can_private()),
        )
        return cur.fetchall()


def _category_values(data, creating):
    f = Form(data)
    v = {
        "name": f.text("name", "카테고리 이름", 50, required=True),
        "is_active": f.flag("is_active", True),
        "is_private": f.flag("is_private", False),
    }
    if creating:
        v["type"] = f.choice("type", "구분", tuple(TYPES))
    f.check()
    if v["is_private"] and not _can_private():
        raise ApiError(403, "FORBIDDEN", "비공개 카테고리는 원장만 지정할 수 있습니다.")
    return v


def _dup_name():
    return ApiError(409, "CONFLICT", "이미 있는 카테고리 이름입니다.", {"name": "이미 있는 카테고리 이름입니다."})


def _get_category(cur, category_id):
    cur.execute("SELECT * FROM ankle_breaker.finance_categories WHERE id = %s", (category_id,))
    row = cur.fetchone()
    if not row or (row["is_private"] and not _can_private()):
        raise ApiError(404, "NOT_FOUND", "카테고리를 찾을 수 없습니다.")
    return row


def create_category(data):
    v = _category_values(data, creating=True)
    try:
        with get_db() as cur:
            cur.execute(
                """INSERT INTO ankle_breaker.finance_categories (type, name, is_private, is_active, sort_order)
                   VALUES (%(type)s, %(name)s, %(is_private)s, %(is_active)s,
                           (SELECT COALESCE(max(sort_order), 0) + 1 FROM ankle_breaker.finance_categories WHERE type = %(type)s))""",
                v,
            )
    except errors.UniqueViolation as exc:
        raise _dup_name() from exc
    return list_categories()


def update_category(category_id, data):
    v = _category_values(data, creating=False)
    try:
        with get_db() as cur:
            row = _get_category(cur, category_id)
            if not _can_private():
                v["is_private"] = row["is_private"]
            cur.execute(
                "UPDATE ankle_breaker.finance_categories SET name = %(name)s, is_private = %(is_private)s, is_active = %(is_active)s WHERE id = %(id)s",
                {**v, "id": category_id},
            )
    except errors.UniqueViolation as exc:
        raise _dup_name() from exc
    return list_categories()


def delete_category(category_id):
    with get_db() as cur:
        row = _get_category(cur, category_id)
        if row["code"]:
            raise ApiError(409, "CONFLICT", "기본 카테고리는 지울 수 없습니다. 쓰지 않으면 비활성화하세요.")
        cur.execute("SELECT 1 FROM ankle_breaker.finance_transactions WHERE category_id = %s LIMIT 1", (category_id,))
        if cur.fetchone():
            raise ApiError(409, "CONFLICT", "거래가 있는 카테고리는 지울 수 없습니다. 비활성화하세요.")
        cur.execute("DELETE FROM ankle_breaker.finance_categories WHERE id = %s", (category_id,))
    return list_categories()


def reorder_categories(type_, ids):
    if type_ not in TYPES or not isinstance(ids, list) or not all(isinstance(i, int) for i in ids):
        raise ApiError(400, "VALIDATION_ERROR", "순서를 확인하세요.")
    with get_db() as cur:
        cur.execute("SELECT id FROM ankle_breaker.finance_categories WHERE type = %s", (type_,))
        all_ids = [r["id"] for r in cur.fetchall()]
        # 보이지 않는(비공개) 카테고리는 원래 자리 뒤로
        order = [i for i in ids if i in all_ids] + [i for i in all_ids if i not in ids]
        for n, cid in enumerate(order, 1):
            cur.execute(
                "UPDATE ankle_breaker.finance_categories SET sort_order = %s WHERE id = %s AND sort_order <> %s",
                (n, cid, n),
            )
    return list_categories()


# ── 거래 조회 ─────────────────────────────────────────────────────────────

def branch_ids(scope):
    """scope=all이면 원장・개발자의 전 지점, 아니면 현재 지점"""
    if scope == "all":
        if not is_owner(g.current_user):
            raise ApiError(403, "FORBIDDEN", "전 지점 합산은 원장만 볼 수 있습니다.")
        return [b["id"] for b in g.branches]
    return [g.branch_id]


def _check_range(start, end):
    if start is None or end is None or end < start:
        raise ApiError(400, "VALIDATION_ERROR", "조회 기간을 확인하세요.")
    if (end - start).days > MAX_RANGE_DAYS:
        raise ApiError(400, "VALIDATION_ERROR", "조회 기간은 3년 이내로 하세요.")


def _filters(branches, start, end, f):
    where = ["t.branch_id = ANY(%(branches)s)", "t.tx_date BETWEEN %(start)s AND %(end)s"]
    params = {"branches": branches, "start": start, "end": end}
    if not _can_private():
        where.append("NOT c.is_private")
    if f.get("type") in TYPES:
        where.append("t.type = %(type)s")
        params["type"] = f["type"]
    if f.get("category_id"):
        where.append("t.category_id = %(category_id)s")
        params["category_id"] = f["category_id"]
    if f.get("method") in METHODS:
        where.append("t.method = %(method)s")
        params["method"] = f["method"]
    if f.get("origin") == "auto":
        where.append("t.source_type IS NOT NULL")
    elif f.get("origin") == "manual":
        where.append("t.source_type IS NULL")
    if f.get("status") in STATUSES:
        where.append("t.status = %(status)s")
        params["status"] = f["status"]
    if f.get("q"):
        where.append("(t.description ILIKE %(q)s OR t.counterparty ILIKE %(q)s OR t.memo ILIKE %(q)s)")
        params["q"] = f"%{f['q']}%"
    return " AND ".join(where), params


_TX_FROM = """
      FROM ankle_breaker.finance_transactions t
      JOIN ankle_breaker.finance_categories c ON c.id = t.category_id
      JOIN admin.branches b ON b.id = t.branch_id
      LEFT JOIN ankle_breaker.staff cs ON cs.id = t.created_by
      LEFT JOIN ankle_breaker.files fl ON fl.id = t.file_id
"""
_TX_COLS = """t.*, c.name AS category_name, c.code AS category_code, b.name AS branch_name, cs.name AS created_by_name,
              fl.original_filename AS file_name, fl.content_type AS file_type, fl.size_bytes AS file_size"""


def _serialize_tx(r, head_id=None):
    src = SOURCES.get(r["source_type"]) if r["source_type"] else None
    return {
        "id": r["id"],
        "branch_id": r["branch_id"],
        "branch_name": "본점" if head_id and r["branch_id"] == head_id else r["branch_name"],
        "tx_date": r["tx_date"].isoformat(),
        "type": r["type"],
        "category_id": r["category_id"],
        "category_name": r["category_name"],
        "description": r["description"],
        "amount": r["amount"],
        "method": r["method"],
        "counterparty": r["counterparty"],
        "source_type": r["source_type"],
        "source_id": r["source_id"],
        "source_label": f"{src[0]} #{r['source_id']}" if src else ("자동" if r["source_type"] else None),
        "source_link": src[1] if src else None,
        "auto": r["source_type"] is not None,
        "status": r["status"],
        "memo": r["memo"],
        "file": {"id": r["file_id"], "original_filename": r["file_name"], "content_type": r["file_type"], "size_bytes": r["file_size"]}
        if r["file_id"]
        else None,
        "created_by_name": r["created_by_name"] if r["created_by"] else "시스템",
        "created_at": iso(r["created_at"]),
        "cancelled_at": iso(r["cancelled_at"]),
    }


def _head_id(cur):
    cur.execute("SELECT head_branch_id FROM ankle_breaker.academy_settings LIMIT 1")
    row = cur.fetchone()
    return row["head_branch_id"] if row else None


def list_transactions(branches, start, end, f, page=1, size=20):
    _check_range(start, end)
    size = max(1, min(PAGE_MAX, size))
    page = max(1, page)
    where, params = _filters(branches, start, end, f)
    with get_db() as cur:
        cur.execute(
            f"""SELECT count(*) AS n,
                       COALESCE(sum(t.amount) FILTER (WHERE t.status = 'completed' AND t.type = 'income'), 0) AS income,
                       COALESCE(sum(t.amount) FILTER (WHERE t.status = 'completed' AND t.type = 'expense'), 0) AS expense
                  {_TX_FROM} WHERE {where}""",
            params,
        )
        agg = cur.fetchone()
        head = _head_id(cur)
        cur.execute(
            f"SELECT {_TX_COLS} {_TX_FROM} WHERE {where} ORDER BY t.tx_date DESC, t.id DESC LIMIT %(limit)s OFFSET %(offset)s",
            {**params, "limit": size, "offset": (page - 1) * size},
        )
        items = [_serialize_tx(r, head) for r in cur.fetchall()]
    return {
        "items": items,
        "total": agg["n"],
        "page": page,
        "size": size,
        "totals": {"income": int(agg["income"]), "expense": int(agg["expense"]), "net": int(agg["income"] - agg["expense"])},
    }


def export_csv(branches, start, end, f):
    _check_range(start, end)
    where, params = _filters(branches, start, end, f)
    with get_db() as cur:
        head = _head_id(cur)
        cur.execute(f"SELECT {_TX_COLS} {_TX_FROM} WHERE {where} ORDER BY t.tx_date, t.id", params)
        rows = [_serialize_tx(r, head) for r in cur.fetchall()]
    out = io.StringIO()
    out.write("﻿")  # 엑셀에서 한글이 깨지지 않게
    w = csv.writer(out)
    multi = len(branches) > 1
    w.writerow([*(["지점"] if multi else []), "거래일", "구분", "카테고리", "내용", "금액", "결제 수단", "거래처", "출처", "상태", "등록자", "메모"])
    for r in rows:
        w.writerow([
            *([r["branch_name"]] if multi else []),
            r["tx_date"], TYPES[r["type"]], r["category_name"], r["description"], r["amount"],
            METHODS.get(r["method"], ""), r["counterparty"] or "", r["source_label"] or "수동",
            STATUSES[r["status"]], r["created_by_name"], r["memo"] or "",
        ])
    return out.getvalue()


# ── 요약 ─────────────────────────────────────────────────────────────────

def _month_start(d, back=0):
    y, m = divmod(d.year * 12 + d.month - 1 - back, 12)
    return date(y, m + 1, 1)


def summary(branches, start, end):
    _check_range(start, end)
    priv = "" if _can_private() else " AND NOT c.is_private"
    span = (end - start).days + 1
    prev_start, prev_end = start - timedelta(days=span), start - timedelta(days=1)
    m_start = _month_start(end, 11)
    with get_db() as cur:
        def totals(a, b):
            cur.execute(
                f"""SELECT COALESCE(sum(t.amount) FILTER (WHERE t.type = 'income'), 0) AS income,
                           COALESCE(sum(t.amount) FILTER (WHERE t.type = 'expense'), 0) AS expense
                      FROM ankle_breaker.finance_transactions t JOIN ankle_breaker.finance_categories c ON c.id = t.category_id
                     WHERE t.status = 'completed' AND t.branch_id = ANY(%s) AND t.tx_date BETWEEN %s AND %s{priv}""",
                (branches, a, b),
            )
            r = cur.fetchone()
            return {"income": int(r["income"]), "expense": int(r["expense"]), "net": int(r["income"] - r["expense"])}

        cur_t, prev_t = totals(start, end), totals(prev_start, prev_end)
        cur.execute(
            f"""SELECT date_trunc('month', t.tx_date)::date AS month, t.type, sum(t.amount) AS amount
                  FROM ankle_breaker.finance_transactions t JOIN ankle_breaker.finance_categories c ON c.id = t.category_id
                 WHERE t.status = 'completed' AND t.branch_id = ANY(%s) AND t.tx_date >= %s
                   AND t.tx_date < %s{priv}
                 GROUP BY 1, 2""",
            (branches, m_start, _month_start(end, -1)),
        )
        by_month = {(r["month"], r["type"]): int(r["amount"]) for r in cur.fetchall()}
        monthly = []
        for i in range(11, -1, -1):
            m = _month_start(end, i)
            inc, exp = by_month.get((m, "income"), 0), by_month.get((m, "expense"), 0)
            monthly.append({"month": m.strftime("%Y-%m"), "income": inc, "expense": exp, "net": inc - exp})
        cur.execute(
            f"""SELECT c.id, c.name, t.type, sum(t.amount) AS amount
                  FROM ankle_breaker.finance_transactions t JOIN ankle_breaker.finance_categories c ON c.id = t.category_id
                 WHERE t.status = 'completed' AND t.branch_id = ANY(%s) AND t.tx_date BETWEEN %s AND %s{priv}
                 GROUP BY c.id, c.name, t.type ORDER BY amount DESC""",
            (branches, start, end),
        )
        by_category = {"income": [], "expense": []}
        for r in cur.fetchall():
            by_category[r["type"]].append({"category_id": r["id"], "name": r["name"], "amount": int(r["amount"])})
        by_branch = []
        if len(branches) > 1:
            head = _head_id(cur)
            cur.execute(
                f"""SELECT b.id, b.name,
                           COALESCE(sum(t.amount) FILTER (WHERE t.type = 'income'), 0) AS income,
                           COALESCE(sum(t.amount) FILTER (WHERE t.type = 'expense'), 0) AS expense
                      FROM admin.branches b
                      LEFT JOIN ankle_breaker.finance_transactions t
                             ON t.branch_id = b.id AND t.status = 'completed' AND t.tx_date BETWEEN %s AND %s
                            AND (%s OR t.category_id NOT IN (SELECT id FROM ankle_breaker.finance_categories WHERE is_private))
                     WHERE b.id = ANY(%s)
                     GROUP BY b.id, b.name ORDER BY (b.id = %s) DESC, b.id""",
                (start, end, _can_private(), branches, head),
            )
            by_branch = [
                {"branch_id": r["id"], "name": "본점" if r["id"] == head else r["name"],
                 "income": int(r["income"]), "expense": int(r["expense"]), "net": int(r["income"] - r["expense"])}
                for r in cur.fetchall()
            ]
    rec = receivables(branches)
    return {
        **cur_t,
        "previous": prev_t,
        "previous_range": {"from": prev_start.isoformat(), "to": prev_end.isoformat()},
        "receivable": {"amount": rec["total"], "count": len(rec["items"])},
        "monthly": monthly,
        "by_category": by_category,
        "by_branch": by_branch,
    }


# ── 미수금 ───────────────────────────────────────────────────────────────
# 불러오기(branch_ids) → [{key, source, target, description, amount, base_date, base_label, link}]
# 수강 등록(19)・대관 잔금(10)・대회 참가비(12)를 만들 때 더한다.
RECEIVABLES = ()


def receivables(branches):
    items = []
    for load in RECEIVABLES:
        items.extend(load(branches))
    today = kst_today()
    for it in items:
        it["days"] = max(0, (today - date.fromisoformat(it["base_date"])).days)
    items.sort(key=lambda it: it["base_date"])
    return {"items": items, "total": sum(it["amount"] for it in items)}


# ── 수동 거래 ─────────────────────────────────────────────────────────────

def _tx_values(data, branch_id):
    f = Form(data)
    v = {
        "tx_date": f.day("tx_date", "거래일", required=True),
        "type": f.choice("type", "구분", tuple(TYPES)),
        "category_id": f.ref("category_id", "카테고리", required=True),
        "description": f.text("description", "내용", 200, required=True),
        "amount": f.integer("amount", "금액", lo=1, hi=10_000_000_000, required=True),
        "method": f.choice("method", "결제 수단", tuple(METHODS)),
        "counterparty": f.text("counterparty", "거래처", 100),
        "memo": f.text("memo", "메모", 2000),
    }
    f.check()
    with get_db() as cur:
        cur.execute("SELECT type, is_active, is_private FROM ankle_breaker.finance_categories WHERE id = %s", (v["category_id"],))
        cat = cur.fetchone()
    if not cat or (cat["is_private"] and not _can_private()):
        f.errors["category_id"] = "카테고리를 다시 선택하세요."
    elif cat["type"] != v["type"]:
        f.errors["category_id"] = f"{TYPES[v['type']]} 카테고리를 선택하세요."
    f.check()
    v["file_id"] = file_service.check_attachable(data.get("file_id"), "finance_receipt", branch_id)
    return v, cat


def _get_tx(cur, branch_id, tx_id, lock=False):
    cur.execute(
        f"SELECT {_TX_COLS} {_TX_FROM} WHERE t.id = %s AND t.branch_id = %s" + (" FOR UPDATE OF t" if lock else ""),
        (tx_id, branch_id),
    )
    row = cur.fetchone()
    if not row or (not _can_private() and _is_private_category(cur, row["category_id"])):
        raise ApiError(404, "NOT_FOUND", "거래를 찾을 수 없습니다.")
    return row


def _is_private_category(cur, category_id):
    cur.execute("SELECT is_private FROM ankle_breaker.finance_categories WHERE id = %s", (category_id,))
    return cur.fetchone()["is_private"]


def get_transaction(branch_id, tx_id):
    with get_db() as cur:
        row = _get_tx(cur, branch_id, tx_id)
        return _serialize_tx(row, _head_id(cur))


def create_transaction(branch_id, data):
    v, cat = _tx_values(data, branch_id)
    if not cat["is_active"]:
        raise ApiError(400, "VALIDATION_ERROR", "입력값을 확인하세요.", {"category_id": "비활성 카테고리입니다."})
    with get_db() as cur:
        cur.execute(
            """INSERT INTO ankle_breaker.finance_transactions
                      (branch_id, tx_date, type, category_id, description, amount, method, counterparty, memo, file_id,
                       created_by, updated_by)
               VALUES (%(branch)s, %(tx_date)s, %(type)s, %(category_id)s, %(description)s, %(amount)s, %(method)s,
                       %(counterparty)s, %(memo)s, %(file_id)s, %(actor)s, %(actor)s) RETURNING id""",
            {**v, "branch": branch_id, "actor": g.current_user["id"]},
        )
        new_id = cur.fetchone()["id"]
    return get_transaction(branch_id, new_id)


def _manual_only(row):
    if row["source_type"]:
        raise ApiError(409, "CONFLICT", "자동 등록 거래는 원래 화면에서 고치세요.")
    if row["status"] == "cancelled":
        raise ApiError(409, "CONFLICT", "취소한 거래는 고칠 수 없습니다.")


def update_transaction(branch_id, tx_id, data):
    v, cat = _tx_values(data, branch_id)
    with get_db() as cur:
        row = _get_tx(cur, branch_id, tx_id, lock=True)
        _manual_only(row)
        if not cat["is_active"] and v["category_id"] != row["category_id"]:
            raise ApiError(400, "VALIDATION_ERROR", "입력값을 확인하세요.", {"category_id": "비활성 카테고리입니다."})
        cur.execute(
            """UPDATE ankle_breaker.finance_transactions
                  SET tx_date = %(tx_date)s, type = %(type)s, category_id = %(category_id)s, description = %(description)s,
                      amount = %(amount)s, method = %(method)s, counterparty = %(counterparty)s, memo = %(memo)s,
                      file_id = %(file_id)s, updated_by = %(actor)s
                WHERE id = %(id)s""",
            {**v, "id": tx_id, "actor": g.current_user["id"]},
        )
    return get_transaction(branch_id, tx_id)


def cancel_transaction(branch_id, tx_id):
    """잘못 등록한 수동 거래 취소(지우지 않음). 합계에서 빠진다."""
    with get_db() as cur:
        row = _get_tx(cur, branch_id, tx_id, lock=True)
        _manual_only(row)
        cur.execute(
            """UPDATE ankle_breaker.finance_transactions
                  SET status = 'cancelled', cancelled_at = now(), cancelled_by = %s, updated_by = %s WHERE id = %s""",
            (g.current_user["id"], g.current_user["id"], tx_id),
        )
    return get_transaction(branch_id, tx_id)


def options():
    return {
        "types": [{"value": k, "label": v} for k, v in TYPES.items()],
        "methods": [{"value": k, "label": v} for k, v in METHODS.items()],
        "statuses": [{"value": k, "label": v} for k, v in STATUSES.items()],
        "can_private": _can_private(),
        "can_all_branches": is_owner(g.current_user),
    }
