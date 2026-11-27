"""수업 할인 (14_CLASS_DISCOUNTS.md)과 수업 가격 (15_CLASS_PRICING.md). 모두 지점별.

- 가격은 1세션 정가(할인 전). 적용 시작일별 이력으로 두고, 어느 날짜의 가격은 그날 이전 가장 최근 적용 시작일의 값이다.
- calculate()는 할인 적용 순서(정가 → 세션 → 가족 → 추가 → 최대 할인율 → 원 단위 내림)대로 계산한다.
  수강 등록(19)이 같은 함수를 쓰고, 그 결과(할인 내역)를 수강 기록에 그대로 저장한다.
- 가격표 미리보기(1회 / 월 4·8·12회)는 인쇄와 메시지 PRICE_TABLE의 #{가격표}에 같이 쓴다.
- 세션 할인(2026-11-27 재구성): 그룹은 할인 레코드(discount_tables, "A그룹 세션 할인" …)마다 구간표를 두고 가격표가 레코드를 고른다.
  개인 수업은 코치 × 수업 인원(1:1 …)마다 구간표를 가격 화면에서 정한다.
"""
import math

from handler.db_handler import get_db
from handler.response_handler import ApiError
from services import message_service
from utils.clock import today as kst_today
from utils.forms import Form

CLASS_TYPES = ("hobby", "advanced")
STUDENTS_PER_COACH = (1, 2, 3, 5, 10)
PREVIEW_COUNTS = (1, 4, 8, 12)
PREPAY_MONTHS = 3


def _nf(what):
    return ApiError(404, "NOT_FOUND", f"{what}을(를) 찾을 수 없습니다.")


def _f(v):
    return None if v is None else float(v)


def _won(n):
    return f"{n:,}원"


def _rate_text(r):
    r = float(r)
    return f"{int(r)}%" if r.is_integer() else f"{r:g}%"


# ── 코치 ────────────────────────────────────────────────────────────────

def coaches(branch_id):
    """현재 지점에서 코치 역할인 활성 스태프와 원장(원장도 수업을 할 수 있다)."""
    with get_db() as cur:
        cur.execute(
            """SELECT s.id, s.name, s.nickname, s.color, s.role
                 FROM ankle_breaker.staff s
                 LEFT JOIN ankle_breaker.staff_branches sb ON sb.staff_id = s.id AND sb.branch_id = %s
                WHERE s.is_active AND (sb.role = 'coach' OR s.role = 'owner')
                ORDER BY (s.role = 'owner') DESC, s.name, s.id""",
            (branch_id,),
        )
        return cur.fetchall()


def _coach_ids(branch_id):
    return {c["id"] for c in coaches(branch_id)}


# ── 할인 설정 ───────────────────────────────────────────────────────────

def _settings(cur, branch_id):
    cur.execute("SELECT max_discount_rate FROM ankle_breaker.discount_settings WHERE branch_id = %s", (branch_id,))
    r = cur.fetchone()
    return float(r["max_discount_rate"]) if r else 30.0


def _tier_rows(cur, where, params):
    cur.execute(
        "SELECT min_sessions, max_sessions, rate, prepay_rate FROM ankle_breaker.session_discount_tiers WHERE " + where + " ORDER BY min_sessions",
        params,
    )
    return [{"min_sessions": r["min_sessions"], "max_sessions": r["max_sessions"], "rate": _f(r["rate"]), "prepay_rate": _f(r["prepay_rate"])}
            for r in cur.fetchall()]


def _table_tiers(cur, table_id):
    return _tier_rows(cur, "table_id = %s", (table_id,)) if table_id else []


def _private_tiers(cur, branch_id, coach_id, students):
    return _tier_rows(cur, "branch_id = %s AND class_kind = 'private' AND coach_id = %s AND students_per_coach = %s",
                      (branch_id, coach_id, students))


def _clean_tiers(rows, prefix, with_prepay):
    """구간 입력 검사. 겹치거나 MAX < MIN이면 오류를 prefix.i.key로 모은다."""
    if rows is None:
        rows = []
    if not isinstance(rows, list) or len(rows) > 20:
        raise ApiError(400, "VALIDATION_ERROR", "구간을 확인하세요.")
    errors, tiers = {}, []
    for i, row in enumerate(rows):
        f = Form(row)
        t = {
            "min_sessions": f.integer("min_sessions", "MIN", lo=1, hi=999, required=True),
            "max_sessions": f.integer("max_sessions", "MAX", lo=1, hi=999),
            "rate": f.decimal("rate", "할인율", lo=0, hi=100, required=True),
            "prepay_rate": f.decimal("prepay_rate", "3개월 선등록 할인율", lo=0, hi=100) if with_prepay else None,
        }
        if t["min_sessions"] and t["max_sessions"] and t["max_sessions"] < t["min_sessions"]:
            f.errors["max_sessions"] = "MIN보다 크거나 같아야 합니다."
        for k, msg in f.errors.items():
            errors[f"{prefix}.{i}.{k}"] = msg
        tiers.append(t)
    if not errors:
        ordered = sorted(enumerate(tiers), key=lambda x: x[1]["min_sessions"])
        for (_, a), (j, b) in zip(ordered, ordered[1:]):
            if a["max_sessions"] is None or a["max_sessions"] >= b["min_sessions"]:
                errors[f"{prefix}.{j}.min_sessions"] = "다른 구간과 겹칩니다."
    return sorted(tiers, key=lambda t: t["min_sessions"] or 0), errors


