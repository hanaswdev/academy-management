"""상담 (20_COUNSEL.md). 지점별.

- 상태: consulting(상담중) · trial_scheduled(체험예약) · registered(등록) · not_registered(미등록, 사유).
  체험 등록・수강 등록을 하면 연결된 멤버의 상담 상태가 자동으로 바뀐다(enrollment_service._counsel_status).
- 멤버 등록은 19의 멤버 등록 화면을 상담 데이터로 채워서 연다(members.counsel_id로 연결).
- 상담만 받은 단계도 개인정보 수집・이용 동의(구두, 일시)를 받는다.
"""
import re
from datetime import datetime

from flask import g

from handler.db_handler import get_db
from handler.response_handler import ApiError, iso
from services import member_service, message_service
from utils.clock import KST, today as kst_today
from utils.forms import Form

CHANNELS = {"phone": "전화", "visit": "방문", "kakao": "카카오 채널", "other": "기타"}
RELATIONS = {"self": "본인", "father": "부", "mother": "모", "grandfather": "조부", "grandmother": "조모", "other": "기타"}
SOURCES = {
    "kakao": "카카오 채널", "youtube": "유튜브", "instagram": "인스타그램", "naver": "네이버", "web": "웹 검색",
    "referral": "지인 소개", "brochure": "전단지", "banner": "현수막", "walk_in": "지나가다", "other": "기타",
}
STATUSES = {"consulting": "상담중", "trial_scheduled": "체험예약", "registered": "등록", "not_registered": "미등록"}
PAGE_SIZE = 20


def _digits(v):
    return re.sub(r"[^0-9]", "", v) if v else None


def _d(v):
    return v.isoformat() if v else None


_SELECT = """
SELECT c.*, st.name AS staff_name, m.name AS member_name,
       CASE c.source_ref_type WHEN 'brochure' THEN (SELECT title FROM ankle_breaker.brochures WHERE id = c.source_ref_id)
                              WHEN 'banner' THEN (SELECT title FROM ankle_breaker.banners WHERE id = c.source_ref_id) END AS source_ref_name
  FROM ankle_breaker.counsels c
  LEFT JOIN ankle_breaker.staff st ON st.id = c.staff_id
  LEFT JOIN ankle_breaker.members m ON m.id = c.member_id
"""


def _out(r):
    return {
        "id": r["id"], "counseled_at": iso(r["counseled_at"]), "channel": r["channel"], "counselor_name": r["counselor_name"],
        "phone": r["phone"], "relation": r["relation"], "student_name": r["student_name"],
        "student_birth_date": _d(r["student_birth_date"]), "student_age": member_service.age(r["student_birth_date"]),
        "student_gender": r["student_gender"], "student_phone": r["student_phone"],
        "source": r["source"], "source_ref_type": r["source_ref_type"], "source_ref_id": r["source_ref_id"], "source_ref_name": r["source_ref_name"],
        "interest": r["interest"], "content": r["content"], "staff_id": r["staff_id"], "staff_name": r["staff_name"],
        "next_contact_on": _d(r["next_contact_on"]), "status": r["status"], "not_registered_reason": r["not_registered_reason"],
        "member_id": r["member_id"], "member_name": r["member_name"], "privacy_agreed_at": iso(r["privacy_agreed_at"]),
        "overdue": bool(r["next_contact_on"] and r["next_contact_on"] <= kst_today() and r["status"] in ("consulting", "trial_scheduled")),
    }


def _get(cur, branch_id, cid, lock=False):
    cur.execute(_SELECT + " WHERE c.id = %s AND c.branch_id = %s" + (" FOR UPDATE OF c" if lock else ""), (cid, branch_id))
    r = cur.fetchone()
    if not r:
        raise ApiError(404, "NOT_FOUND", "상담을 찾을 수 없습니다.")
    return r


