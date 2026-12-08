"""멤버 (19_MEMBERS.md). 지점별.

- 멤버 상태는 수강 등록 기록으로 계산한다(직접 바꾸지 않는다): none · trial · trial_ended · active · ended.
- 연락처는 숫자만 저장한다. 미성년(만 19세 미만)은 대표 보호자 필수, 만 14세 미만은 보호자 동의 일시 필수.
- 가족: 같은 가족 멤버를 families 한 행으로 묶는다(가족 할인 14).
- 수강 등록・회차 계산은 enrollment_service.
"""
import re
from datetime import datetime

from flask import g

from handler.db_handler import get_db
from handler.response_handler import ApiError, iso
from services import message_service
from utils.clock import KST, today as kst_today
from utils.forms import Form

GENDERS = {"male": "남", "female": "여"}
RELATIONS = ("부", "모", "조부", "조모", "기타")
STATUSES = {"none": "미등록", "trial": "체험중", "trial_ended": "체험종료", "active": "수업중", "ended": "수업종료"}
AGREE_METHODS = {"in_person": "대면", "message": "메시지"}
ADULT_AGE = 19
GUARDIAN_CONSENT_AGE = 14
PAGE_SIZE = 20
PAGE_SIZES = (10, 20, 50, 100)


def _digits(v):
    return re.sub(r"[^0-9]", "", v) if v else None


def _d(v):
    return v.isoformat() if v else None


def age(birth, on=None):
    """만 나이"""
    if not birth:
        return None
    on = on or kst_today()
    return on.year - birth.year - ((on.month, on.day) < (birth.month, birth.day))


_SELECT = """
SELECT m.*, gd.name AS guardian_name, gd.phone AS guardian_phone, gd.relation AS guardian_relation,
       f.name AS family_name
  FROM ankle_breaker.members m
  LEFT JOIN ankle_breaker.member_guardians gd ON gd.member_id = m.id AND gd.is_primary
  LEFT JOIN ankle_breaker.families f ON f.id = m.family_id
"""


def _base(r):
    return {
        "id": r["id"], "branch_id": r["branch_id"], "name": r["name"], "birth_date": _d(r["birth_date"]),
        "age": age(r["birth_date"]), "gender": r["gender"], "phone": r["phone"],
        "guardian_name": r["guardian_name"], "guardian_phone": r["guardian_phone"], "guardian_relation": r["guardian_relation"],
        "school": r["school"], "grade": r["grade"], "address": r["address"], "address_detail": r["address_detail"],
        "family_id": r["family_id"], "family_name": r["family_name"], "source": r["source"], "counsel_id": r["counsel_id"],
        "privacy_agreed_at": iso(r["privacy_agreed_at"]), "privacy_agree_method": r["privacy_agree_method"],
        "guardian_consent_at": iso(r["guardian_consent_at"]), "marketing_agreed_at": iso(r["marketing_agreed_at"]),
        "kakao_channel_joined": r["kakao_channel_joined"], "kakao_channel_checked_at": iso(r["kakao_channel_checked_at"]),
        "memo": r["memo"], "health_note": r.get("health_note"), "is_active": r["is_active"],
    }


def _get(cur, branch_id, mid, lock=False):
    cur.execute(_SELECT + " WHERE m.id = %s AND m.branch_id = %s" + (" FOR UPDATE OF m" if lock else ""), (mid, branch_id))
    r = cur.fetchone()
    if not r:
        raise ApiError(404, "NOT_FOUND", "멤버를 찾을 수 없습니다.")
    return r


def get_member_row(cur, branch_id, mid):
    return _get(cur, branch_id, mid)


def contact(r):
    """메시지 받을 연락처: 미성년(만 19세 미만)은 대표 보호자 먼저, 성인은 본인 먼저. 없으면 다른 쪽."""
    a = age(r.get("birth_date"))
    if a is not None and a < 19:
        return r.get("guardian_phone") or r["phone"]
    return r["phone"] or r.get("guardian_phone")


def member_status(enrollments):
    """수강 등록 요약(enrollment_service.summaries)으로 멤버 상태를 정한다."""
    live = [e for e in enrollments if e["status"] != "cancelled"]
    regular = [e for e in live if not e["is_trial"]]
    trials = [e for e in live if e["is_trial"]]
    if any(e["status"] in ("waiting_payment", "paid") and e["remaining"] > 0 for e in regular):
        return "active"
    if any(e["remaining"] > 0 for e in trials):
        return "trial"
    if regular:
        return "ended"
    if trials:
        return "trial_ended"
    return "none"


