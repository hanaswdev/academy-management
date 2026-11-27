"""긴급연락처(25_EMERGENCY.md). 지점별, 코치용 모바일 화면.

- 일반: 원장・지점장・매니저(스태프 정보에서, 여기서는 읽기만) + 공공기관・병원・기타 연락처(emergency_contacts).
  공공기관 연락처는 지점의 코치 누구나 추가・수정・삭제하고, 바뀔 때마다 이력(emergency_contact_logs)을 남긴다.
- 내 학생: 내가 맡은 그룹 수업(group_classes.coach_id)・개인 레슨(enrollments.coach_id)의 현재 수강 중인 학생.
  원장・지점장・매니저는 지점의 현재 수강 중인 학생 전체. 미성년은 보호자, 성인은 본인에게 전화한다.
- 오늘 셔틀: shuttle_service.riders_on(branch_id, day) (21). 아직 없으면 빈 목록.
- 오늘 대회: 오늘 열리는 대회・시합의 선수(본인・보호자)와 동반자.
- 차량: 차량별 보험회사 사고접수 연락처, 최근 정비업체 + 지점 정비업체 목록.
"""
import importlib

from flask import g

from handler.db_handler import get_db
from handler.response_handler import ApiError, iso
from services import enrollment_service, member_service
from utils.clock import today as kst_today
from utils.forms import Form

CATEGORIES = {"public": "공공기관", "hospital": "병원", "etc": "기타"}
STAFF_ROLES = {"owner": "원장", "branch_manager": "지점장", "manager": "매니저"}
DEFAULTS = (("112 경찰", "112", 1), ("119 소방・구급", "119", 2))
LOG_ACTIONS = {"create": "추가", "update": "수정", "delete": "삭제"}
# 현재 수강 중으로 보는 등록 상태(남은 회차가 있을 때)
LIVE = ("waiting_payment", "paid")


def _actor():
    return g.current_user


# ── 일반: 스태프 ─────────────────────────────────────────────────────────

def staff_contacts(branch_id):
    """원장 + 이 지점의 지점장・매니저(활성, 연락처가 있는 사람)"""
    with get_db() as cur:
        cur.execute(
            """
            SELECT s.id, s.name, s.phone,
                   CASE WHEN s.role = 'owner' THEN 'owner' ELSE sb.role END AS role
              FROM ankle_breaker.staff s
              LEFT JOIN ankle_breaker.staff_branches sb ON sb.staff_id = s.id AND sb.branch_id = %s
             WHERE s.is_active AND s.phone IS NOT NULL AND s.phone <> ''
               AND (s.role = 'owner' OR sb.role IN ('branch_manager', 'manager'))
             ORDER BY CASE WHEN s.role = 'owner' THEN 0 WHEN sb.role = 'branch_manager' THEN 1 ELSE 2 END, s.name, s.id
            """,
            (branch_id,),
        )
        rows = cur.fetchall()
    return [{"id": r["id"], "name": r["name"], "role": r["role"], "role_label": STAFF_ROLES[r["role"]], "phone": r["phone"]}
            for r in rows]


# ── 일반: 공공기관・병원 연락처 ──────────────────────────────────────────

def _contact(r):
    return {
        "id": r["id"], "category": r["category"], "category_label": CATEGORIES[r["category"]],
        "name": r["name"], "phone": r["phone"], "memo": r["memo"], "sort_order": r["sort_order"],
        "updated_by_name": r.get("updated_by_name"), "updated_at": iso(r["updated_at"]),
    }


def _seed(cur, branch_id):
    """한 번도 손대지 않은 지점(나중에 생긴 지점)에 112・119를 넣는다."""
    cur.execute(
        """SELECT EXISTS (SELECT 1 FROM ankle_breaker.emergency_contacts WHERE branch_id = %s)
               OR EXISTS (SELECT 1 FROM ankle_breaker.emergency_contact_logs WHERE branch_id = %s) AS touched""",
        (branch_id, branch_id),
    )
    if cur.fetchone()["touched"]:
        return
    for name, phone, order in DEFAULTS:
        cur.execute(
            "INSERT INTO ankle_breaker.emergency_contacts (branch_id, category, name, phone, sort_order) VALUES (%s, 'public', %s, %s, %s)",
            (branch_id, name, phone, order),
        )