def list_counsels(branch_id, args):
    f = Form(args)
    start = f.day("from", "시작일")
    end = f.day("to", "종료일")
    f.check()
    status = args.get("status") or None
    source = args.get("source") or None
    staff = args.get("staff_id") or None
    q = (args.get("q") or "").strip()
    qd = _digits(q) or ""
    page = max(1, int(args.get("page") or 1)) if str(args.get("page") or "1").isdigit() else 1
    where = ["c.branch_id = %(b)s"]
    if status in STATUSES:
        where.append("c.status = %(status)s")
    if source in SOURCES:
        where.append("c.source = %(source)s")
    if staff and str(staff).isdigit():
        where.append("c.staff_id = %(staff)s")
    if start:
        where.append("(c.counseled_at AT TIME ZONE 'Asia/Seoul')::date >= %(start)s")
    if end:
        where.append("(c.counseled_at AT TIME ZONE 'Asia/Seoul')::date <= %(end)s")
    if q:
        where.append("(c.counselor_name ILIKE %(ql)s OR c.student_name ILIKE %(ql)s OR (%(qd)s <> '' AND (c.phone LIKE %(qdl)s OR c.student_phone LIKE %(qdl)s)))")
    params = {"b": branch_id, "status": status, "source": source, "staff": int(staff) if staff and str(staff).isdigit() else None,
              "start": start, "end": end, "ql": f"%{q}%", "qd": qd, "qdl": f"%{qd}%"}
    with get_db() as cur:
        cur.execute(f"SELECT count(*) AS n FROM ankle_breaker.counsels c WHERE {' AND '.join(where)}", params)
        total = cur.fetchone()["n"]
        cur.execute(
            _SELECT + f" WHERE {' AND '.join(where)} ORDER BY c.counseled_at DESC, c.id DESC LIMIT {PAGE_SIZE} OFFSET {(page - 1) * PAGE_SIZE}",
            params,
        )
        items = [_out(r) for r in cur.fetchall()]
        cur.execute(
            """SELECT count(*) AS n FROM ankle_breaker.counsels WHERE branch_id = %s AND status IN ('consulting', 'trial_scheduled')
                AND next_contact_on <= %s""",
            (branch_id, kst_today()),
        )
        overdue = cur.fetchone()["n"]
    return {"items": items, "total": total, "page": page, "page_size": PAGE_SIZE, "overdue": overdue}


def get_counsel(branch_id, cid):
    with get_db() as cur:
        r = _get(cur, branch_id, cid)
        cur.execute(
            """SELECT n.*, st.name AS staff_name FROM ankle_breaker.counsel_notes n LEFT JOIN ankle_breaker.staff st ON st.id = n.staff_id
                WHERE n.counsel_id = %s ORDER BY n.noted_at, n.id""",
            (cid,),
        )
        notes = [{"id": n["id"], "noted_at": iso(n["noted_at"]), "content": n["content"], "staff_id": n["staff_id"],
                  "staff_name": n["staff_name"]} for n in cur.fetchall()]
        history = _history(cur, branch_id, r["phone"], r["student_phone"], exclude=cid)
    return {**_out(r), "notes": notes, "history": history}


def _history(cur, branch_id, phone, student_phone=None, exclude=None):
    phones = [p for p in (phone, student_phone) if p]
    if not phones:
        return []
    cur.execute(
        _SELECT + """ WHERE c.branch_id = %s AND c.id <> %s AND (c.phone = ANY(%s) OR c.student_phone = ANY(%s))
                      ORDER BY c.counseled_at DESC LIMIT 10""",
        (branch_id, exclude or 0, phones, phones),
    )
    return [_out(x) for x in cur.fetchall()]


def history(branch_id, phone):
    """등록 창: 같은 연락처의 이전 상담"""
    phone = _digits(phone)
    if not phone or len(phone) < 9:
        return []
    with get_db() as cur:
        return _history(cur, branch_id, phone)


def options(branch_id):
    with get_db() as cur:
        cur.execute("SELECT id, title AS name FROM ankle_breaker.brochures WHERE branch_id = %s ORDER BY id DESC", (branch_id,))
        brochures = cur.fetchall()
        cur.execute("SELECT id, title AS name FROM ankle_breaker.banners WHERE branch_id = %s ORDER BY id DESC", (branch_id,))
        banners = cur.fetchall()
        cur.execute(
            """SELECT DISTINCT s.id, s.name FROM ankle_breaker.staff s LEFT JOIN ankle_breaker.staff_branches sb ON sb.staff_id = s.id
                WHERE s.is_active AND (sb.branch_id = %s OR s.role = 'owner') ORDER BY s.name""",
            (branch_id,),
        )
        staff = cur.fetchall()
    return {"brochures": brochures, "banners": banners, "staff": staff}