# ── 목록 ────────────────────────────────────────────────────────────────

def list_members(branch_id, status=None, q=None, page=1, page_size=None):
    from services import enrollment_service

    q = (q or "").strip()
    qd = _digits(q)
    with get_db() as cur:
        cur.execute(
            _SELECT + """ WHERE m.branch_id = %(b)s AND m.is_active
                 AND (%(q)s = '' OR m.name ILIKE %(ql)s OR (%(qd)s <> '' AND (m.phone LIKE %(qdl)s OR gd.phone LIKE %(qdl)s)))
               ORDER BY m.name, m.id""",
            {"b": branch_id, "q": q, "ql": f"%{q}%", "qd": qd or "", "qdl": f"%{qd}%"},
        )
        rows = cur.fetchall()
        sums = enrollment_service.summaries(cur, [r["id"] for r in rows])
        from services import shuttle_service
        shuttle = shuttle_service.members_with_shuttle(cur, [r["id"] for r in rows])  # 셔틀 여부(21)
    items, counts = [], {k: 0 for k in STATUSES}
    for r in rows:
        ens = sums.get(r["id"], [])
        st = member_status(ens)
        counts[st] += 1
        if status and status != st:
            continue
        shown = [e for e in ens if e["status"] != "cancelled"]
        # 지금 듣는 수업이 있으면 그것만, 없으면 가장 최근 등록 하나
        current = [e for e in shown if e["remaining"] > 0 and e["status"] in ("waiting_payment", "paid")]
        items.append({**_base(r), "status": st, "enrollments": current or shown[:1], "shuttle": r["id"] in shuttle})
    size = page_size if page_size in PAGE_SIZES else PAGE_SIZE
    total = len(items)
    page = min(max(1, int(page or 1)), max(1, -(-total // size)))
    return {
        "items": items[(page - 1) * size: page * size], "total": total, "page": page, "page_size": size,
        "counts": {**counts, "all": sum(counts.values())},
    }


def search(branch_id, q, exclude=None, limit=500):
    """다른 멤버 고르기(가족, 함께 듣는 개인 수업)"""
    q = (q or "").strip()
    qd = _digits(q)
    with get_db() as cur:
        cur.execute(
            _SELECT + """ WHERE m.branch_id = %(b)s AND m.is_active AND m.id <> %(x)s
                 AND (%(q)s = '' OR m.name ILIKE %(ql)s OR (%(qd)s <> '' AND (m.phone LIKE %(qdl)s OR gd.phone LIKE %(qdl)s)))
               ORDER BY m.name, m.id LIMIT %(n)s""",
            {"b": branch_id, "x": exclude or 0, "q": q, "ql": f"%{q}%", "qd": qd or "", "qdl": f"%{qd}%", "n": limit},
        )
        return [{"id": r["id"], "name": r["name"], "age": age(r["birth_date"]), "birth_date": _d(r["birth_date"]),
                 "phone": r["phone"] or r["guardian_phone"], "family_id": r["family_id"]} for r in cur.fetchall()]


def duplicates(branch_id, name, birth_date, phone, exclude=None):
    """같은 이름・생년월일・연락처 멤버(중복 경고)"""
    phone = _digits(phone)
    if not name or not birth_date:
        return []
    with get_db() as cur:
        cur.execute(
            _SELECT + """ WHERE m.branch_id = %s AND m.name = %s AND m.birth_date = %s AND m.id <> %s
                 AND (%s::text IS NULL OR m.phone = %s OR gd.phone = %s)""",
            (branch_id, name.strip(), birth_date, exclude or 0, phone, phone, phone),
        )
        return [{"id": r["id"], "name": r["name"], "birth_date": _d(r["birth_date"]), "phone": r["phone"] or r["guardian_phone"]}
                for r in cur.fetchall()]


# ── 등록・수정 ───────────────────────────────────────────────────────────

def _ts(v):
    if v in (None, ""):
        return None
    try:
        t = datetime.fromisoformat(str(v))
    except ValueError:
        return False
    return t if t.tzinfo else t.replace(tzinfo=KST)


def _values(data, current=None):
    f = Form(data)
    v = {
        "name": f.text("name", "이름", 50, required=True),
        "birth_date": f.day("birth_date", "생년월일", required=True),
        "gender": f.choice("gender", "성별", tuple(GENDERS)),
        "phone": f.phone("phone"),
        "guardian_name": f.text("guardian_name", "보호자 이름", 50),
        "guardian_phone": f.phone("guardian_phone"),
        "guardian_relation": f.text("guardian_relation", "관계", 20),
        "school": f.text("school", "학교", 50),
        "grade": f.text("grade", "학년", 20),
        "address": f.text("address", "주소", 255),
        "address_detail": f.text("address_detail", "세부 주소", 255),
        "source": f.text("source", "가입 경로", 20),
        "memo": f.text("memo", "메모", 2000),
        "health_note": f.text("health_note", "건강 특이사항", 1000),
        "privacy_agree_method": f.choice("privacy_agree_method", "동의 방법", tuple(AGREE_METHODS), default="in_person"),
        "kakao_channel_joined": f.flag("kakao_channel_joined", False),
        "family_member_id": f.ref("family_member_id", "가족"),
        "counsel_id": f.ref("counsel_id", "상담"),
    }
    for key, label in (("privacy_agreed_at", "개인정보 동의 일시"), ("guardian_consent_at", "보호자 동의 일시"), ("marketing_agreed_at", "마케팅 동의 일시")):
        t = _ts(f.data.get(key))
        if t is False:
            f.errors[key] = f"{label}가 올바르지 않습니다."
        v[key] = t or None
    a = age(v["birth_date"]) if v["birth_date"] else None
    if v["birth_date"] and v["birth_date"] > kst_today():
        f.errors["birth_date"] = "생년월일을 확인하세요."
    if a is not None and a >= ADULT_AGE and not v["phone"]:
        f.errors["phone"] = "성인은 본인 연락처가 필요합니다."
    if a is not None and a < ADULT_AGE:
        if not v["guardian_phone"]:
            f.errors["guardian_phone"] = "미성년자는 보호자 연락처가 필요합니다."
        if not v["guardian_relation"]:
            f.errors["guardian_relation"] = "보호자와의 관계를 선택하세요."
    # 메시지 동의는 동의 링크에서 받는다(consent_service). 저장할 때는 "동의 대기"로 둔다.
    in_person = v["privacy_agree_method"] != "message"
    if in_person and not v["privacy_agreed_at"]:
        f.errors["privacy_agreed_at"] = "개인정보 수집・이용 동의가 필요합니다."
    if in_person and a is not None and a < GUARDIAN_CONSENT_AGE and not v["guardian_consent_at"]:
        f.errors["guardian_consent_at"] = "만 14세 미만은 법정대리인(보호자) 동의가 필요합니다."
    f.check()
    v["phone"] = _digits(v["phone"])
    v["guardian_phone"] = _digits(v["guardian_phone"])
    if current is None or v["kakao_channel_joined"] != current["kakao_channel_joined"]:
        v["kakao_channel_checked_at"] = datetime.now(KST) if v["kakao_channel_joined"] or current is not None else None
    else:
        v["kakao_channel_checked_at"] = current["kakao_channel_checked_at"]
    return v


_COLS = ("name", "birth_date", "gender", "phone", "school", "grade", "address", "address_detail", "source",
         "privacy_agreed_at", "privacy_agree_method", "guardian_consent_at", "marketing_agreed_at",
         "kakao_channel_joined", "kakao_channel_checked_at", "memo", "health_note")


def _save_guardian(cur, mid, v):
    cur.execute("DELETE FROM ankle_breaker.member_guardians WHERE member_id = %s AND is_primary", (mid,))
    if v["guardian_phone"]:
        cur.execute(
            "INSERT INTO ankle_breaker.member_guardians (member_id, name, phone, relation) VALUES (%s, %s, %s, %s)",
            (mid, v["guardian_name"], v["guardian_phone"], v["guardian_relation"]),
        )


def _link_family(cur, branch_id, mid, other_id, name):
    """other_id 멤버와 같은 가족으로 묶는다(None이면 가족에서 뺀다)."""
    if not other_id:
        cur.execute("UPDATE ankle_breaker.members SET family_id = NULL WHERE id = %s", (mid,))
        return
    other = _get(cur, branch_id, other_id)
    fid = other["family_id"]
    if not fid:
        cur.execute("INSERT INTO ankle_breaker.families (branch_id, name) VALUES (%s, %s) RETURNING id", (branch_id, f"{other['name']} 가족"))
        fid = cur.fetchone()["id"]
        cur.execute("UPDATE ankle_breaker.members SET family_id = %s WHERE id = %s", (fid, other_id))
    cur.execute("UPDATE ankle_breaker.members SET family_id = %s WHERE id = %s", (fid, mid))


def create_member(branch_id, data):
    v = _values(data)
    send_welcome = bool((data or {}).get("send_welcome"))
    with get_db() as cur:
        if v["counsel_id"]:
            cur.execute("SELECT id, source FROM ankle_breaker.counsels WHERE id = %s AND branch_id = %s FOR UPDATE", (v["counsel_id"], branch_id))
            c = cur.fetchone()
            if not c:
                raise ApiError(400, "VALIDATION_ERROR", "상담을 확인하세요.")
            v["source"] = v["source"] or c["source"]
        cur.execute(
            f"""INSERT INTO ankle_breaker.members (branch_id, {', '.join(_COLS)}, counsel_id, created_by)
                VALUES (%s, {', '.join(['%s'] * len(_COLS))}, %s, %s) RETURNING id""",
            [branch_id] + [v[c] for c in _COLS] + [v["counsel_id"], g.current_user["id"]],
        )
        mid = cur.fetchone()["id"]
        _save_guardian(cur, mid, v)
        if v["family_member_id"]:
            _link_family(cur, branch_id, mid, v["family_member_id"], v["name"])
        if v["counsel_id"]:
            cur.execute("UPDATE ankle_breaker.counsels SET member_id = %s WHERE id = %s", (mid, v["counsel_id"]))
        r = _get(cur, branch_id, mid)
    out = {"member": _base(r), "sent": None}
    if send_welcome and v["privacy_agree_method"] == "message" and not r["privacy_agreed_at"]:
        from services import consent_service

        try:
            out["sent"] = consent_service.send_request(branch_id, mid, soft=True)
        except ApiError as e:
            out["sent"] = {"error": e.message}
    return out


def update_member(branch_id, mid, data):
    with get_db() as cur:
        cur_row = _get(cur, branch_id, mid, lock=True)
        v = _values(data, cur_row)
        cur.execute(
            f"UPDATE ankle_breaker.members SET {', '.join(f'{c} = %s' for c in _COLS)} WHERE id = %s",
            [v[c] for c in _COLS] + [mid],
        )
        _save_guardian(cur, mid, v)
        same = cur_row["family_id"] and v["family_member_id"] and _get(cur, branch_id, v["family_member_id"])["family_id"] == cur_row["family_id"]
        if not same and (v["family_member_id"] or "family_member_id" in (data or {})):
            _link_family(cur, branch_id, mid, v["family_member_id"], v["name"])
        return _base(_get(cur, branch_id, mid))


def set_channel(branch_id, mid, joined):
    with get_db() as cur:
        _get(cur, branch_id, mid, lock=True)
        cur.execute(
            "UPDATE ankle_breaker.members SET kakao_channel_joined = %s, kakao_channel_checked_at = now() WHERE id = %s",
            (bool(joined), mid),
        )
        return _base(_get(cur, branch_id, mid))


def family_members(cur, member_row):
    if not member_row["family_id"]:
        return []
    cur.execute(
        "SELECT id, name, birth_date FROM ankle_breaker.members WHERE family_id = %s AND id <> %s AND is_active ORDER BY birth_date NULLS LAST, id",
        (member_row["family_id"], member_row["id"]),
    )
    return [{"id": r["id"], "name": r["name"], "age": age(r["birth_date"])} for r in cur.fetchall()]


# ── 메시지 ──────────────────────────────────────────────────────────────

def recipient(r, variables=None):
    return {"name": r["name"], "phone": contact(r), "member_id": r["id"], "variables": {"이름": r["name"], **(variables or {})}}


def notify(branch_id, r, trigger, variables=None, automatic=True, soft=False, source=("member", None)):
    """멤버 한 명에게 보낸다. soft면 설정 오류를 돌려주고 저장은 그대로 둔다."""
    if not contact(r):
        return {"error": "연락처가 없어 보내지 못했습니다."} if soft else None
    try:
        logs = message_service.send(trigger, branch_id, [recipient(r, variables)], source_type=source[0],
                                    source_id=source[1] or r["id"], automatic=automatic)
        return {"count": len(logs or [])}
    except ApiError as e:
        if soft:
            return {"error": e.message}
        raise


# ── 상세 ────────────────────────────────────────────────────────────────

def get_member(branch_id, mid):
    from services import coach_students_service, enrollment_service, uniform_service

    with get_db() as cur:
        r = _get(cur, branch_id, mid)
        enrollments = enrollment_service.member_enrollments(cur, branch_id, mid)
        summary = enrollment_service.member_totals(cur, mid)
        cur.execute(
            """SELECT c.id, c.name, c.type, c.start_date, c.end_date, c.venue, c.result_rank, c.fee, c.status,
                      p.fee_status, p.fee_amount, p.back_number, p.position,
                      (SELECT count(DISTINCT s.timeline_id) FROM ankle_breaker.game_player_stats s WHERE s.player_id = p.id) AS games
                 FROM ankle_breaker.competition_players p JOIN ankle_breaker.competitions c ON c.id = p.competition_id
                WHERE p.member_id = %s AND c.status <> 'cancelled' ORDER BY c.start_date DESC""",
            (mid,),
        )
        competitions = cur.fetchall()
        cur.execute(
            """SELECT r.id, r.rental_date, r.start_time, r.end_time, r.purpose, r.headcount, r.total_amount, r.status, r.note,
                      ct.name AS court_name
                 FROM ankle_breaker.rental_reservations r JOIN ankle_breaker.courts ct ON ct.id = r.court_id
                WHERE r.member_id = %s ORDER BY r.rental_date DESC""",
            (mid,),
        )
        rentals = cur.fetchall()
        cur.execute(
            """SELECT rp.back_number FROM ankle_breaker.roster_players rp WHERE rp.member_id = %s AND rp.is_active AND rp.back_number IS NOT NULL
                ORDER BY rp.id DESC LIMIT 1""",
            (mid,),
        )
        back = cur.fetchone()
        uniforms = uniform_service.member_uniforms(cur, mid)
        uniform_paid = uniform_service.member_paid(cur, mid)
        uniform_number = uniform_service.member_back_number(cur, mid)
        family = family_members(cur, r)
        from services import shuttle_service
        has_shuttle = bool(shuttle_service.members_with_shuttle(cur, [mid]))
        shuttle_rides = shuttle_service.member_rides(cur, mid)
        cur.execute(
            """SELECT COALESCE(sum(p.fee_amount) FILTER (WHERE p.fee_status = 'completed'), 0) AS fees
                 FROM ankle_breaker.competition_players p WHERE p.member_id = %s""",
            (mid,),
        )
        comp_paid = cur.fetchone()["fees"]
        cur.execute(
            """SELECT COALESCE(sum(CASE WHEN r.deposit_paid_on IS NOT NULL THEN r.deposit_amount ELSE 0 END
                              + CASE WHEN r.balance_paid_on IS NOT NULL THEN r.balance_amount ELSE 0 END - r.refund_amount), 0) AS paid
                 FROM ankle_breaker.rental_reservations r WHERE r.member_id = %s""",
            (mid,),
        )
        rental_paid = cur.fetchone()["paid"]
        from services import consent_service
        consent = {"pending": consent_service.pending(r), "last_request": consent_service.last_request(cur, mid)}
    sums = [e for e in enrollments]
    status = member_status(sums)
    base = _base(r)
    base.update({
        "status": status,
        "family": family,
        "totals": {
            **summary,
            "paid_amount": summary["paid_amount"] + int(comp_paid) + int(rental_paid) + uniform_paid,
            "competitions": len(competitions),
            # 유니폼 등번호(전달완료한 최근 유니폼), 없으면 로스터 등번호
            "back_number": uniform_number if uniform_number is not None else (back["back_number"] if back else None),
            "shuttle": "Y" if has_shuttle else "N",  # 셔틀 등록이 살아 있으면 Y (21, 수업중일 때만 표시)
        },
        "enrollments": enrollments,
        "competitions": [{
            "id": c["id"], "name": c["name"], "type": c["type"], "start_date": _d(c["start_date"]), "end_date": _d(c["end_date"]),
            "venue": c["venue"], "result_rank": c["result_rank"], "games": c["games"],
            "fee": c["fee_amount"] if c["fee_amount"] is not None else c["fee"], "fee_status": c["fee_status"],
            "back_number": c["back_number"], "position": c["position"],
        } for c in competitions],
        "rentals": [{
            "id": x["id"], "date": _d(x["rental_date"]), "start_time": x["start_time"].strftime("%H:%M"), "end_time": x["end_time"].strftime("%H:%M"),
            "court_name": x["court_name"], "purpose": x["purpose"], "headcount": x["headcount"], "total_amount": x["total_amount"],
            "status": x["status"], "note": x["note"],
        } for x in rentals],
        "uniforms": uniforms,
        "shuttle_rides": shuttle_rides,  # 셔틀 실제 운행 기록(21), 캘린더 표시용
        "lessons": coach_students_service.member_lessons(mid),  # 레슨 상세 정보(24)
        "consent": consent,  # 비대면 동의: 동의 대기 여부와 마지막 동의 요청
    })
    return base