def list_contacts(branch_id):
    with get_db() as cur:
        _seed(cur, branch_id)
        cur.execute(
            """SELECT c.*, s.name AS updated_by_name FROM ankle_breaker.emergency_contacts c
                 LEFT JOIN ankle_breaker.staff s ON s.id = c.updated_by
                WHERE c.branch_id = %s
                ORDER BY CASE c.category WHEN 'public' THEN 0 WHEN 'hospital' THEN 1 ELSE 2 END, c.sort_order, c.id""",
            (branch_id,),
        )
        return [_contact(r) for r in cur.fetchall()]


def _last_log(cur, branch_id):
    cur.execute(
        "SELECT * FROM ankle_breaker.emergency_contact_logs WHERE branch_id = %s ORDER BY created_at DESC, id DESC LIMIT 1",
        (branch_id,),
    )
    r = cur.fetchone()
    return _log(r) if r else None


def _log(r):
    return {
        "id": r["id"], "contact_id": r["contact_id"], "action": r["action"], "action_label": LOG_ACTIONS[r["action"]],
        "name": r["name"], "detail": r["detail"], "staff_name": r["staff_name"], "created_at": iso(r["created_at"]),
    }


def list_logs(branch_id, limit=100):
    with get_db() as cur:
        cur.execute(
            "SELECT * FROM ankle_breaker.emergency_contact_logs WHERE branch_id = %s ORDER BY created_at DESC, id DESC LIMIT %s",
            (branch_id, limit),
        )
        return [_log(r) for r in cur.fetchall()]


def _values(data):
    f = Form(data)
    v = {
        "category": f.choice("category", "구분", tuple(CATEGORIES), default="public"),
        "name": f.text("name", "이름", 50, required=True),
        "phone": f.phone("phone"),
        "memo": f.text("memo", "메모", 200),
        "sort_order": f.integer("sort_order", "순서", 0, 9999),
    }
    if not v["phone"] and "phone" not in f.errors:
        f.errors["phone"] = "연락처를 입력하세요."
    f.check()
    v["sort_order"] = v["sort_order"] or 0
    return v


def _write_log(cur, branch_id, contact_id, action, name, detail):
    u = _actor()
    cur.execute(
        """INSERT INTO ankle_breaker.emergency_contact_logs (branch_id, contact_id, action, name, detail, staff_id, staff_name)
           VALUES (%s, %s, %s, %s, %s, %s, %s)""",
        (branch_id, contact_id, action, name, (detail or "")[:500] or None, u["id"], u["name"]),
    )


def _describe(v):
    parts = [CATEGORIES[v["category"]], v["phone"]]
    if v.get("memo"):
        parts.append(v["memo"])
    return " · ".join(parts)


_FIELD_LABELS = (("category", "구분"), ("name", "이름"), ("phone", "연락처"), ("memo", "메모"), ("sort_order", "순서"))


def _diff(old, new):
    out = []
    for key, label in _FIELD_LABELS:
        a, b = old[key], new[key]
        if (a or None) != (b or None) and not (key == "sort_order" and (a or 0) == (b or 0)):
            if key == "category":
                a, b = CATEGORIES[a], CATEGORIES[b]
            out.append(f"{label}: {a or '-'} → {b or '-'}")
    return ", ".join(out)


def _get(cur, branch_id, cid, lock=False):
    cur.execute(
        "SELECT * FROM ankle_breaker.emergency_contacts WHERE id = %s AND branch_id = %s" + (" FOR UPDATE" if lock else ""),
        (cid, branch_id),
    )
    r = cur.fetchone()
    if not r:
        raise ApiError(404, "NOT_FOUND", "연락처를 찾을 수 없습니다.")
    return r


def create_contact(branch_id, data):
    v = _values(data)
    uid = _actor()["id"]
    with get_db() as cur:
        _seed(cur, branch_id)
        if (data or {}).get("sort_order") in (None, ""):
            cur.execute(
                "SELECT COALESCE(max(sort_order), 0) + 1 AS n FROM ankle_breaker.emergency_contacts WHERE branch_id = %s AND category = %s",
                (branch_id, v["category"]),
            )
            v["sort_order"] = cur.fetchone()["n"]
        cur.execute(
            """INSERT INTO ankle_breaker.emergency_contacts (branch_id, category, name, phone, memo, sort_order, created_by, updated_by)
               VALUES (%s, %s, %s, %s, %s, %s, %s, %s) RETURNING id""",
            (branch_id, v["category"], v["name"], v["phone"], v["memo"], v["sort_order"], uid, uid),
        )
        cid = cur.fetchone()["id"]
        _write_log(cur, branch_id, cid, "create", v["name"], _describe(v))
    return {"id": cid}