def _insert_tiers(cur, branch_id, tiers, table_id=None, coach_id=None, students=None):
    kind = "group" if table_id else "private"
    for t in tiers:
        cur.execute(
            """INSERT INTO ankle_breaker.session_discount_tiers
                   (branch_id, class_kind, table_id, coach_id, students_per_coach, min_sessions, max_sessions, rate, prepay_rate)
               VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s)""",
            (branch_id, kind, table_id, coach_id, students, t["min_sessions"], t["max_sessions"], t["rate"], t["prepay_rate"]),
        )


def _policies(cur, branch_id):
    cur.execute("SELECT * FROM ankle_breaker.discount_policies WHERE branch_id = %s ORDER BY sort_order, id", (branch_id,))
    return [{"id": r["id"], "title": r["title"], "discount_type": r["discount_type"], "condition_text": r["condition_text"],
             "rate": _f(r["rate"]), "amount": r["amount"], "is_active": r["is_active"]} for r in cur.fetchall()]


def _tables(cur, branch_id):
    cur.execute(
        """SELECT d.*, (SELECT count(*) FROM ankle_breaker.group_price_plans p WHERE p.discount_table_id = d.id) AS plan_count
             FROM ankle_breaker.discount_tables d WHERE d.branch_id = %s ORDER BY d.sort_order, d.id""",
        (branch_id,),
    )
    return [{"id": r["id"], "name": r["name"], "is_active": r["is_active"], "plan_count": r["plan_count"], "tiers": _table_tiers(cur, r["id"])}
            for r in cur.fetchall()]


def get_discounts(branch_id):
    with get_db() as cur:
        return {
            "max_discount_rate": _settings(cur, branch_id),
            "tables": _tables(cur, branch_id),
            "policies": _policies(cur, branch_id),
        }


def _table_values(data):
    f = Form(data)
    v = {"name": f.text("name", "할인 이름", 50, required=True), "is_active": f.flag("is_active", True)}
    tiers, errors = _clean_tiers(data.get("tiers") if isinstance(data, dict) else None, "tiers", True)
    f.errors.update(errors)
    if f.errors:
        raise ApiError(400, "VALIDATION_ERROR", "입력값을 확인하세요. 구간은 겹칠 수 없습니다.", f.errors)
    v["tiers"] = tiers
    return v


def _dup_table(cur, branch_id, name, exclude=None):
    cur.execute("SELECT 1 FROM ankle_breaker.discount_tables WHERE branch_id = %s AND name = %s AND (%s::bigint IS NULL OR id <> %s)",
                (branch_id, name, exclude, exclude))
    if cur.fetchone():
        raise ApiError(409, "CONFLICT", "같은 이름의 할인이 있습니다.", {"name": "같은 이름의 할인이 있습니다."})


def _get_table(cur, branch_id, tid):
    cur.execute("SELECT * FROM ankle_breaker.discount_tables WHERE id = %s AND branch_id = %s", (tid, branch_id))
    r = cur.fetchone()
    if not r:
        raise _nf("세션 할인")
    return r


def create_table(branch_id, data):
    v = _table_values(data)
    with get_db() as cur:
        _dup_table(cur, branch_id, v["name"])
        cur.execute(
            """INSERT INTO ankle_breaker.discount_tables (branch_id, name, is_active, sort_order)
               VALUES (%s, %s, %s, (SELECT COALESCE(max(sort_order), 0) + 1 FROM ankle_breaker.discount_tables WHERE branch_id = %s))
               RETURNING id""",
            (branch_id, v["name"], v["is_active"], branch_id),
        )
        tid = cur.fetchone()["id"]
        _insert_tiers(cur, branch_id, v["tiers"], table_id=tid)
        return {"id": tid, "tables": _tables(cur, branch_id)}


def update_table(branch_id, tid, data):
    """이름・사용・구간표를 통째로 바꾼다. 이미 등록한 수강 금액은 수강 기록에 저장돼 있어 바뀌지 않는다."""
    v = _table_values(data)
    with get_db() as cur:
        _get_table(cur, branch_id, tid)
        _dup_table(cur, branch_id, v["name"], tid)
        cur.execute("UPDATE ankle_breaker.discount_tables SET name = %s, is_active = %s WHERE id = %s", (v["name"], v["is_active"], tid))
        cur.execute("DELETE FROM ankle_breaker.session_discount_tiers WHERE table_id = %s", (tid,))
        _insert_tiers(cur, branch_id, v["tiers"], table_id=tid)
        return {"id": tid, "tables": _tables(cur, branch_id)}


