"""유니폼・백넘버 관리(18_UNIFORM.md). 지점별.

- 신청(행 1개 = 1벌): 입금전 → 입금확인 → (주문대기) → 주문완료 → 입고완료 → 전달완료. 취소는 주문 전까지.
- 입금은 수동 확인(금액 입력) → 수입(유니폼 판매). 입금 후 취소는 환불액 → 지출(유니폼 환불).
- 업체 주문(묶음): 만들면 신청이 주문완료, 입고일을 넣으면 입고완료 + 수령 안내, 결제일을 넣으면 지출(유니폼 매입).
- 되돌리기는 원장・매니저만, 사유를 남긴다.
- 등번호: 0~99, "00"은 0번과 같은 번호(레터링만 다름). 지점・출생 연도 기준으로 사용 현황을 본다.
"""
from flask import g

from handler.db_handler import get_db
from handler.response_handler import ApiError, iso
from services import finance_service, member_service
from services.enrollment_service import is_manager
from utils.clock import today as kst_today
from utils.forms import Form

ITEMS = {"set": "세트", "top": "상의", "bottom": "하의"}
SIZES = ("5S", "4S", "3S", "2S", "S", "M", "L", "XL", "2XL", "3XL", "4XL", "5XL")
STATUSES = {"unpaid": "입금전", "paid": "입금확인", "waiting_order": "주문대기", "ordered": "주문완료",
            "arrived": "입고완료", "delivered": "전달완료", "cancelled": "취소"}
FLOW = ("unpaid", "paid", "waiting_order", "ordered", "arrived", "delivered")
METHODS = ("toss", "transfer", "card", "cash")
VENDOR_METHODS = ("transfer", "card", "cash")
# 등번호를 쓰고 있는 것으로 보는 상태: 신청 중(예약) + 전달완료(사용)
RESERVED = ("unpaid", "paid", "waiting_order", "ordered", "arrived")
PAGE_SIZE = 20
SOURCE = "uniform"


def _actor():
    u = getattr(g, "current_user", None)
    return u["id"] if u else None


def _d(v):
    return v.isoformat() if v else None


def _err(field, msg):
    raise ApiError(400, "VALIDATION_ERROR", "입력값을 확인하세요.", {field: msg})


def _not_future(day, field):
    if day and day > kst_today():
        _err(field, "오늘 이후 날짜는 입력할 수 없습니다.")


def item_label(r):
    return f"{r['uniform_type']} {ITEMS[r['item']]}"


def lettering(r):
    """유니폼에 찍히는 등번호 글자"""
    if r["back_number"] is None:
        return None
    return r["back_number_lettering"] or str(r["back_number"])


# ── 설정 ────────────────────────────────────────────────────────────────

def _products(cur, branch_id, active_only=False):
    cur.execute(
        "SELECT * FROM ankle_breaker.uniform_products WHERE branch_id = %s" + (" AND is_active" if active_only else "")
        + " ORDER BY sort_order, id",
        (branch_id,),
    )
    return cur.fetchall()


def _types(rows):
    """상품 행을 타입별로 묶는다: [{type, is_active, items: {set: {...}, ...}}]"""
    out = {}
    for p in rows:
        t = out.setdefault(p["uniform_type"], {"uniform_type": p["uniform_type"], "is_active": False, "items": {}})
        t["items"][p["item"]] = {"id": p["id"], "sale_price": p["sale_price"], "cost_price": p["cost_price"], "is_active": p["is_active"]}
        t["is_active"] = t["is_active"] or p["is_active"]
    return list(out.values())


def settings(branch_id):
    with get_db() as cur:
        types = _types(_products(cur, branch_id))
        cur.execute("SELECT * FROM ankle_breaker.uniform_vendors WHERE branch_id = %s ORDER BY is_active DESC, name, id", (branch_id,))
        vendors = [{"id": v["id"], "name": v["name"], "phone": v["phone"], "note": v["note"], "is_active": v["is_active"]} for v in cur.fetchall()]
        cur.execute("SELECT pickup_note FROM ankle_breaker.uniform_settings WHERE branch_id = %s", (branch_id,))
        s = cur.fetchone()
    return {"types": types, "vendors": vendors, "pickup_note": s["pickup_note"] if s else None,
            "items": ITEMS, "sizes": SIZES, "statuses": STATUSES}