def update_contact(branch_id, cid, data):
    v = _values(data)
    with get_db() as cur:
        old = _get(cur, branch_id, cid, lock=True)
        if (data or {}).get("sort_order") in (None, ""):
            v["sort_order"] = old["sort_order"]
        detail = _diff(old, v)
        if not detail:
            return {"id": cid, "changed": False}
        cur.execute(
            """UPDATE ankle_breaker.emergency_contacts
                  SET category = %s, name = %s, phone = %s, memo = %s, sort_order = %s, updated_by = %s WHERE id = %s""",
            (v["category"], v["name"], v["phone"], v["memo"], v["sort_order"], _actor()["id"], cid),
        )
        _write_log(cur, branch_id, cid, "update", v["name"], detail)
    return {"id": cid, "changed": True}


def delete_contact(branch_id, cid):
    with get_db() as cur:
        old = _get(cur, branch_id, cid, lock=True)
        _write_log(cur, branch_id, cid, "delete", old["name"], _describe(old))
        cur.execute("DELETE FROM ankle_breaker.emergency_contacts WHERE id = %s", (cid,))
    return {"id": cid}


# ── 학생 카드 ────────────────────────────────────────────────────────────

def _guardians(cur, member_ids):
    if not member_ids:
        return {}
    cur.execute(
        """SELECT member_id, name, phone, relation, is_primary FROM ankle_breaker.member_guardians
            WHERE member_id = ANY(%s) AND phone IS NOT NULL AND phone <> ''
            ORDER BY member_id, is_primary DESC, id""",
        (list(member_ids),),
    )
    out = {}
    for r in cur.fetchall():
        out.setdefault(r["member_id"], []).append(r)
    return out


def _who(name, relation, fallback):
    rel = relation or fallback
    return f"{rel} {name}" if name else rel


def _card(m, guardians, sub=None):
    """학생 한 명의 연락 카드. targets: 카드를 누르면 걸 번호(여럿이면 선택 시트), extras: 시트에 함께 보이는 번호."""
    a = member_service.age(m["birth_date"])
    adult = a is not None and a >= member_service.ADULT_AGE
    gs = [{"label": _who(x["name"], x["relation"], "보호자"), "phone": x["phone"], "kind": "guardian", "is_primary": x["is_primary"]}
          for x in guardians]
    self_ = [{"label": "본인", "phone": m["phone"], "kind": "self", "is_primary": False}] if m["phone"] else []
    targets, extras = (self_, gs) if adult or not gs else (gs, self_)
    if not targets:
        targets, extras = extras, []
    return {
        "member_id": m["id"], "name": m["name"], "age": a, "is_adult": adult, "sub": sub,
        "health_note": m.get("health_note") or None, "targets": targets, "extras": extras,
    }


def _cards(cur, members, subs=None):
    gmap = _guardians(cur, [m["id"] for m in members])
    subs = subs or {}
    return [_card(m, gmap.get(m["id"], []), subs.get(m["id"])) for m in members]


def my_students(branch_id, all_students=None):
    """현재 수강 중인 학생(내 수업, 매니저는 지점 전체). 이름순."""
    uid = _actor()["id"]
    if all_students is None:
        all_students = enrollment_service.is_manager(branch_id)
    with get_db() as cur:
        cur.execute(
            """SELECT e.id, e.member_id FROM ankle_breaker.enrollments e
                 JOIN ankle_breaker.members m ON m.id = e.member_id
                 LEFT JOIN ankle_breaker.group_classes gc ON gc.id = e.group_class_id
                WHERE e.branch_id = %s AND e.status IN %s AND m.is_active
                  AND (%s OR (e.class_kind = 'group' AND gc.coach_id = %s) OR (e.class_kind = 'private' AND e.coach_id = %s))""",
            (branch_id, LIVE, all_students, uid, uid),
        )
        cand = {r["id"]: r["member_id"] for r in cur.fetchall()}
        if not cand:
            return []
        sums = enrollment_service.summaries(cur, set(cand.values()))
        labels = {}
        for mid, ens in sums.items():
            for e in ens:
                if e["id"] in cand and e["status"] in LIVE and e["remaining"] > 0:
                    labels.setdefault(mid, []).append(e["label"])
        if not labels:
            return []
        cur.execute(
            "SELECT id, name, birth_date, phone, health_note FROM ankle_breaker.members WHERE id = ANY(%s) ORDER BY name, id",
            (list(labels),),
        )
        members = cur.fetchall()
        return _cards(cur, members, {mid: " · ".join(dict.fromkeys(ls)) for mid, ls in labels.items()})