def _ts(f, key, label, required=False):
    v = f.data.get(key)
    if v in (None, ""):
        if required:
            f.errors[key] = f"{label}을(를) 입력하세요."
        return None
    try:
        t = datetime.fromisoformat(str(v))
    except ValueError:
        f.errors[key] = f"{label}이(가) 올바르지 않습니다."
        return None
    return t if t.tzinfo else t.replace(tzinfo=KST)


def _values(branch_id, data):
    f = Form(data)
    v = {
        "counseled_at": _ts(f, "counseled_at", "상담일시", required=True),
        "channel": f.choice("channel", "상담 방법", tuple(CHANNELS), default="phone"),
        "counselor_name": f.text("counselor_name", "상담자 이름", 50, required=True),
        "phone": f.phone("phone"),
        "relation": f.choice("relation", "학생과의 관계", tuple(RELATIONS)),
        "student_name": f.text("student_name", "학생 이름", 50),
        "student_birth_date": f.day("student_birth_date", "학생 생년월일"),
        "student_gender": f.choice("student_gender", "학생 성별", (None, "", "male", "female"), default=None) or None,
        "student_phone": f.phone("student_phone"),
        "source": f.choice("source", "상담 경로", tuple(SOURCES)),
        "source_ref_id": f.ref("source_ref_id", "전단지・현수막"),
        "interest": f.text("interest", "관심 수업", 100),
        "content": f.text("content", "상담 내용", 5000),
        "staff_id": f.ref("staff_id", "담당자"),
        "next_contact_on": f.day("next_contact_on", "다음 연락일"),
        "privacy_agreed_at": _ts(f, "privacy_agreed_at", "개인정보 동의 일시"),
    }
    if not f.data.get("phone"):
        f.errors["phone"] = "연락처를 입력하세요."
    if not v["privacy_agreed_at"]:
        f.errors["privacy_agreed_at"] = "연락처를 저장하려면 개인정보 수집・이용 동의(상담 목적)가 필요합니다."
    if v["student_birth_date"] and v["student_birth_date"] > kst_today():
        f.errors["student_birth_date"] = "생년월일을 확인하세요."
    if v["relation"] == "self":
        v["student_name"] = v["counselor_name"]
        v["student_phone"] = v["phone"]
    elif not v["student_name"] and "relation" not in f.errors:
        f.errors["student_name"] = "학생 이름을 입력하세요."
    f.check()
    v["phone"] = _digits(v["phone"])
    v["student_phone"] = _digits(v["student_phone"])
    v["source_ref_type"] = v["source"] if v["source"] in ("brochure", "banner") and v["source_ref_id"] else None
    if not v["source_ref_type"]:
        v["source_ref_id"] = None
    else:
        with get_db() as cur:
            cur.execute(f"SELECT 1 FROM ankle_breaker.{v['source_ref_type']}s WHERE id = %s AND branch_id = %s", (v["source_ref_id"], branch_id))
            if not cur.fetchone():
                raise ApiError(400, "VALIDATION_ERROR", "입력값을 확인하세요.", {"source_ref_id": "전단지・현수막을 확인하세요."})
    v["staff_id"] = v["staff_id"] or g.current_user["id"]
    return v


_COLS = ("counseled_at", "channel", "counselor_name", "phone", "relation", "student_name", "student_birth_date", "student_gender",
         "student_phone", "source", "source_ref_type", "source_ref_id", "interest", "content", "staff_id", "next_contact_on", "privacy_agreed_at")


def create_counsel(branch_id, data):
    v = _values(branch_id, data)
    with get_db() as cur:
        cur.execute(
            f"""INSERT INTO ankle_breaker.counsels (branch_id, {', '.join(_COLS)}, created_by)
                VALUES (%s, {', '.join(['%s'] * len(_COLS))}, %s) RETURNING id""",
            [branch_id] + [v[c] for c in _COLS] + [g.current_user["id"]],
        )
        cid = cur.fetchone()["id"]
    return get_counsel(branch_id, cid)