def delete_table(branch_id, tid):
    with get_db() as cur:
        _get_table(cur, branch_id, tid)
        cur.execute("SELECT name FROM ankle_breaker.group_price_plans WHERE discount_table_id = %s ORDER BY sort_order", (tid,))
        used = [r["name"] for r in cur.fetchall()]
        if used:
            raise ApiError(409, "CONFLICT", f"가격표에서 쓰는 할인입니다({', '.join(used)}). 가격표의 세션 할인을 먼저 바꾸세요.")
        cur.execute("DELETE FROM ankle_breaker.discount_tables WHERE id = %s", (tid,))
        return {"tables": _tables(cur, branch_id)}


def update_discount_settings(branch_id, data):
    f = Form(data)
    rate = f.decimal("max_discount_rate", "최대 할인율", lo=0, hi=100, required=True)
    f.check()
    with get_db() as cur:
        cur.execute(
            """INSERT INTO ankle_breaker.discount_settings (branch_id, max_discount_rate) VALUES (%s, %s)
               ON CONFLICT (branch_id) DO UPDATE SET max_discount_rate = EXCLUDED.max_discount_rate""",
            (branch_id, rate),
        )
    return {"max_discount_rate": rate}


def _policy_values(data):
    f = Form(data)
    v = {
        "title": f.text("title", "할인 제목", 50, required=True),
        "discount_type": f.choice("discount_type", "할인 유형", ("family", "manual")),
        "condition_text": f.text("condition_text", "할인 조건", 255),
        "rate": f.decimal("rate", "할인율", lo=0, hi=100),
        "amount": f.integer("amount", "할인 금액", lo=0, hi=100_000_000),
        "is_active": f.flag("is_active", True),
    }
    if v["rate"] is not None and v["amount"] is not None:
        f.errors["amount"] = "할인율 또는 할인 금액 중 하나만 입력하세요."
    if v["discount_type"] == "family" and v["rate"] is None and v["amount"] is None:
        f.errors["rate"] = "할인율 또는 할인 금액을 입력하세요."
    f.check()
    return v


def create_policy(branch_id, data):
    v = _policy_values(data)
    with get_db() as cur:
        cur.execute(
            """INSERT INTO ankle_breaker.discount_policies (branch_id, title, discount_type, condition_text, rate, amount, is_active, sort_order)
               VALUES (%(b)s, %(title)s, %(discount_type)s, %(condition_text)s, %(rate)s, %(amount)s, %(is_active)s,
                       (SELECT COALESCE(max(sort_order), 0) + 1 FROM ankle_breaker.discount_policies WHERE branch_id = %(b)s))""",
            {**v, "b": branch_id},
        )
        return _policies(cur, branch_id)


def update_policy(branch_id, pid, data):
    v = _policy_values(data)
    with get_db() as cur:
        cur.execute(
            """UPDATE ankle_breaker.discount_policies SET title = %(title)s, discount_type = %(discount_type)s, condition_text = %(condition_text)s,
                      rate = %(rate)s, amount = %(amount)s, is_active = %(is_active)s
                WHERE id = %(id)s AND branch_id = %(b)s RETURNING id""",
            {**v, "id": pid, "b": branch_id},
        )
        if not cur.fetchone():
            raise _nf("할인 정책")
        return _policies(cur, branch_id)


def delete_policy(branch_id, pid):
    with get_db() as cur:
        cur.execute("DELETE FROM ankle_breaker.discount_policies WHERE id = %s AND branch_id = %s RETURNING id", (pid, branch_id))
        if not cur.fetchone():
            raise _nf("할인 정책")
        return _policies(cur, branch_id)


# ── 할인 계산 ───────────────────────────────────────────────────────────

def _tier_for(tiers, n):
    for t in tiers:
        if n >= t["min_sessions"] and (t["max_sessions"] is None or n <= t["max_sessions"]):
            return t
    return None