def search_students(branch_id, q, limit=30):
    """지점의 활성 멤버 이름 검색(내 학생이 아니어도 연락할 수 있게)"""
    q = (q or "").strip()
    if not q:
        return []
    with get_db() as cur:
        cur.execute(
            """SELECT id, name, birth_date, phone, health_note FROM ankle_breaker.members
                WHERE branch_id = %s AND is_active AND name ILIKE %s ORDER BY name, id LIMIT %s""",
            (branch_id, f"%{q}%", limit),
        )
        return _cards(cur, cur.fetchall())


# ── 오늘 셔틀 ────────────────────────────────────────────────────────────

def _riders_fn():
    try:
        mod = importlib.import_module("services.shuttle_service")
    except ImportError:
        return None
    return getattr(mod, "riders_on", None)


def shuttle_today(branch_id, day=None):
    fn = _riders_fn()
    day = day or kst_today()
    if fn is None:
        return {"available": False, "runs": []}
    try:
        runs = fn(branch_id, day) or []
    except ApiError:
        raise
    except Exception:  # 셔틀 기능이 아직 준비 중이면 빈 목록으로 보여 준다
        return {"available": False, "runs": []}
    ids = {r.get("member_id") for run in runs for r in run.get("riders") or [] if r.get("member_id")}
    with get_db() as cur:
        notes = {}
        if ids:
            cur.execute("SELECT id, health_note FROM ankle_breaker.members WHERE id = ANY(%s)", (list(ids),))
            notes = {r["id"]: r["health_note"] for r in cur.fetchall()}
    out = []
    for run in runs:
        riders = []
        for r in run.get("riders") or []:
            targets = []
            if r.get("guardian_phone"):
                targets.append({"label": _who(r.get("guardian_name"), None, "보호자"), "phone": r["guardian_phone"], "kind": "guardian"})
            extras = [{"label": "본인", "phone": r["phone"], "kind": "self"}] if r.get("phone") else []
            if not targets:
                targets, extras = extras, []
            riders.append({
                "member_id": r.get("member_id"), "name": r.get("name"), "sub": r.get("location"),
                "health_note": notes.get(r.get("member_id")) or None, "targets": targets, "extras": extras,
            })
        out.append({
            "route_id": run.get("route_id"), "depart_time": _hm(run.get("depart_time")),
            "direction_label": run.get("direction_label"), "vehicle_label": run.get("vehicle_label"), "riders": riders,
        })
    return {"available": True, "runs": out}


def _hm(t):
    if t is None:
        return None
    if isinstance(t, str):
        return t[:5]
    return t.strftime("%H:%M")


# ── 오늘 대회 ────────────────────────────────────────────────────────────