def update_counsel(branch_id, cid, data):
    v = _values(branch_id, data)
    with get_db() as cur:
        _get(cur, branch_id, cid, lock=True)
        cur.execute(f"UPDATE ankle_breaker.counsels SET {', '.join(f'{c} = %s' for c in _COLS)} WHERE id = %s", [v[c] for c in _COLS] + [cid])
    return get_counsel(branch_id, cid)


def set_status(branch_id, cid, data):
    f = Form(data)
    status = f.choice("status", "상태", tuple(STATUSES))
    reason = f.text("not_registered_reason", "미등록 사유", 255, required=data.get("status") == "not_registered")
    next_on = f.day("next_contact_on", "다음 연락일")
    f.check()
    with get_db() as cur:
        r = _get(cur, branch_id, cid, lock=True)
        if status == "registered" and not r["member_id"]:
            raise ApiError(409, "CONFLICT", "멤버 등록을 먼저 하세요.")
        cur.execute(
            """UPDATE ankle_breaker.counsels SET status = %s, not_registered_reason = %s,
                      next_contact_on = CASE WHEN %s IN ('registered', 'not_registered') THEN NULL ELSE COALESCE(%s, next_contact_on) END
                WHERE id = %s""",
            (status, reason if status == "not_registered" else None, status, next_on, cid),
        )
    return get_counsel(branch_id, cid)


def delete_counsel(branch_id, cid):
    """후속 상담 기록까지 지운다. 연결된 멤버는 남는다(연결만 끊김)."""
    with get_db() as cur:
        _get(cur, branch_id, cid, lock=True)
        cur.execute("UPDATE ankle_breaker.members SET counsel_id = NULL WHERE counsel_id = %s", (cid,))
        cur.execute("DELETE FROM ankle_breaker.counsels WHERE id = %s", (cid,))
    return {"id": cid}


def add_note(branch_id, cid, data):
    f = Form(data)
    noted_at = _ts(f, "noted_at", "상담일시", required=True)
    content = f.text("content", "상담 내용", 5000, required=True)
    staff_id = f.ref("staff_id", "담당자")
    next_on = f.day("next_contact_on", "다음 연락일")
    f.check()
    with get_db() as cur:
        _get(cur, branch_id, cid, lock=True)
        cur.execute(
            "INSERT INTO ankle_breaker.counsel_notes (counsel_id, noted_at, content, staff_id) VALUES (%s, %s, %s, %s)",
            (cid, noted_at, content, staff_id or g.current_user["id"]),
        )
        if next_on or "next_contact_on" in (data or {}):
            cur.execute("UPDATE ankle_breaker.counsels SET next_contact_on = %s WHERE id = %s", (next_on, cid))
    return get_counsel(branch_id, cid)


def delete_note(branch_id, cid, nid):
    with get_db() as cur:
        _get(cur, branch_id, cid)
        cur.execute("DELETE FROM ankle_breaker.counsel_notes WHERE id = %s AND counsel_id = %s", (nid, cid))
        if not cur.rowcount:
            raise ApiError(404, "NOT_FOUND", "상담 기록을 찾을 수 없습니다.")
    return get_counsel(branch_id, cid)


def send_channel_guide(branch_id, cid):
    with get_db() as cur:
        r = _get(cur, branch_id, cid)
    logs = message_service.send(
        "COUNSEL_CHANNEL_GUIDE", branch_id,
        [{"name": r["counselor_name"], "phone": r["phone"], "member_id": r["member_id"],
          "variables": {"이름": r["counselor_name"], "채널링크": ""}}],
        source_type="counsel", source_id=cid,
    )
    return {"count": len(logs or [])}


def member_prefill(branch_id, cid):
    """멤버 등록 창을 채울 값"""
    with get_db() as cur:
        r = _get(cur, branch_id, cid)
    self_ = r["relation"] == "self"
    return {
        "counsel_id": r["id"], "name": r["student_name"], "birth_date": _d(r["student_birth_date"]), "gender": r["student_gender"],
        "phone": r["student_phone"] or (r["phone"] if self_ else None),
        "guardian_name": None if self_ else r["counselor_name"], "guardian_phone": None if self_ else r["phone"],
        "guardian_relation": None if self_ else RELATIONS.get(r["relation"]),
        "source": r["source"], "privacy_agreed_at": iso(r["privacy_agreed_at"]),
    }