def calculate(branch_id, class_kind, unit_price, month_counts=None, sessions=None, coach_id=None, prepay=False,
              family_policy_id=None, manual_rate=None, manual_amount=None, discount_table_id=None, students_per_coach=1):
    """할인 적용 순서대로 계산한다(14).

    group: month_counts = 한 달마다 등록 세션 수(첫 수업일부터 한 달씩, enrollment_service.month_counts), discount_table_id = 가격표의 할인 레코드(없으면 세션 할인 없음).
           prepay(3개월 이상 한 번에 결제)면 각 달 구간의 선등록 할인율.
    private: sessions = 1회 등록 세션 수, 코치 × 수업 인원(students_per_coach)의 구간표.
    family_policy_id: 가족 할인 정책(세션 할인 후 금액 기준). manual_rate / manual_amount: 추가 할인(가족 할인 후 금액 기준).
    """
    with get_db() as cur:
        max_rate = _settings(cur, branch_id)
        if class_kind == "group":
            tiers = _table_tiers(cur, discount_table_id)
        else:
            tiers = _private_tiers(cur, branch_id, coach_id, students_per_coach)
        family = None
        if family_policy_id:
            family = next((p for p in _policies(cur, branch_id)
                           if p["id"] == family_policy_id and p["discount_type"] == "family" and p["is_active"]), None)
            if not family:
                raise ApiError(400, "VALIDATION_ERROR", "가족 할인 정책을 확인하세요.", {"family_policy_id": "가족 할인 정책을 확인하세요."})

    months = []
    if class_kind == "group":
        counts = [int(n) for n in (month_counts or []) if int(n) > 0]
        use_prepay = bool(prepay) and len(counts) >= PREPAY_MONTHS
        for n in counts:
            t = _tier_for(tiers, n)
            rate = (t["rate"] if t else 0.0) or 0.0
            if use_prepay and t and t["prepay_rate"] is not None:
                rate = max(rate, t["prepay_rate"])
            months.append({"sessions": n, "rate": rate, "list_amount": unit_price * n,
                           "discount": math.floor(unit_price * n * rate / 100)})
        sessions = sum(counts)
        session_discount = sum(m["discount"] for m in months)
    else:
        sessions = int(sessions or 0)
        use_prepay = False
        t = _tier_for(tiers, sessions)
        rate = (t["rate"] if t else 0.0) or 0.0
        session_discount = math.floor(unit_price * sessions * rate / 100)

    list_amount = unit_price * sessions
    after_session = list_amount - session_discount
    family_discount = 0
    if family:
        family_discount = math.floor(after_session * family["rate"] / 100) if family["rate"] is not None else min(family["amount"], after_session)
    after_family = after_session - family_discount
    manual_discount = 0
    if manual_rate:
        manual_discount = math.floor(after_family * float(manual_rate) / 100)
    elif manual_amount:
        manual_discount = min(int(manual_amount), after_family)

    cap = math.floor(list_amount * max_rate / 100)
    total = session_discount + family_discount + manual_discount
    capped = total > cap
    if capped:
        # 넘친 만큼 나중에 적용한 할인부터 줄인다(추가 → 가족 → 세션)
        over = total - cap
        cut = min(over, manual_discount); manual_discount -= cut; over -= cut
        cut = min(over, family_discount); family_discount -= cut; over -= cut
        session_discount -= over
        total = cap
    return {
        "class_kind": class_kind, "unit_price": unit_price, "sessions": sessions, "list_amount": list_amount,
        "months": months, "prepay_applied": use_prepay,
        "session_discount_rate": (round(session_discount * 100 / list_amount, 2) if list_amount else 0),
        "session_discount_amount": session_discount,
        "family_policy_id": family["id"] if family else None,
        "family_discount_amount": family_discount,
        "manual_discount_amount": manual_discount,
        "discount_amount": total,
        "max_discount_rate": max_rate, "capped": capped,
        "total_amount": list_amount - total,
    }


def simulate(branch_id, data):
    f = Form(data)
    kind = f.choice("class_kind", "수업 종류", ("group", "private"))
    unit = f.integer("unit_price", "1세션 가격", lo=0, hi=100_000_000, required=True)
    coach_id = f.ref("coach_id", "코치") if kind == "private" else None
    students = f.integer("students_per_coach", "수업 인원", lo=1, hi=10) if kind == "private" else None
    sessions = f.integer("sessions", "세션 수", lo=1, hi=999, required=kind == "private") if kind == "private" else None
    table_id = f.ref("discount_table_id", "세션 할인") if kind == "group" else None
    manual_rate = f.decimal("manual_rate", "추가 할인율", lo=0, hi=100)
    manual_amount = f.integer("manual_amount", "추가 할인 금액", lo=0, hi=100_000_000)
    family_id = f.ref("family_policy_id", "가족 할인")
    months = data.get("month_counts") if isinstance(data, dict) else None
    if kind == "group" and (not isinstance(months, list) or not months or not all(isinstance(n, int) and 0 < n <= 99 for n in months) or len(months) > 12):
        f.errors["month_counts"] = "달마다 세션 수(1~99)를 입력하세요."
    if kind == "private" and not coach_id:
        f.errors["coach_id"] = "코치를 선택하세요."
    if kind == "private" and students not in STUDENTS_PER_COACH:
        f.errors["students_per_coach"] = "수업 인원을 선택하세요."
    if manual_rate and manual_amount:
        f.errors["manual_amount"] = "추가 할인은 비율 또는 금액 중 하나만 입력하세요."
    f.check()
    if table_id:
        with get_db() as cur:
            _get_table(cur, branch_id, table_id)
    return calculate(branch_id, kind, unit, month_counts=months, sessions=sessions, coach_id=coach_id,
                     prepay=bool(data.get("prepay")), family_policy_id=family_id, manual_rate=manual_rate, manual_amount=manual_amount,
                     discount_table_id=table_id, students_per_coach=students or 1)