def save_type(branch_id, data, current=None):
    """타입 하나(품목 3개의 판매가・원가・사용 여부)를 저장한다. current가 있으면 이름 변경."""
    f = Form(data)
    name = f.text("uniform_type", "유니폼 타입", 30, required=True)
    items = data.get("items") if isinstance(data.get("items"), dict) else {}
    vals = {}
    for code, label in ITEMS.items():
        it = items.get(code) if isinstance(items.get(code), dict) else {}
        sf = Form(it)
        sale = sf.integer("sale_price", f"{label} 판매가", lo=0, hi=10_000_000)
        cost = sf.integer("cost_price", f"{label} 원가", lo=0, hi=10_000_000)
        for k, msg in sf.errors.items():
            f.errors[f"{code}.{k}"] = msg
        vals[code] = (sale or 0, cost or 0, bool(it.get("is_active", True)))
    f.check()
    if not any(v[2] for v in vals.values()):
        _err("items", "품목을 하나 이상 사용하세요.")
    with get_db() as cur:
        cur.execute("SELECT uniform_type FROM ankle_breaker.uniform_products WHERE branch_id = %s GROUP BY 1", (branch_id,))
        existing = {r["uniform_type"] for r in cur.fetchall()}
        if current is not None and current not in existing:
            raise ApiError(404, "NOT_FOUND", "유니폼 타입을 찾을 수 없습니다.")
        if name != current and name in existing:
            _err("uniform_type", "같은 이름의 타입이 있습니다.")
        if current is not None and name != current:
            cur.execute("UPDATE ankle_breaker.uniform_products SET uniform_type = %s WHERE branch_id = %s AND uniform_type = %s",
                        (name, branch_id, current))
        cur.execute("SELECT COALESCE(max(sort_order), 0) AS m FROM ankle_breaker.uniform_products WHERE branch_id = %s", (branch_id,))
        base = (cur.fetchone()["m"] // 10 + 1) * 10
        for i, (code, (sale, cost, active)) in enumerate(vals.items(), start=1):
            cur.execute(
                """INSERT INTO ankle_breaker.uniform_products (branch_id, uniform_type, item, sale_price, cost_price, is_active, sort_order)
                   VALUES (%s, %s, %s, %s, %s, %s, %s)
                   ON CONFLICT (branch_id, uniform_type, item) DO UPDATE
                      SET sale_price = EXCLUDED.sale_price, cost_price = EXCLUDED.cost_price, is_active = EXCLUDED.is_active""",
                (branch_id, name, code, sale, cost, active, base + i),
            )
    return settings(branch_id)


def delete_type(branch_id, name):
    with get_db() as cur:
        cur.execute(
            """SELECT 1 FROM ankle_breaker.uniform_requests r JOIN ankle_breaker.uniform_products p ON p.id = r.product_id
                WHERE p.branch_id = %s AND p.uniform_type = %s LIMIT 1""",
            (branch_id, name),
        )
        if cur.fetchone():
            raise ApiError(409, "CONFLICT", "신청 내역이 있는 타입은 지울 수 없습니다. 사용 안 함으로 바꾸세요.")
        cur.execute("DELETE FROM ankle_breaker.uniform_products WHERE branch_id = %s AND uniform_type = %s", (branch_id, name))
        if not cur.rowcount:
            raise ApiError(404, "NOT_FOUND", "유니폼 타입을 찾을 수 없습니다.")
    return settings(branch_id)


def save_pickup_note(branch_id, data):
    f = Form(data)
    note = f.text("pickup_note", "수령 방법", 200)
    f.check()
    with get_db() as cur:
        cur.execute(
            """INSERT INTO ankle_breaker.uniform_settings (branch_id, pickup_note) VALUES (%s, %s)
               ON CONFLICT (branch_id) DO UPDATE SET pickup_note = EXCLUDED.pickup_note, updated_at = now()""",
            (branch_id, note),
        )
    return settings(branch_id)


def _vendor_values(data):
    f = Form(data)
    v = {"name": f.text("name", "업체명", 50, required=True), "phone": f.phone("phone"),
         "note": f.text("note", "주문 방법 메모", 2000), "is_active": f.flag("is_active", True)}
    f.check()
    return v


def save_vendor(branch_id, data, vid=None):
    v = _vendor_values(data)
    with get_db() as cur:
        if vid is None:
            cur.execute("INSERT INTO ankle_breaker.uniform_vendors (branch_id, name, phone, note, is_active) VALUES (%s, %s, %s, %s, %s)",
                        (branch_id, v["name"], v["phone"], v["note"], v["is_active"]))
        else:
            cur.execute("UPDATE ankle_breaker.uniform_vendors SET name = %s, phone = %s, note = %s, is_active = %s WHERE id = %s AND branch_id = %s",
                        (v["name"], v["phone"], v["note"], v["is_active"], vid, branch_id))
            if not cur.rowcount:
                raise ApiError(404, "NOT_FOUND", "업체를 찾을 수 없습니다.")
    return settings(branch_id)


def delete_vendor(branch_id, vid):
    with get_db() as cur:
        cur.execute("SELECT 1 FROM ankle_breaker.uniform_vendor_orders WHERE vendor_id = %s LIMIT 1", (vid,))
        if cur.fetchone():
            raise ApiError(409, "CONFLICT", "주문 내역이 있는 업체는 지울 수 없습니다. 사용 안 함으로 바꾸세요.")
        cur.execute("DELETE FROM ankle_breaker.uniform_vendors WHERE id = %s AND branch_id = %s", (vid, branch_id))
        if not cur.rowcount:
            raise ApiError(404, "NOT_FOUND", "업체를 찾을 수 없습니다.")
    return settings(branch_id)


# ── 신청 ────────────────────────────────────────────────────────────────

_SELECT = """
SELECT r.*, m.name AS member_name, m.birth_date, m.phone AS member_phone, gd.phone AS guardian_phone,
       vo.ordered_on, vo.arrived_on, vo.expected_on, v.name AS vendor_name
  FROM ankle_breaker.uniform_requests r
  JOIN ankle_breaker.members m ON m.id = r.member_id
  LEFT JOIN ankle_breaker.member_guardians gd ON gd.member_id = m.id AND gd.is_primary
  LEFT JOIN ankle_breaker.uniform_vendor_orders vo ON vo.id = r.vendor_order_id
  LEFT JOIN ankle_breaker.uniform_vendors v ON v.id = vo.vendor_id
"""


def _row(r):
    return {
        "id": r["id"], "requested_at": iso(r["requested_at"]), "member_id": r["member_id"], "member_name": r["member_name"],
        "birth_year": r["birth_date"].year if r["birth_date"] else None,
        "phone": r["guardian_phone"] or r["member_phone"], "guardian_phone": r["guardian_phone"], "member_phone": r["member_phone"],
        "product_id": r["product_id"], "uniform_type": r["uniform_type"], "item": r["item"], "label": item_label(r),
        "top_size": r["top_size"], "bottom_size": r["bottom_size"],
        "back_number": r["back_number"], "back_number_lettering": r["back_number_lettering"], "lettering": lettering(r),
        "marking_name": r["marking_name"], "sale_price": r["sale_price"], "cost_price": r["cost_price"],
        "paid_amount": r["paid_amount"], "paid_on": _d(r["paid_on"]), "payment_method": r["payment_method"],
        "status": r["status"], "vendor_order_id": r["vendor_order_id"], "vendor_name": r["vendor_name"],
        "ordered_on": _d(r["ordered_on"]), "expected_on": _d(r["expected_on"]), "arrived_on": _d(r["arrived_on"]),
        "delivered_on": _d(r["delivered_on"]), "cancelled_reason": r["cancelled_reason"],
        "refund_amount": r["refund_amount"], "refunded_on": _d(r["refunded_on"]), "refund_method": r["refund_method"],
        "note": r["note"],
    }


def _get(cur, branch_id, rid, lock=False):
    cur.execute(_SELECT + " WHERE r.id = %s AND r.branch_id = %s" + (" FOR UPDATE OF r" if lock else ""), (rid, branch_id))
    r = cur.fetchone()
    if not r:
        raise ApiError(404, "NOT_FOUND", "유니폼 신청을 찾을 수 없습니다.")
    return r


def _log(cur, rid, frm, to, reason=None):
    cur.execute("INSERT INTO ankle_breaker.uniform_request_logs (request_id, from_status, to_status, reason, created_by) VALUES (%s, %s, %s, %s, %s)",
                (rid, frm, to, reason, _actor()))


def _set_status(cur, r, to, reason=None, **cols):
    sets = ", ".join(["status = %s"] + [f"{k} = %s" for k in cols])
    cur.execute(f"UPDATE ankle_breaker.uniform_requests SET {sets} WHERE id = %s", (to, *cols.values(), r["id"]))
    _log(cur, r["id"], r["status"], to, reason)


def list_requests(branch_id, status=None, uniform_type=None, q=None, page=1):
    q = (q or "").strip()
    where = ["r.branch_id = %(b)s"]
    params = {"b": branch_id, "q": f"%{q}%", "qu": f"%{q.upper()}%"}
    if uniform_type:
        where.append("r.uniform_type = %(t)s")
        params["t"] = uniform_type
    if q:
        where.append("(m.name ILIKE %(q)s OR r.marking_name LIKE %(qu)s)")
    base = " AND ".join(where)
    with get_db() as cur:
        cur.execute(f"SELECT r.status, count(*) AS n FROM ankle_breaker.uniform_requests r JOIN ankle_breaker.members m ON m.id = r.member_id WHERE {base} GROUP BY 1", params)
        counts = {s: 0 for s in STATUSES}
        for c in cur.fetchall():
            counts[c["status"]] = c["n"]
        counts["all"] = sum(counts.values())
        if status in STATUSES:
            base += " AND r.status = %(s)s"
            params["s"] = status
        cur.execute(f"SELECT count(*) AS n FROM ankle_breaker.uniform_requests r JOIN ankle_breaker.members m ON m.id = r.member_id WHERE {base}", params)
        total = cur.fetchone()["n"]
        params.update(lim=PAGE_SIZE, off=(max(1, page) - 1) * PAGE_SIZE)
        cur.execute(_SELECT + f" WHERE {base} ORDER BY r.requested_at DESC, r.id DESC LIMIT %(lim)s OFFSET %(off)s", params)
        items = [_row(r) for r in cur.fetchall()]
    return {"items": items, "total": total, "page": max(1, page), "page_size": PAGE_SIZE, "counts": counts}


def get_request(branch_id, rid):
    with get_db() as cur:
        r = _get(cur, branch_id, rid)
        cur.execute(
            """SELECT l.*, s.name AS staff_name FROM ankle_breaker.uniform_request_logs l
                 LEFT JOIN ankle_breaker.staff s ON s.id = l.created_by WHERE l.request_id = %s ORDER BY l.id""",
            (rid,),
        )
        logs = [{"from_status": x["from_status"], "to_status": x["to_status"], "reason": x["reason"], "staff_name": x["staff_name"],
                 "created_at": iso(x["created_at"])} for x in cur.fetchall()]
    return {**_row(r), "logs": logs, "can_revert": is_manager(branch_id)}


def _request_values(cur, branch_id, data):
    f = Form(data)
    v = {
        "member_id": f.ref("member_id", "멤버", required=True),
        "product_id": f.ref("product_id", "유니폼", required=True),
        "top_size": f.text("top_size", "상의 사이즈", 5),
        "bottom_size": f.text("bottom_size", "하의 사이즈", 5),
        "back_number": f.integer("back_number", "등번호", lo=0, hi=99),
        "back_number_lettering": f.text("back_number_lettering", "레터링", 2),
        "marking_name": f.text("marking_name", "이름(마킹)", 12),
        "note": f.text("note", "메모", 2000),
    }
    f.check()
    cur.execute("SELECT id FROM ankle_breaker.members WHERE id = %s AND branch_id = %s", (v["member_id"], branch_id))
    if not cur.fetchone():
        _err("member_id", "멤버를 다시 선택하세요.")
    cur.execute("SELECT * FROM ankle_breaker.uniform_products WHERE id = %s AND branch_id = %s", (v["product_id"], branch_id))
    p = cur.fetchone()
    if not p:
        _err("product_id", "유니폼을 다시 선택하세요.")
    errors = {}
    need_top, need_bottom = p["item"] in ("set", "top"), p["item"] in ("set", "bottom")
    for key, need, label in (("top_size", need_top, "상의"), ("bottom_size", need_bottom, "하의")):
        if not need:
            v[key] = None
        elif not v[key]:
            errors[key] = f"{label} 사이즈를 선택하세요."
        elif v[key] not in SIZES:
            errors[key] = "사이즈를 다시 선택하세요."
    if v["marking_name"]:
        v["marking_name"] = v["marking_name"].upper()
        if not all("A" <= c <= "Z" or c == " " for c in v["marking_name"]):
            errors["marking_name"] = "영문 대문자로 입력하세요."
    if v["back_number"] is None:
        v["back_number_lettering"] = None
    elif v["back_number"] == 0:
        if v["back_number_lettering"] not in (None, "0", "00"):
            errors["back_number_lettering"] = "0번은 레터링을 0 또는 00으로 고르세요."
        v["back_number_lettering"] = v["back_number_lettering"] or "0"
    else:
        v["back_number_lettering"] = None
    if errors:
        raise ApiError(400, "VALIDATION_ERROR", "입력값을 확인하세요.", errors)
    return v, p


def create_request(branch_id, data):
    with get_db() as cur:
        v, p = _request_values(cur, branch_id, data)
        if not p["is_active"]:
            _err("product_id", "사용하지 않는 유니폼입니다.")
        cur.execute(
            """INSERT INTO ankle_breaker.uniform_requests
                      (branch_id, member_id, product_id, uniform_type, item, top_size, bottom_size, back_number, back_number_lettering,
                       marking_name, sale_price, cost_price, note, created_by)
               VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s) RETURNING id""",
            (branch_id, v["member_id"], p["id"], p["uniform_type"], p["item"], v["top_size"], v["bottom_size"], v["back_number"],
             v["back_number_lettering"], v["marking_name"], p["sale_price"], p["cost_price"], v["note"], _actor()),
        )
        rid = cur.fetchone()["id"]
        _log(cur, rid, None, "unpaid")
        r = _get(cur, branch_id, rid)
    sent = None
    if data.get("send_payment_message"):
        sent = _payment_message(branch_id, rid, automatic=False, soft=True)
    return {**_row(r), "sent": sent}


def update_request(branch_id, rid, data):
    """주문 전까지 내용을 고친다. 판매가는 입금 전에만 바꿀 수 있다."""
    with get_db() as cur:
        r = _get(cur, branch_id, rid, lock=True)
        if r["status"] not in ("unpaid", "paid", "waiting_order"):
            raise ApiError(409, "CONFLICT", "업체에 주문한 뒤에는 고칠 수 없습니다.")
        v, p = _request_values(cur, branch_id, data)
        if v["member_id"] != r["member_id"] and r["status"] != "unpaid":
            _err("member_id", "입금한 뒤에는 멤버를 바꿀 수 없습니다.")
        f = Form(data)
        sale = f.integer("sale_price", "판매가", lo=0, hi=10_000_000)
        f.check()
        if r["status"] != "unpaid":
            sale = r["sale_price"]  # 입금한 뒤에는 판매가를 바꾸지 않는다
        elif sale is None:
            sale = r["sale_price"] if p["id"] == r["product_id"] else p["sale_price"]
        cost = r["cost_price"] if p["id"] == r["product_id"] else p["cost_price"]
        cur.execute(
            """UPDATE ankle_breaker.uniform_requests
                  SET member_id = %s, product_id = %s, uniform_type = %s, item = %s, top_size = %s, bottom_size = %s, back_number = %s,
                      back_number_lettering = %s, marking_name = %s, sale_price = %s, cost_price = %s, note = %s
                WHERE id = %s""",
            (v["member_id"], p["id"], p["uniform_type"], p["item"], v["top_size"], v["bottom_size"], v["back_number"],
             v["back_number_lettering"], v["marking_name"], sale, cost, v["note"], rid),
        )
        if r["status"] != "unpaid":
            finance_service.sync_source(cur, "uniform_payment", rid)
        return _row(_get(cur, branch_id, rid))


def delete_request(branch_id, rid):
    """입금 전 신청만 지운다(잘못 넣은 경우). 그 밖에는 취소한다."""
    with get_db() as cur:
        r = _get(cur, branch_id, rid, lock=True)
        if r["status"] != "unpaid":
            raise ApiError(409, "CONFLICT", "입금 전 신청만 지울 수 있습니다. 입금했으면 취소하세요.")
        cur.execute("DELETE FROM ankle_breaker.uniform_requests WHERE id = %s", (rid,))
    return {"id": rid}


# ── 메시지 ──

def _member(cur, branch_id, r):
    return member_service.get_member_row(cur, branch_id, r["member_id"])


def _payment_message(branch_id, rid, automatic, soft):
    with get_db() as cur:
        r = _get(cur, branch_id, rid)
        m = _member(cur, branch_id, r)
    return member_service.notify(branch_id, m, "UNIFORM_PAYMENT_REQUEST",
                                 {"품목": item_label(r), "금액": f"{r['sale_price']:,}원", "결제링크": ""},
                                 automatic=automatic, soft=soft, source=(SOURCE, rid))


def payment_message(branch_id, rid):
    with get_db() as cur:
        r = _get(cur, branch_id, rid)
    if r["status"] != "unpaid":
        raise ApiError(409, "CONFLICT", "입금 전 신청에만 입금 안내를 보낼 수 있습니다.")
    return _payment_message(branch_id, rid, automatic=False, soft=False)


def _pickup_note(cur, branch_id):
    cur.execute("SELECT pickup_note FROM ankle_breaker.uniform_settings WHERE branch_id = %s", (branch_id,))
    s = cur.fetchone()
    return (s and s["pickup_note"]) or "학원 데스크에서 받아 가세요."


def _notify_arrived(branch_id, rids):
    """입고 안내(자동, 실패해도 저장은 그대로)"""
    results = []
    for rid in rids:
        with get_db() as cur:
            r = _get(cur, branch_id, rid)
            m = _member(cur, branch_id, r)
            note = _pickup_note(cur, branch_id)
        results.append(member_service.notify(branch_id, m, "UNIFORM_ARRIVED", {"수령방법": note, "품목": item_label(r)},
                                             automatic=True, soft=True, source=(SOURCE, rid)))
    errors = [x["error"] for x in results if x and x.get("error")]
    return {"count": sum((x or {}).get("count", 0) for x in results), "error": errors[0] if errors else None}


# ── 입금・취소 ──

def confirm_payment(branch_id, rid, data):
    f = Form(data)
    amount = f.integer("paid_amount", "입금액", lo=0, hi=10_000_000, required=True)
    paid_on = f.day("paid_on", "입금일", required=True)
    method = f.choice("payment_method", "입금 방법", METHODS)
    f.check()
    _not_future(paid_on, "paid_on")
    with get_db() as cur:
        r = _get(cur, branch_id, rid, lock=True)
        if r["status"] != "unpaid":
            raise ApiError(409, "CONFLICT", "입금 전 신청만 입금을 확인할 수 있습니다.")
        _set_status(cur, r, "paid", paid_amount=amount, paid_on=paid_on, payment_method=method)
        finance_service.sync_source(cur, "uniform_payment", rid)
        m = _member(cur, branch_id, r)
    sent = member_service.notify(branch_id, m, "UNIFORM_PAID", {"품목": item_label(r), "금액": f"{amount:,}원"},
                                 automatic=True, soft=True, source=(SOURCE, rid))
    return {"id": rid, "sent": sent}


def cancel_request(branch_id, rid, data):
    """주문 전 취소. 입금했으면 환불액(기본 입금액)을 지출로 등록한다."""
    f = Form(data)
    reason = f.text("reason", "취소 사유", 255, required=True)
    with get_db() as cur:
        r = _get(cur, branch_id, rid, lock=True)
        if r["status"] not in ("unpaid", "paid", "waiting_order"):
            raise ApiError(409, "CONFLICT", "업체에 주문한 뒤에는 취소할 수 없습니다.")
        cols = {"cancelled_reason": reason}
        if r["status"] != "unpaid":
            amount = f.integer("refund_amount", "환불액", lo=0, hi=r["paid_amount"], required=True)
            refunded_on = f.day("refunded_on", "환불일", required=True)
            method = f.choice("refund_method", "환불 방법", METHODS)
            f.check()
            _not_future(refunded_on, "refunded_on")
            cols.update(refund_amount=amount, refunded_on=refunded_on, refund_method=method)
        f.check()
        _set_status(cur, r, "cancelled", reason, **cols)
        if r["status"] != "unpaid":
            finance_service.sync_source(cur, "uniform_refund", rid)
    return {"id": rid}


# ── 상태 진행・되돌리기 ──

def bulk_status(branch_id, data):
    """여러 건을 한 번에 다음 단계로: 주문대기(입금확인에서), 전달완료(입고완료에서)"""
    to = data.get("status")
    ids = data.get("ids") if isinstance(data.get("ids"), list) else []
    allowed = {"waiting_order": ("paid",), "delivered": ("arrived",)}
    if to not in allowed:
        _err("status", "바꿀 상태를 다시 고르세요.")
    if not ids:
        _err("ids", "신청을 고르세요.")
    f = Form(data)
    day = f.day("delivered_on", "전달일") if to == "delivered" else None
    f.check()
    day = day or kst_today()
    _not_future(day, "delivered_on")
    with get_db() as cur:
        rows = [_get(cur, branch_id, int(i), lock=True) for i in ids]
        bad = [r for r in rows if r["status"] not in allowed[to]]
        if bad:
            raise ApiError(409, "CONFLICT", f"{STATUSES[allowed[to][0]]} 상태인 신청만 {STATUSES[to]}(으)로 바꿀 수 있습니다. ({bad[0]['member_name']})")
        for r in rows:
            _set_status(cur, r, to, **({"delivered_on": day} if to == "delivered" else {}))
    return {"count": len(rows)}


def revert(branch_id, rid, data):
    """한 단계 되돌린다(원장・매니저, 사유 필수)."""
    if not is_manager(branch_id):
        raise ApiError(403, "FORBIDDEN", "원장・매니저만 되돌릴 수 있습니다.")
    f = Form(data)
    reason = f.text("reason", "사유", 255, required=True)
    f.check()
    with get_db() as cur:
        r = _get(cur, branch_id, rid, lock=True)
        s = r["status"]
        if s == "paid":
            _set_status(cur, r, "unpaid", reason, paid_amount=0, paid_on=None, payment_method=None)
            finance_service.sync_source(cur, "uniform_payment", rid)
        elif s == "waiting_order":
            _set_status(cur, r, "paid", reason)
        elif s == "ordered":
            # 업체 주문에서 뺀다. 원가 합계에서도 뺀다.
            cur.execute("UPDATE ankle_breaker.uniform_vendor_orders SET cost_total = GREATEST(0, cost_total - %s) WHERE id = %s",
                        (r["cost_price"], r["vendor_order_id"]))
            _set_status(cur, r, "waiting_order", reason, vendor_order_id=None)
            if r["vendor_order_id"]:
                finance_service.sync_source(cur, "uniform_purchase", r["vendor_order_id"])
        elif s == "arrived":
            _set_status(cur, r, "ordered", reason)
        elif s == "delivered":
            _set_status(cur, r, "arrived", reason, delivered_on=None)
        elif s == "cancelled":
            back = "unpaid" if not r["paid_on"] else "paid"
            _set_status(cur, r, back, reason, cancelled_reason=None, refund_amount=None, refunded_on=None, refund_method=None)
            finance_service.sync_source(cur, "uniform_refund", rid)
        else:
            raise ApiError(409, "CONFLICT", "되돌릴 단계가 없습니다.")
    return {"id": rid}


# ── 업체 주문 ───────────────────────────────────────────────────────────

def _order(cur, branch_id, oid, lock=False):
    cur.execute(
        """SELECT o.*, v.name AS vendor_name FROM ankle_breaker.uniform_vendor_orders o JOIN ankle_breaker.uniform_vendors v ON v.id = o.vendor_id
            WHERE o.id = %s AND o.branch_id = %s""" + (" FOR UPDATE OF o" if lock else ""),
        (oid, branch_id),
    )
    o = cur.fetchone()
    if not o:
        raise ApiError(404, "NOT_FOUND", "업체 주문을 찾을 수 없습니다.")
    return o


def _order_out(cur, o):
    cur.execute(_SELECT + " WHERE r.vendor_order_id = %s ORDER BY r.uniform_type, r.item, r.back_number NULLS LAST, r.id", (o["id"],))
    reqs = [_row(r) for r in cur.fetchall()]
    return {
        "id": o["id"], "vendor_id": o["vendor_id"], "vendor_name": o["vendor_name"], "ordered_on": _d(o["ordered_on"]),
        "cost_total": o["cost_total"], "paid_on": _d(o["paid_on"]), "paid_method": o["paid_method"],
        "expected_on": _d(o["expected_on"]), "arrived_on": _d(o["arrived_on"]), "note": o["note"],
        "requests": reqs, "count": len(reqs), "cost_sum": sum(r["cost_price"] for r in reqs),
        "delivered": sum(1 for r in reqs if r["status"] == "delivered"),
    }


def list_orders(branch_id):
    with get_db() as cur:
        cur.execute(
            """SELECT o.*, v.name AS vendor_name FROM ankle_breaker.uniform_vendor_orders o JOIN ankle_breaker.uniform_vendors v ON v.id = o.vendor_id
                WHERE o.branch_id = %s ORDER BY o.ordered_on DESC, o.id DESC""",
            (branch_id,),
        )
        return [_order_out(cur, o) for o in cur.fetchall()]


def create_order(branch_id, data):
    f = Form(data)
    vendor_id = f.ref("vendor_id", "업체", required=True)
    ordered_on = f.day("ordered_on", "주문일", required=True)
    expected_on = f.day("expected_on", "입고 예정일")
    note = f.text("note", "메모", 2000)
    cost_total = f.integer("cost_total", "원가 합계", lo=0, hi=100_000_000)
    ids = data.get("request_ids") if isinstance(data.get("request_ids"), list) else []
    if not ids:
        f.errors["request_ids"] = "묶을 신청을 고르세요."
    f.check()
    _not_future(ordered_on, "ordered_on")
    if expected_on and expected_on < ordered_on:
        _err("expected_on", "주문일 이후로 고르세요.")
    with get_db() as cur:
        cur.execute("SELECT id FROM ankle_breaker.uniform_vendors WHERE id = %s AND branch_id = %s", (vendor_id, branch_id))
        if not cur.fetchone():
            _err("vendor_id", "업체를 다시 선택하세요.")
        rows = [_get(cur, branch_id, int(i), lock=True) for i in ids]
        bad = [r for r in rows if r["status"] not in ("paid", "waiting_order")]
        if bad:
            raise ApiError(409, "CONFLICT", f"입금확인・주문대기 신청만 업체 주문으로 묶을 수 있습니다. ({bad[0]['member_name']})")
        total = cost_total if cost_total is not None else sum(r["cost_price"] for r in rows)
        cur.execute(
            """INSERT INTO ankle_breaker.uniform_vendor_orders (branch_id, vendor_id, ordered_on, cost_total, expected_on, note, created_by)
               VALUES (%s, %s, %s, %s, %s, %s, %s) RETURNING id""",
            (branch_id, vendor_id, ordered_on, total, expected_on, note, _actor()),
        )
        oid = cur.fetchone()["id"]
        for r in rows:
            _set_status(cur, r, "ordered", vendor_order_id=oid)
        return _order_out(cur, _order(cur, branch_id, oid))


def update_order(branch_id, oid, data):
    """주문일・원가・결제(지출)・입고 예정일・입고일(입고완료 + 수령 안내)・메모"""
    f = Form(data)
    ordered_on = f.day("ordered_on", "주문일", required=True)
    cost_total = f.integer("cost_total", "원가 합계", lo=0, hi=100_000_000, required=True)
    paid_on = f.day("paid_on", "결제일")
    paid_method = f.choice("paid_method", "결제 방법", VENDOR_METHODS + (None,), default=None) if paid_on else None
    expected_on = f.day("expected_on", "입고 예정일")
    arrived_on = f.day("arrived_on", "입고일")
    note = f.text("note", "메모", 2000)
    f.check()
    if paid_on and not paid_method:
        _err("paid_method", "결제 방법을 고르세요.")
    for day, key in ((ordered_on, "ordered_on"), (paid_on, "paid_on"), (arrived_on, "arrived_on")):
        _not_future(day, key)
    if arrived_on and arrived_on < ordered_on:
        _err("arrived_on", "주문일 이후로 고르세요.")
    arrived_ids = []
    with get_db() as cur:
        o = _order(cur, branch_id, oid, lock=True)
        cur.execute("SELECT * FROM ankle_breaker.uniform_requests WHERE vendor_order_id = %s FOR UPDATE", (oid,))
        reqs = cur.fetchall()
        if not arrived_on and o["arrived_on"]:
            if any(r["status"] == "delivered" for r in reqs):
                _err("arrived_on", "전달완료한 신청이 있어 입고일을 지울 수 없습니다.")
            for r in reqs:
                if r["status"] == "arrived":
                    _set_status(cur, r, "ordered", "입고일 삭제")
        cur.execute(
            """UPDATE ankle_breaker.uniform_vendor_orders
                  SET ordered_on = %s, cost_total = %s, paid_on = %s, paid_method = %s, expected_on = %s, arrived_on = %s, note = %s
                WHERE id = %s""",
            (ordered_on, cost_total, paid_on, paid_method, expected_on, arrived_on, note, oid),
        )
        if arrived_on:
            for r in reqs:
                if r["status"] == "ordered":
                    _set_status(cur, r, "arrived")
                    arrived_ids.append(r["id"])
        finance_service.sync_source(cur, "uniform_purchase", oid)
        out = _order_out(cur, _order(cur, branch_id, oid))
    out["sent"] = _notify_arrived(branch_id, arrived_ids) if arrived_ids else None
    return out


def delete_order(branch_id, oid):
    """입고 전 업체 주문만 지운다. 신청은 주문대기로 돌아간다."""
    with get_db() as cur:
        o = _order(cur, branch_id, oid, lock=True)
        if o["arrived_on"]:
            raise ApiError(409, "CONFLICT", "입고된 업체 주문은 지울 수 없습니다.")
        cur.execute("SELECT * FROM ankle_breaker.uniform_requests WHERE vendor_order_id = %s FOR UPDATE", (oid,))
        for r in cur.fetchall():
            _set_status(cur, r, "waiting_order", "업체 주문 삭제", vendor_order_id=None)
        finance_service.remove_source(cur, "uniform_purchase", oid)
        cur.execute("DELETE FROM ankle_breaker.uniform_vendor_orders WHERE id = %s", (oid,))
    return {"id": oid}


# ── 등번호 ──────────────────────────────────────────────────────────────

def _number_rows(cur, branch_id, year_from=None, year_to=None, exclude=None):
    cur.execute(
        """SELECT r.id, r.back_number, r.back_number_lettering, r.status, r.member_id, m.name, m.birth_date,
                  EXISTS (SELECT 1 FROM ankle_breaker.enrollments e
                           WHERE e.member_id = m.id AND e.status IN ('waiting_payment', 'paid') AND NOT e.is_trial) AS enrolled
             FROM ankle_breaker.uniform_requests r JOIN ankle_breaker.members m ON m.id = r.member_id
            WHERE r.branch_id = %(b)s AND r.back_number IS NOT NULL AND r.status <> 'cancelled'
              AND (%(f)s::int IS NULL OR extract(year FROM m.birth_date) >= %(f)s)
              AND (%(t)s::int IS NULL OR extract(year FROM m.birth_date) <= %(t)s)
              AND r.id <> %(x)s
            ORDER BY r.back_number, m.birth_date, m.name""",
        {"b": branch_id, "f": year_from, "t": year_to, "x": exclude or 0},
    )
    return cur.fetchall()


def _user(r):
    return {"request_id": r["id"], "member_id": r["member_id"], "name": r["name"],
            "birth_year": r["birth_date"].year if r["birth_date"] else None,
            "lettering": lettering(r), "reserved": r["status"] in RESERVED, "status": r["status"], "enrolled": r["enrolled"]}


def numbers(branch_id, year_from=None, year_to=None):
    """0~99 칸마다 사용(전달완료)・예약(신청 중) 인원. 같은 멤버가 같은 번호로 여러 벌이면 1명으로 센다."""
    with get_db() as cur:
        rows = _number_rows(cur, branch_id, year_from, year_to)
        cur.execute(
            """SELECT min(extract(year FROM m.birth_date))::int AS lo, max(extract(year FROM m.birth_date))::int AS hi
                 FROM ankle_breaker.uniform_requests r JOIN ankle_breaker.members m ON m.id = r.member_id
                WHERE r.branch_id = %s AND r.back_number IS NOT NULL AND r.status <> 'cancelled'""",
            (branch_id,),
        )
        span = cur.fetchone()
    cells = {n: {"number": n, "used": 0, "reserved": 0, "members": []} for n in range(100)}
    seen = {}
    for r in rows:
        key = (r["back_number"], r["member_id"])
        u = _user(r)
        if key in seen:
            prev = seen[key]
            if prev["reserved"] and not u["reserved"]:  # 전달완료가 있으면 사용으로 본다
                prev.update(reserved=False, status=u["status"], lettering=u["lettering"])
            continue
        seen[key] = u
        cells[r["back_number"]]["members"].append(u)
    for c in cells.values():
        c["used"] = sum(1 for u in c["members"] if not u["reserved"])
        c["reserved"] = sum(1 for u in c["members"] if u["reserved"])
    return {"cells": list(cells.values()), "year_min": span["lo"], "year_max": span["hi"]}


def number_check(branch_id, number, member_id=None, birth_year=None, exclude=None):
    """같은 지점・출생 연도 ±1년에서 같은 번호를 쓰는 멤버(경고용, 저장은 막지 않는다)"""
    if number is None:
        return {"conflicts": []}
    with get_db() as cur:
        if member_id and not birth_year:
            cur.execute("SELECT birth_date FROM ankle_breaker.members WHERE id = %s AND branch_id = %s", (member_id, branch_id))
            m = cur.fetchone()
            birth_year = m["birth_date"].year if m and m["birth_date"] else None
        rows = _number_rows(cur, branch_id, birth_year - 1 if birth_year else None, birth_year + 1 if birth_year else None, exclude)
    out = {}
    for r in rows:
        if r["back_number"] == number and r["member_id"] != member_id:
            out.setdefault(r["member_id"], _user(r))
    return {"conflicts": list(out.values()), "birth_year": birth_year}


# ── 멤버 상세(19) ────────────────────────────────────────────────────────

def member_uniforms(cur, mid):
    cur.execute(_SELECT + " WHERE r.member_id = %s ORDER BY r.requested_at DESC", (mid,))
    return [_row(r) for r in cur.fetchall()]


def member_paid(cur, mid):
    cur.execute(
        """SELECT COALESCE(sum(paid_amount) FILTER (WHERE paid_on IS NOT NULL), 0) - COALESCE(sum(refund_amount), 0) AS paid
             FROM ankle_breaker.uniform_requests WHERE member_id = %s""",
        (mid,),
    )
    return int(cur.fetchone()["paid"])


def member_back_number(cur, mid):
    """전달완료한 가장 최근 유니폼의 등번호(레터링)"""
    cur.execute(
        """SELECT back_number, back_number_lettering FROM ankle_breaker.uniform_requests
            WHERE member_id = %s AND status = 'delivered' AND back_number IS NOT NULL ORDER BY delivered_on DESC, id DESC LIMIT 1""",
        (mid,),
    )
    r = cur.fetchone()
    return lettering(r) if r else None


# ── 수입・지출・미수금(28) ──────────────────────────────────────────────

def _req_for_finance(cur, rid):
    cur.execute("SELECT r.*, m.name AS member_name FROM ankle_breaker.uniform_requests r JOIN ankle_breaker.members m ON m.id = r.member_id WHERE r.id = %s", (rid,))
    return cur.fetchone()


def _payment_loader(cur, rid):
    r = _req_for_finance(cur, rid)
    if not r:
        return None
    if not r["paid_on"] or r["paid_amount"] <= 0:
        return r["branch_id"], None
    return r["branch_id"], {"category_code": "uniform_sale", "tx_date": r["paid_on"], "amount": r["paid_amount"], "method": r["payment_method"],
                            "description": f"{r['member_name']} 유니폼 {item_label(r)}"[:200], "counterparty": r["member_name"]}


def _refund_loader(cur, rid):
    r = _req_for_finance(cur, rid)
    if not r:
        return None
    if r["status"] != "cancelled" or not r["refunded_on"] or not r["refund_amount"]:
        return r["branch_id"], None
    return r["branch_id"], {"category_code": "uniform_refund", "tx_date": r["refunded_on"], "amount": r["refund_amount"],
                            "method": r["refund_method"], "description": f"{r['member_name']} 유니폼 {item_label(r)} 환불"[:200],
                            "counterparty": r["member_name"]}


def _purchase_loader(cur, oid):
    cur.execute(
        """SELECT o.*, v.name AS vendor_name, (SELECT count(*) FROM ankle_breaker.uniform_requests r WHERE r.vendor_order_id = o.id) AS n
             FROM ankle_breaker.uniform_vendor_orders o JOIN ankle_breaker.uniform_vendors v ON v.id = o.vendor_id WHERE o.id = %s""",
        (oid,),
    )
    o = cur.fetchone()
    if not o:
        return None
    if not o["paid_on"] or o["cost_total"] <= 0:
        return o["branch_id"], None
    return o["branch_id"], {"category_code": "uniform_purchase", "tx_date": o["paid_on"], "amount": o["cost_total"], "method": o["paid_method"],
                            "description": f"유니폼 업체 주문 {o['ordered_on'].isoformat()} ({o['n']}벌)", "counterparty": o["vendor_name"]}


def _receivables(branches):
    with get_db() as cur:
        cur.execute(
            """SELECT r.*, m.name AS member_name FROM ankle_breaker.uniform_requests r JOIN ankle_breaker.members m ON m.id = r.member_id
                WHERE r.branch_id = ANY(%s) AND r.status = 'unpaid' AND r.sale_price > 0 ORDER BY r.requested_at""",
            (list(branches),),
        )
        return [{"key": f"uniform:{r['id']}", "source": "유니폼", "target": r["member_name"], "description": item_label(r),
                 "amount": r["sale_price"], "base_date": r["requested_at"].astimezone(member_service.KST).date().isoformat(),
                 "base_label": "신청일", "link": "/uniform"} for r in cur.fetchall()]


finance_service.register_source("uniform_payment", "유니폼 판매", "/uniform", _payment_loader,
                                "SELECT id FROM ankle_breaker.uniform_requests")
finance_service.register_source("uniform_refund", "유니폼 환불", "/uniform", _refund_loader,
                                "SELECT id FROM ankle_breaker.uniform_requests WHERE status = 'cancelled'")
finance_service.register_source("uniform_purchase", "유니폼 매입", "/uniform", _purchase_loader,
                                "SELECT id FROM ankle_breaker.uniform_vendor_orders")
finance_service.RECEIVABLES = finance_service.RECEIVABLES + (_receivables,)