def competitions_today(branch_id, day=None):
    day = day or kst_today()
    with get_db() as cur:
        cur.execute(
            """SELECT c.id, c.name, c.type, c.venue, c.start_date, c.end_date FROM ankle_breaker.competitions c
                WHERE c.status <> 'cancelled' AND c.start_date <= %s AND c.end_date >= %s
                  AND (c.branch_id = %s OR EXISTS (
                        SELECT 1 FROM ankle_breaker.competition_players p JOIN ankle_breaker.members m ON m.id = p.member_id
                         WHERE p.competition_id = c.id AND m.branch_id = %s))
                ORDER BY c.start_date, c.name, c.id""",
            (day, day, branch_id, branch_id),
        )
        comps = cur.fetchall()
        out = []
        for c in comps:
            cur.execute(
                """SELECT p.id AS player_id, p.back_number, m.id, m.name, m.birth_date, m.phone, m.health_note
                     FROM ankle_breaker.competition_players p JOIN ankle_breaker.members m ON m.id = p.member_id
                    WHERE p.competition_id = %s ORDER BY m.name, m.id""",
                (c["id"],),
            )
            players = cur.fetchall()
            cur.execute(
                "SELECT id, player_id, name, phone FROM ankle_breaker.competition_companions WHERE competition_id = %s ORDER BY id",
                (c["id"],),
            )
            comps_by_player = {}
            for x in cur.fetchall():
                comps_by_player.setdefault(x["player_id"], []).append(x)
            cards = _cards(cur, players)
            rows = []
            for p, card in zip(players, cards):
                compan = [{"id": x["id"], "name": x["name"], "phone": x["phone"]} for x in comps_by_player.get(p["player_id"], [])]
                bits = [f"#{p['back_number']}"] if p["back_number"] is not None else []
                bits.append("동반자 " + ", ".join(x["name"] for x in compan) if compan else "동반자 없음")
                self_ = {"label": "본인", "phone": p["phone"], "kind": "self"} if p["phone"] else None
                guard = [t for t in card["targets"] + card["extras"] if t["kind"] == "guardian"]
                rows.append({**card, "sub": " · ".join(bits), "self": self_, "guardians": guard, "companions": compan})
            out.append({
                "id": c["id"], "name": c["name"], "type": c["type"], "type_label": "대회" if c["type"] == "tournament" else "시합",
                "venue": c["venue"], "players": rows,
            })
    return out


# ── 차량 ────────────────────────────────────────────────────────────────

def vehicles(branch_id, day=None):
    day = day or kst_today()
    with get_db() as cur:
        cur.execute(
            """SELECT v.id, v.plate_no, v.model,
                      ins.insurer, ins.contact_phone, ins.end_date AS ins_end,
                      sh.name AS shop_name, sh.phone AS shop_phone
                 FROM ankle_breaker.vehicles v
                 LEFT JOIN LATERAL (
                      SELECT i.insurer, i.contact_phone, i.end_date FROM ankle_breaker.vehicle_insurances i
                       WHERE i.vehicle_id = v.id
                       ORDER BY (i.start_date <= %s AND i.end_date >= %s) DESC, i.end_date DESC, i.id DESC LIMIT 1
                 ) ins ON true
                 LEFT JOIN LATERAL (
                      SELECT s.name, s.phone FROM ankle_breaker.vehicle_maintenance_records r
                        JOIN ankle_breaker.vehicle_shops s ON s.id = r.shop_id
                       WHERE r.vehicle_id = v.id ORDER BY r.maintained_on DESC, r.id DESC LIMIT 1
                 ) sh ON true
                WHERE v.branch_id = %s AND v.is_active
                ORDER BY v.model, v.plate_no""",
            (day, day, branch_id),
        )
        vs = [{
            "id": r["id"], "name": f"{r['model']} {r['plate_no']}", "insurer": r["insurer"], "insurer_phone": r["contact_phone"],
            "insurance_expired": bool(r["ins_end"] and r["ins_end"] < day), "shop_name": r["shop_name"], "shop_phone": r["shop_phone"],
        } for r in cur.fetchall()]
        cur.execute(
            """SELECT id, name, phone, address, address_detail, note FROM ankle_breaker.vehicle_shops
                WHERE branch_id = %s AND is_active AND phone IS NOT NULL AND phone <> '' ORDER BY name, id""",
            (branch_id,),
        )
        shops = [{"id": r["id"], "name": r["name"], "phone": r["phone"],
                  "address": " ".join(x for x in (r["address"], r["address_detail"]) if x) or None} for r in cur.fetchall()]
    return {"vehicles": vs, "shops": shops}


# ── 전체 ────────────────────────────────────────────────────────────────

def overview(branch_id):
    day = kst_today()
    manager = enrollment_service.is_manager(branch_id)
    contacts = list_contacts(branch_id)
    with get_db() as cur:
        last = _last_log(cur, branch_id)
    return {
        "today": day.isoformat(), "is_manager": manager,
        "general": {"staff": staff_contacts(branch_id), "contacts": contacts, "last_log": last},
        "students": my_students(branch_id, manager),
        "shuttle": shuttle_today(branch_id, day),
        "competitions": competitions_today(branch_id, day),
        "vehicles": vehicles(branch_id, day),
        "categories": [{"value": k, "label": v} for k, v in CATEGORIES.items()],
    }