# ── 그룹 가격표 ─────────────────────────────────────────────────────────

def _price_at(history, on):
    """history: effective_from 오름차순. on 날짜에 적용되는 행"""
    cur = None
    for h in history:
        if h["effective_from"] <= on:
            cur = h
    return cur


def _next_after(history, on):
    return next((h for h in history if h["effective_from"] > on), None)


def _plans(cur, branch_id, today):
    cur.execute(
        """SELECT p.*, d.name AS discount_table_name FROM ankle_breaker.group_price_plans p
             LEFT JOIN ankle_breaker.discount_tables d ON d.id = p.discount_table_id
            WHERE p.branch_id = %s ORDER BY p.sort_order, p.id""",
        (branch_id,),
    )
    plans = cur.fetchall()
    cur.execute(
        """SELECT pp.id, pp.plan_id, pp.price_per_session, pp.effective_from FROM ankle_breaker.group_price_plan_prices pp
             JOIN ankle_breaker.group_price_plans p ON p.id = pp.plan_id WHERE p.branch_id = %s ORDER BY pp.effective_from""",
        (branch_id,),
    )
    hist = {}
    for r in cur.fetchall():
        hist.setdefault(r["plan_id"], []).append(r)
    out = []
    for p in plans:
        h = hist.get(p["id"], [])
        now, nxt = _price_at(h, today), _next_after(h, today)
        out.append({
            "id": p["id"], "name": p["name"], "class_type": p["class_type"], "is_active": p["is_active"],
            "discount_table_id": p["discount_table_id"], "discount_table_name": p["discount_table_name"],
            "price": now["price_per_session"] if now else None,
            "effective_from": now["effective_from"].isoformat() if now else None,
            "next": {"id": nxt["id"], "price": nxt["price_per_session"], "effective_from": nxt["effective_from"].isoformat()} if nxt else None,
            "history": [{"id": x["id"], "price": x["price_per_session"], "effective_from": x["effective_from"].isoformat(),
                         "state": "scheduled" if x["effective_from"] > today else ("current" if now and x["id"] == now["id"] else "past")}
                        for x in reversed(h)],
        })
    return out


def plan_discount_table(plan_id):
    """가격표의 할인 레코드 id(수강 등록 19에서 calculate에 넘긴다)."""
    with get_db() as cur:
        cur.execute("SELECT discount_table_id FROM ankle_breaker.group_price_plans WHERE id = %s", (plan_id,))
        r = cur.fetchone()
    return r["discount_table_id"] if r else None


def plan_price(plan_id, on):
    """그룹 가격표의 on 날짜 1세션 가격(수강 등록 19에서 쓴다). 없으면 None."""
    with get_db() as cur:
        cur.execute(
            """SELECT price_per_session FROM ankle_breaker.group_price_plan_prices WHERE plan_id = %s AND effective_from <= %s
                ORDER BY effective_from DESC LIMIT 1""",
            (plan_id, on),
        )
        r = cur.fetchone()
    return r["price_per_session"] if r else None


def _get_plan(cur, branch_id, plan_id):
    cur.execute("SELECT * FROM ankle_breaker.group_price_plans WHERE id = %s AND branch_id = %s", (plan_id, branch_id))
    r = cur.fetchone()
    if not r:
        raise _nf("가격표")
    return r


def _plan_table(cur, branch_id, tid):
    if tid:
        cur.execute("SELECT 1 FROM ankle_breaker.discount_tables WHERE id = %s AND branch_id = %s", (tid, branch_id))
        if not cur.fetchone():
            raise ApiError(400, "VALIDATION_ERROR", "세션 할인을 확인하세요.", {"discount_table_id": "세션 할인을 확인하세요."})
    return tid


def _dup_plan():
    return ApiError(409, "CONFLICT", "같은 이름의 가격표가 있습니다.", {"name": "같은 이름의 가격표가 있습니다."})


def create_plan(branch_id, data):
    f = Form(data)
    name = f.text("name", "가격표 이름", 50, required=True)
    ctype = f.choice("class_type", "수업 종류", CLASS_TYPES)
    price = f.integer("price", "1세션 가격", lo=0, hi=100_000_000, required=True)
    since = f.day("effective_from", "적용 시작일", required=True)
    tid = f.ref("discount_table_id", "세션 할인")
    f.check()
    with get_db() as cur:
        _plan_table(cur, branch_id, tid)
        cur.execute("SELECT 1 FROM ankle_breaker.group_price_plans WHERE branch_id = %s AND name = %s", (branch_id, name))
        if cur.fetchone():
            raise _dup_plan()
        cur.execute(
            """INSERT INTO ankle_breaker.group_price_plans (branch_id, name, class_type, discount_table_id, sort_order)
               VALUES (%s, %s, %s, %s, (SELECT COALESCE(max(sort_order), 0) + 1 FROM ankle_breaker.group_price_plans WHERE branch_id = %s))
               RETURNING id""",
            (branch_id, name, ctype, tid, branch_id),
        )
        pid = cur.fetchone()["id"]
        cur.execute("INSERT INTO ankle_breaker.group_price_plan_prices (plan_id, price_per_session, effective_from) VALUES (%s, %s, %s)",
                    (pid, price, since))
    return get_pricing(branch_id)


def update_plan(branch_id, plan_id, data):
    f = Form(data)
    name = f.text("name", "가격표 이름", 50, required=True)
    ctype = f.choice("class_type", "수업 종류", CLASS_TYPES)
    active = f.flag("is_active", True)
    tid = f.ref("discount_table_id", "세션 할인")
    f.check()
    with get_db() as cur:
        _get_plan(cur, branch_id, plan_id)
        _plan_table(cur, branch_id, tid)
        cur.execute("SELECT 1 FROM ankle_breaker.group_price_plans WHERE branch_id = %s AND name = %s AND id <> %s", (branch_id, name, plan_id))
        if cur.fetchone():
            raise _dup_plan()
        cur.execute("UPDATE ankle_breaker.group_price_plans SET name = %s, class_type = %s, is_active = %s, discount_table_id = %s WHERE id = %s",
                    (name, ctype, active, tid, plan_id))
    return get_pricing(branch_id)


def _plan_in_use(cur, plan_id):
    cur.execute("SELECT 1 FROM ankle_breaker.group_classes WHERE price_plan_id = %s LIMIT 1", (plan_id,))
    return cur.fetchone() is not None


def delete_plan(branch_id, plan_id):
    with get_db() as cur:
        _get_plan(cur, branch_id, plan_id)
        if _plan_in_use(cur, plan_id):
            raise ApiError(409, "CONFLICT", "그룹 수업에서 쓰는 가격표는 삭제할 수 없습니다. 사용을 끄세요.")
        cur.execute("DELETE FROM ankle_breaker.group_price_plans WHERE id = %s", (plan_id,))
    return get_pricing(branch_id)


def change_plan_price(branch_id, plan_id, data):
    """가격 변경: 적용 시작일의 가격을 더한다(같은 날짜가 있으면 바꾼다). 지난 날짜로는 바꿀 수 없다."""
    f = Form(data)
    price = f.integer("price", "1세션 가격", lo=0, hi=100_000_000, required=True)
    since = f.day("effective_from", "적용 시작일", required=True)
    if since and since < kst_today():
        f.errors["effective_from"] = "오늘 이후 날짜를 선택하세요. 이미 등록한 수강 금액은 바뀌지 않습니다."
    f.check()
    with get_db() as cur:
        _get_plan(cur, branch_id, plan_id)
        cur.execute(
            """INSERT INTO ankle_breaker.group_price_plan_prices (plan_id, price_per_session, effective_from) VALUES (%s, %s, %s)
               ON CONFLICT (plan_id, effective_from) DO UPDATE SET price_per_session = EXCLUDED.price_per_session""",
            (plan_id, price, since),
        )
    return get_pricing(branch_id)


def delete_plan_price(branch_id, plan_id, price_id):
    """예정된(오늘 이후) 가격 변경만 취소할 수 있다."""
    with get_db() as cur:
        _get_plan(cur, branch_id, plan_id)
        cur.execute(
            "DELETE FROM ankle_breaker.group_price_plan_prices WHERE id = %s AND plan_id = %s AND effective_from > %s RETURNING id",
            (price_id, plan_id, kst_today()),
        )
        if not cur.fetchone():
            raise ApiError(409, "CONFLICT", "예정된 가격 변경만 취소할 수 있습니다.")
    return get_pricing(branch_id)


# ── 개인 수업 가격 ──────────────────────────────────────────────────────

def _private(cur, branch_id, coach_list, today):
    """가격이나 할인 구간이 등록된 코치만(지금 코치가 아니어도 등록돼 있으면 보여준다)."""
    cur.execute(
        "SELECT coach_id, students_per_coach, price_per_session, effective_from FROM ankle_breaker.private_prices WHERE branch_id = %s ORDER BY effective_from",
        (branch_id,),
    )
    hist = {}
    for r in cur.fetchall():
        hist.setdefault((r["coach_id"], r["students_per_coach"]), []).append(r)
    cur.execute("SELECT DISTINCT coach_id FROM ankle_breaker.session_discount_tiers WHERE branch_id = %s AND class_kind = 'private'", (branch_id,))
    ids = {c for c, _ in hist} | {r["coach_id"] for r in cur.fetchall()}
    current = {c["id"] for c in coach_list}
    cur.execute("SELECT id, name, nickname FROM ankle_breaker.staff WHERE id = ANY(%s) ORDER BY name, id", (list(ids),))
    out = []
    for c in cur.fetchall():
        prices = {}
        for n in STUDENTS_PER_COACH:
            h = hist.get((c["id"], n), [])
            now, nxt = _price_at(h, today), _next_after(h, today)
            prices[str(n)] = {
                "price": now["price_per_session"] if now else None,
                "effective_from": now["effective_from"].isoformat() if now else None,
                "next": {"price": nxt["price_per_session"], "effective_from": nxt["effective_from"].isoformat()} if nxt else None,
                "tiers": _private_tiers(cur, branch_id, c["id"], n),
            }
        out.append({"coach_id": c["id"], "name": c["name"], "nickname": c["nickname"], "is_coach": c["id"] in current, "prices": prices})
    return out


def private_price(branch_id, coach_id, students, on):
    """개인 수업 1인당 1세션 가격(수강 등록 19에서 쓴다). 받지 않는 인원 구성이면 None."""
    with get_db() as cur:
        cur.execute(
            """SELECT price_per_session FROM ankle_breaker.private_prices
                WHERE branch_id = %s AND coach_id = %s AND students_per_coach = %s AND effective_from <= %s
                ORDER BY effective_from DESC LIMIT 1""",
            (branch_id, coach_id, students, on),
        )
        r = cur.fetchone()
    return r["price_per_session"] if r else None


def save_private_prices(branch_id, coach_id, data):
    """코치의 인원별 가격을 적용 시작일부터 바꾸고, 인원별 세션 할인 구간(tiers: {"1": [...], ...})을 통째로 바꾼다.
    빈 가격 칸은 그날부터 그 인원 구성을 받지 않는다는 뜻이다. 구간은 이력이 없다(등록된 수강은 할인 내역을 따로 저장)."""
    if coach_id not in _coach_ids(branch_id):
        # 지금 코치가 아니어도 이미 등록된 가격・구간은 고칠 수 있다
        with get_db() as cur:
            cur.execute(
                """SELECT 1 FROM ankle_breaker.private_prices WHERE branch_id = %(b)s AND coach_id = %(c)s
                   UNION ALL SELECT 1 FROM ankle_breaker.session_discount_tiers WHERE branch_id = %(b)s AND coach_id = %(c)s LIMIT 1""",
                {"b": branch_id, "c": coach_id},
            )
            if not cur.fetchone():
                raise _nf("코치")
    f = Form(data)
    since = f.day("effective_from", "적용 시작일", required=True)
    if since and since < kst_today():
        f.errors["effective_from"] = "오늘 이후 날짜를 선택하세요. 이미 등록한 수강 금액은 바뀌지 않습니다."
    raw = data.get("prices") if isinstance(data, dict) else None
    raw = raw if isinstance(raw, dict) else {}
    pf = Form(raw)
    wanted = {n: pf.integer(str(n), f"{n}:1 가격", lo=0, hi=100_000_000) for n in STUDENTS_PER_COACH}
    for k, msg in pf.errors.items():
        f.errors[f"prices.{k}"] = msg
    raw_tiers = data.get("tiers") if isinstance(data, dict) else None
    tiers = None
    if raw_tiers is not None:
        if not isinstance(raw_tiers, dict):
            raise ApiError(400, "VALIDATION_ERROR", "구간을 확인하세요.")
        tiers = {}
        for n in STUDENTS_PER_COACH:
            tiers[n], errs = _clean_tiers(raw_tiers.get(str(n)), f"tiers.{n}", False)
            f.errors.update(errs)
    f.check()
    changed = 0
    with get_db() as cur:
        for n, rows in (tiers or {}).items():
            before_tiers = _private_tiers(cur, branch_id, coach_id, n)
            if before_tiers != [{**t, "rate": float(t["rate"])} for t in rows]:
                changed += 1
                cur.execute(
                    "DELETE FROM ankle_breaker.session_discount_tiers WHERE branch_id = %s AND class_kind = 'private' AND coach_id = %s AND students_per_coach = %s",
                    (branch_id, coach_id, n),
                )
                _insert_tiers(cur, branch_id, rows, coach_id=coach_id, students=n)
        for n, price in wanted.items():
            cur.execute(
                """SELECT price_per_session FROM ankle_breaker.private_prices
                    WHERE branch_id = %s AND coach_id = %s AND students_per_coach = %s AND effective_from < %s
                    ORDER BY effective_from DESC LIMIT 1""",
                (branch_id, coach_id, n, since),
            )
            before = cur.fetchone()
            before = before["price_per_session"] if before else None
            cur.execute(
                "SELECT id, price_per_session FROM ankle_breaker.private_prices "
                "WHERE branch_id = %s AND coach_id = %s AND students_per_coach = %s AND effective_from = %s",
                (branch_id, coach_id, n, since),
            )
            same_day = cur.fetchone()
            if same_day and same_day["price_per_session"] == price:
                continue
            if price == before:
                if same_day:  # 같은 날 바꿨던 것을 되돌림
                    cur.execute("DELETE FROM ankle_breaker.private_prices WHERE id = %s", (same_day["id"],))
                    changed += 1
                continue
            cur.execute(
                """INSERT INTO ankle_breaker.private_prices (branch_id, coach_id, students_per_coach, price_per_session, effective_from)
                   VALUES (%s, %s, %s, %s, %s)
                   ON CONFLICT (branch_id, coach_id, students_per_coach, effective_from) DO UPDATE SET price_per_session = EXCLUDED.price_per_session""",
                (branch_id, coach_id, n, price, since),
            )
            changed += 1
    result = get_pricing(branch_id)
    result["changed"] = changed
    return result


# ── 화면・미리보기・메시지 ──────────────────────────────────────────────

def _preview(branch_id, plans):
    rows = []
    for p in plans:
        if not p["is_active"] or p["price"] is None:
            continue
        cells = []
        for n in PREVIEW_COUNTS:
            c = calculate(branch_id, "group", p["price"], month_counts=[n], discount_table_id=p["discount_table_id"])
            cells.append({"sessions": n, "rate": c["session_discount_rate"], "amount": c["total_amount"]})
        rows.append({"plan_id": p["id"], "name": p["name"], "class_type": p["class_type"], "price": p["price"], "cells": cells,
                     "discount_table_name": p["discount_table_name"]})
    return rows


def _prepay_notes(cur, plans):
    """가격표가 쓰는 할인 레코드별 3개월 선등록 안내: [{table, rate, min_sessions, plans}]"""
    notes = {}
    for p in plans:
        if not p["is_active"] or not p["discount_table_id"]:
            continue
        tiers = [t for t in _table_tiers(cur, p["discount_table_id"]) if t["prepay_rate"]]
        if not tiers:
            continue
        n = notes.setdefault(p["discount_table_id"], {"table": p["discount_table_name"], "rate": max(t["prepay_rate"] for t in tiers),
                                                       "min_sessions": min(t["min_sessions"] for t in tiers), "plans": []})
        n["plans"].append(p["name"])
    return list(notes.values())


def get_pricing(branch_id):
    today = kst_today()
    coach_list = coaches(branch_id)
    with get_db() as cur:
        plans = _plans(cur, branch_id, today)
        private = _private(cur, branch_id, coach_list, today)
        tables = [{"id": t["id"], "name": t["name"], "is_active": t["is_active"], "tiers": t["tiers"]} for t in _tables(cur, branch_id)]
        prepay = _prepay_notes(cur, plans)
    return {
        "plans": plans,
        "private": private,
        "coaches": coach_list,
        "discount_tables": tables,
        "students_per_coach": list(STUDENTS_PER_COACH),
        "preview": _preview(branch_id, plans),
        "preview_counts": list(PREVIEW_COUNTS),
        "prepay_notes": prepay,
    }


def price_table_text(branch_id):
    """메시지 #{가격표}: 미리보기와 같은 내용을 글로."""
    p = get_pricing(branch_id)
    if not p["preview"]:
        return ""
    lines = ["[그룹 수업] 1세션 정가 기준, 세션 할인 적용 후"]
    for r in p["preview"]:
        parts = []
        for c in r["cells"]:
            label = "1회" if c["sessions"] == 1 else f"월 {c['sessions']}회"
            parts.append(f"{label} {_won(c['amount'])}" + (f"({_rate_text(c['rate'])})" if c["rate"] else ""))
        lines.append(f"- {r['name']}: " + " / ".join(parts))
    for n in p["prepay_notes"]:
        lines.append(f"※ {', '.join(n['plans'])}: 3개월 선등록 시 {_rate_text(n['rate'])} 할인(월 {n['min_sessions']}회 이상)")
    return "\n".join(lines)


def send_price_table(branch_id, data):
    f = Form(data)
    name = f.text("name", "받는 사람", 50, required=True)
    phone = f.phone("phone")
    if not phone:
        f.errors["phone"] = "연락처를 입력하세요."
    f.check()
    text = price_table_text(branch_id)
    if not text:
        raise ApiError(409, "CONFLICT", "보낼 가격표가 없습니다. 그룹 가격표를 먼저 등록하세요.")
    log_ids = message_service.send("PRICE_TABLE", branch_id, [{"name": name, "phone": phone, "variables": {"가격표": text, "이름": name}}],
                                   source_type="price_table", raise_config_error=True)
    with get_db() as cur:
        cur.execute("SELECT status, fail_reason FROM ankle_breaker.message_logs WHERE id = ANY(%s)", (log_ids or [0],))
        logs = cur.fetchall()
    return {"sent": len(log_ids or []), "logs": logs}
