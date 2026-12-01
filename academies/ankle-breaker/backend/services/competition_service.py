"""대회・시합: 선수관리(로스터, 11_ROSTERS.md), 대회・시합(12_COMPETITION_MATCHES.md). 학원 공통.

- 회원(members)은 19의 기본 항목만 먼저 만들었다(2026-11-26). 선수 정보는 회원을 참조한다(복사하지 않음).
- 대회는 담당 지점(branch_id)의 수입(참가비)・학원일정・셔틀 정원으로 잇는다(2026-11-26).
- 참가비는 오프라인(관리자 납부 확인)만. 납부 확인하면 그 금액이 확인한 날 대회 참가비 수입으로 등록된다.
- 메시지: MATCH_NOTICE(공지, 수동), MATCH_FEE_GUIDE(참가비 계좌 안내, 수동), MATCH_FEE_PAID(납부 확인, 자동).
  공지・참가비 안내를 보내면 매니저 체크리스트의 해당 항목이 체크된다.
"""
import re
from datetime import date

from flask import g
from psycopg2 import errors

from handler.db_handler import get_db
from handler.response_handler import ApiError, iso
from services import file_service, finance_service, message_service, schedule_service, staff_service
from utils.forms import Form
from utils.clock import today as kst_today

GENDERS = {"male": "남", "female": "여"}
ROSTER_GENDERS = {"male": "남", "female": "여", "any": "혼성"}
AGE_BASIS = {"korean_year_age": "연 나이", "international_age": "만 나이"}
POSITIONS = ("PG", "SG", "SF", "PF", "C")
TYPES = {"tournament": "대회", "match": "시합"}
STATES = {"preparing": "준비중", "ongoing": "진행중", "finished": "종료", "cancelled": "취소"}
FEE_STATUSES = ("waiting", "completed", "exempt")
PAY_METHODS = ("transfer", "card", "cash")
KINDS = {"gather": "이동/집결", "warmup": "웜업", "game": "경기", "rest": "휴식", "etc": "기타"}
PHASES = ("departure", "before_game", "after_game")
STAT_FIELDS = ("oreb", "dreb", "blk", "stl", "tov", "pf", "fg3a", "fg3m", "fg2a", "fg2m", "fta", "ftm", "ast")
PERIOD_RE = re.compile(r"^(?:[1-4]|OT[1-9])$")

DEFAULT_MANAGER_CHECKS = (
    ("roster_submit", "대회 명단 작성", "대회에 참가할 선수들의 명단을 작성하여 제출"),
    ("notice", "대진표 및 일정 공지", "대진표 및 일정을 공지(대회 공지 메시지)"),
    ("shuttle_survey", "셔틀 탑승 인원 조사", "보호자를 포함하여 셔틀 탑승 인원을 조사"),
    ("fee_notice", "대회비 공지", "대회비를 공지(참가비 안내 메시지)"),
)
DEFAULT_CHECKLIST = (
    ("departure", "공 4개"), ("departure", "작전판"), ("departure", "파스"), ("departure", "물병 캐리어"),
    ("departure", "팀원별 유니폼 확인"), ("departure", "셔틀탑승 인원 확인"),
    ("before_game", "전체 인원 확인"),
    ("after_game", "공 4개"), ("after_game", "작전판"), ("after_game", "물병 캐리어"), ("after_game", "셔틀탑승 인원 확인"),
)
SOURCE = "competition"


def _nf(what):
    return ApiError(404, "NOT_FOUND", f"{what}을(를) 찾을 수 없습니다.")


def _d(v):
    return v.isoformat() if v else None


def _digits(v):
    return v.replace("-", "") if v else v


def _academy_branch_ids():
    return [b["id"] for b in g.branches] if getattr(g, "branches", None) else []


# ── 회원 (기본) ───────────────────────────────────────────────────────────

_MEMBER_SELECT = """
    SELECT m.*, b.name AS branch_name, gd.name AS guardian_name, gd.phone AS guardian_phone, gd.relation AS guardian_relation
      FROM ankle_breaker.members m
      JOIN admin.branches b ON b.id = m.branch_id
      LEFT JOIN ankle_breaker.member_guardians gd ON gd.member_id = m.id AND gd.is_primary
"""


def _member(r):
    return {
        "id": r["id"],
        "branch_id": r["branch_id"],
        "branch_name": r["branch_name"],
        "name": r["name"],
        "birth_date": _d(r["birth_date"]),
        "gender": r["gender"],
        "phone": r["phone"],
        "guardian_name": r["guardian_name"],
        "guardian_phone": r["guardian_phone"],
        "guardian_relation": r["guardian_relation"],
        "is_active": r["is_active"],
    }


def search_members(q, limit=30):
    """선수로 불러올 회원 검색(모든 지점)"""
    q = (q or "").strip()
    with get_db() as cur:
        cur.execute(
            _MEMBER_SELECT + """ WHERE m.branch_id = ANY(%(b)s) AND m.is_active
                 AND (%(q)s = '' OR m.name ILIKE %(ql)s OR m.phone LIKE %(qd)s OR gd.phone LIKE %(qd)s)
               ORDER BY m.name, m.id LIMIT %(n)s""",
            {"b": _academy_branch_ids(), "q": q, "ql": f"%{q}%", "qd": f"%{re.sub(r'[^0-9]', '', q) or '__none__'}%", "n": limit},
        )
        return [_member(r) for r in cur.fetchall()]


# ── 나이・참가 조건 ────────────────────────────────────────────────────────

def age_on(birth, ref, basis):
    if not birth:
        return None
    if basis == "korean_year_age":
        return ref.year - birth.year
    return ref.year - birth.year - ((ref.month, ref.day) < (birth.month, birth.day))


def eligibility(roster, birth, gender, ref=None):
    """조건에 맞으면 None, 아니면 사유"""
    ref = ref or kst_today()
    reasons = []
    if roster["gender"] != "any" and gender != roster["gender"]:
        reasons.append(f"성별 조건({ROSTER_GENDERS[roster['gender']]})")
    if roster["age_min"] is not None or roster["age_max"] is not None:
        age = age_on(birth, ref, roster["age_basis"])
        if age is None:
            reasons.append("생년월일 없음")
        elif (roster["age_min"] is not None and age < roster["age_min"]) or (roster["age_max"] is not None and age > roster["age_max"]):
            lo = roster["age_min"] if roster["age_min"] is not None else ""
            hi = roster["age_max"] if roster["age_max"] is not None else ""
            reasons.append(f"나이 조건({AGE_BASIS[roster['age_basis']]} {lo}~{hi}세, 현재 {age}세)")
    return ", ".join(reasons) or None


# ── 로스터 ───────────────────────────────────────────────────────────────

def _roster(r):
    return {
        "id": r["id"],
        "name": r["name"],
        "age_min": r["age_min"],
        "age_max": r["age_max"],
        "gender": r["gender"],
        "age_basis": r["age_basis"],
        "description": r["description"],
        "is_active": r["is_active"],
        "player_count": r["player_count"],
    }


_ROSTER_SELECT = """
    SELECT r.*, (SELECT count(*) FROM ankle_breaker.roster_players p WHERE p.roster_id = r.id AND p.is_active) AS player_count
      FROM ankle_breaker.rosters r
"""


def list_rosters():
    with get_db() as cur:
        cur.execute(_ROSTER_SELECT + " ORDER BY NOT r.is_active, r.sort_order, r.name")
        return [_roster(r) for r in cur.fetchall()]


def _roster_values(data):
    f = Form(data)
    v = {
        "name": f.text("name", "로스터명", 50, required=True),
        "age_min": f.integer("age_min", "나이 MIN", lo=0, hi=100),
        "age_max": f.integer("age_max", "나이 MAX", lo=0, hi=100),
        "gender": f.choice("gender", "성별", tuple(ROSTER_GENDERS), default="any"),
        "age_basis": f.choice("age_basis", "나이 기준", tuple(AGE_BASIS), default="korean_year_age"),
        "description": f.text("description", "설명", 255),
        "is_active": f.flag("is_active", True),
    }
    if v["age_min"] is not None and v["age_max"] is not None and v["age_min"] > v["age_max"]:
        f.errors["age_max"] = "MAX는 MIN보다 크거나 같아야 합니다."
    f.check()
    return v


def _dup_roster():
    return ApiError(409, "CONFLICT", "이미 있는 로스터명입니다.", {"name": "이미 있는 로스터명입니다."})


def create_roster(data):
    v = _roster_values(data)
    try:
        with get_db() as cur:
            cur.execute(
                """INSERT INTO ankle_breaker.rosters (name, age_min, age_max, gender, age_basis, description, is_active, sort_order)
                   VALUES (%(name)s, %(age_min)s, %(age_max)s, %(gender)s, %(age_basis)s, %(description)s, %(is_active)s,
                           (SELECT COALESCE(max(sort_order), 0) + 1 FROM ankle_breaker.rosters)) RETURNING id""",
                v,
            )
    except errors.UniqueViolation as exc:
        raise _dup_roster() from exc
    return list_rosters()


def update_roster(rid, data):
    v = _roster_values(data)
    try:
        with get_db() as cur:
            cur.execute(
                """UPDATE ankle_breaker.rosters SET name = %(name)s, age_min = %(age_min)s, age_max = %(age_max)s, gender = %(gender)s,
                          age_basis = %(age_basis)s, description = %(description)s, is_active = %(is_active)s WHERE id = %(id)s RETURNING id""",
                {**v, "id": rid},
            )
            if not cur.fetchone():
                raise _nf("로스터")
    except errors.UniqueViolation as exc:
        raise _dup_roster() from exc
    return list_rosters()


def delete_roster(rid):
    with get_db() as cur:
        cur.execute("SELECT 1 FROM ankle_breaker.competition_players WHERE roster_id = %s LIMIT 1", (rid,))
        if cur.fetchone():
            raise ApiError(409, "CONFLICT", "대회에서 쓴 로스터는 지울 수 없습니다. 비활성화하세요.")
        cur.execute("DELETE FROM ankle_breaker.rosters WHERE id = %s RETURNING id", (rid,))
        if not cur.fetchone():
            raise _nf("로스터")
    return list_rosters()


def _get_roster(cur, rid):
    cur.execute(_ROSTER_SELECT + " WHERE r.id = %s", (rid,))
    r = cur.fetchone()
    if not r:
        raise _nf("로스터")
    return r


_RP_SELECT = """
    SELECT p.*, m.name, m.birth_date, m.gender, m.phone, m.branch_id AS member_branch_id, m.is_active AS member_active,
           gd.phone AS guardian_phone, gd.relation AS guardian_relation, r.name AS roster_name
      FROM ankle_breaker.roster_players p
      JOIN ankle_breaker.members m ON m.id = p.member_id
      JOIN ankle_breaker.rosters r ON r.id = p.roster_id
      LEFT JOIN ankle_breaker.member_guardians gd ON gd.member_id = m.id AND gd.is_primary
"""


def _roster_player(r, roster):
    return {
        "id": r["id"],
        "roster_id": r["roster_id"],
        "roster_name": r["roster_name"],
        "member_id": r["member_id"],
        "name": r["name"],
        "back_number": r["back_number"],
        "position": r["position"],
        "birth_date": _d(r["birth_date"]),
        "gender": r["gender"],
        "phone": r["phone"],
        "guardian_phone": r["guardian_phone"],
        "guardian_relation": r["guardian_relation"],
        "is_active": r["is_active"],
        "ineligible": eligibility(roster, r["birth_date"], r["gender"]) if roster else None,
    }


def list_roster_players(rid=None):
    with get_db() as cur:
        rosters = {r["id"]: r for r in (cur.execute(_ROSTER_SELECT) or cur.fetchall())}
        cur.execute(
            _RP_SELECT + " WHERE (%s::bigint IS NULL OR p.roster_id = %s) ORDER BY r.sort_order, r.name, p.back_number NULLS LAST, m.name",
            (rid, rid),
        )
        return [_roster_player(r, rosters.get(r["roster_id"])) for r in cur.fetchall()]


def member_candidates(rid, q):
    """로스터에 넣을 회원 후보: 조건에 맞지 않으면 사유와 함께 비활성 표시(11)"""
    with get_db() as cur:
        roster = _get_roster(cur, rid)
        cur.execute("SELECT member_id FROM ankle_breaker.roster_players WHERE roster_id = %s", (rid,))
        already = {r["member_id"] for r in cur.fetchall()}
    out = []
    for m in search_members(q):
        reason = "이미 등록됨" if m["id"] in already else eligibility(roster, date.fromisoformat(m["birth_date"]) if m["birth_date"] else None, m["gender"])
        out.append({**m, "disabled": bool(reason), "reason": reason})
    return out


def _rp_values(data, creating):
    f = Form(data)
    v = {
        "back_number": f.integer("back_number", "백넘버", lo=0, hi=999),
        "position": data.get("position") or None,
        "is_active": f.flag("is_active", True),
    }
    if creating:
        v["member_id"] = f.ref("member_id", "회원", required=True)
    if v["position"] not in (None, *POSITIONS):
        f.errors["position"] = "포지션을 선택하세요."
    f.check()
    return v


def _dup_back():
    return ApiError(409, "CONFLICT", "이 로스터에 같은 백넘버가 있습니다.", {"back_number": "이 로스터에 같은 백넘버가 있습니다."})


def add_roster_player(rid, data):
    v = _rp_values(data, True)
    try:
        with get_db() as cur:
            roster = _get_roster(cur, rid)
            cur.execute("SELECT * FROM ankle_breaker.members WHERE id = %s AND branch_id = ANY(%s)", (v["member_id"], _academy_branch_ids()))
            m = cur.fetchone()
            if not m:
                raise ApiError(400, "VALIDATION_ERROR", "입력값을 확인하세요.", {"member_id": "회원을 다시 선택하세요."})
            reason = eligibility(roster, m["birth_date"], m["gender"])
            if reason:
                raise ApiError(400, "VALIDATION_ERROR", f"참가 조건에 맞지 않습니다: {reason}", {"member_id": reason})
            cur.execute(
                """INSERT INTO ankle_breaker.roster_players (roster_id, member_id, back_number, position, is_active)
                   VALUES (%s, %s, %s, %s, %s)""",
                (rid, v["member_id"], v["back_number"], v["position"], v["is_active"]),
            )
    except errors.UniqueViolation as exc:
        if "back_number" in str(exc):
            raise _dup_back() from exc
        raise ApiError(409, "CONFLICT", "이미 이 로스터에 있는 선수입니다.") from exc
    return list_roster_players(rid)


def update_roster_player(pid, data):
    v = _rp_values(data, False)
    try:
        with get_db() as cur:
            cur.execute(
                "UPDATE ankle_breaker.roster_players SET back_number = %s, position = %s, is_active = %s WHERE id = %s RETURNING roster_id",
                (v["back_number"], v["position"], v["is_active"], pid),
            )
            row = cur.fetchone()
            if not row:
                raise _nf("선수")
    except errors.UniqueViolation as exc:
        raise _dup_back() from exc
    return list_roster_players(row["roster_id"])


def remove_roster_player(pid):
    with get_db() as cur:
        cur.execute("DELETE FROM ankle_breaker.roster_players WHERE id = %s RETURNING roster_id", (pid,))
        row = cur.fetchone()
        if not row:
            raise _nf("선수")
    return list_roster_players(row["roster_id"])


# ── 대회・시합 ────────────────────────────────────────────────────────────

def state_of(c, today=None):
    today = today or kst_today()
    if c["status"] in ("cancelled", "finished"):
        return c["status"]
    if today > c["end_date"]:
        return "finished"
    if c["start_date"] <= today:
        return "ongoing"
    return "preparing"


_COMP_SELECT = """
    SELECT c.*, b.name AS branch_name, f.original_filename AS bracket_name, f.content_type AS bracket_type,
           COALESCE((SELECT array_agg(s.name ORDER BY s.name) FROM ankle_breaker.competition_staff cs
                       JOIN ankle_breaker.staff s ON s.id = cs.staff_id WHERE cs.competition_id = c.id), '{}') AS staff_names,
           COALESCE((SELECT array_agg(cs.staff_id) FROM ankle_breaker.competition_staff cs WHERE cs.competition_id = c.id), '{}') AS staff_ids,
           (SELECT count(*) FROM ankle_breaker.competition_players p WHERE p.competition_id = c.id) AS player_count
      FROM ankle_breaker.competitions c
      JOIN admin.branches b ON b.id = c.branch_id
      LEFT JOIN ankle_breaker.files f ON f.id = c.bracket_file_id
"""


def _head_name(branch_id, name):
    with get_db() as cur:
        cur.execute("SELECT head_branch_id FROM ankle_breaker.academy_settings LIMIT 1")
        r = cur.fetchone()
    return "본점" if r and r["head_branch_id"] == branch_id else name


def _competition(r, full=False):
    out = {
        "id": r["id"],
        "branch_id": r["branch_id"],
        "branch_name": _head_name(r["branch_id"], r["branch_name"]),
        "type": r["type"],
        "name": r["name"],
        "start_date": _d(r["start_date"]),
        "end_date": _d(r["end_date"]),
        "days": (r["end_date"] - r["start_date"]).days + 1,
        "venue": r["venue"],
        "opponent": r["opponent"],
        "staff_ids": list(r["staff_ids"]),
        "staff_names": list(r["staff_names"]),
        "fee": r["fee"],
        "companion_fee": r["companion_fee"],
        "status": r["status"],
        "state": state_of(r),
        "result_rank": r["result_rank"],
        "player_count": r["player_count"],
    }
    if full:
        out.update({
            "rules": r["rules"],
            "live_url": r["live_url"],
            "bracket": {"id": r["bracket_file_id"], "original_filename": r["bracket_name"], "content_type": r["bracket_type"]}
            if r["bracket_file_id"] else None,
            "supplies": r["supplies"],
            "notice": r["notice"],
            "bank_account": r["bank_account"],
        })
    return out


def list_competitions(year=None, type_=None, state=None, q=None):
    where, p = ["c.branch_id = ANY(%(b)s)"], {"b": _academy_branch_ids()}
    if year:
        where.append("(extract(year FROM c.start_date) = %(y)s OR extract(year FROM c.end_date) = %(y)s)")
        p["y"] = year
    if type_ in TYPES:
        where.append("c.type = %(t)s")
        p["t"] = type_
    if q:
        where.append("(c.name ILIKE %(q)s OR c.venue ILIKE %(q)s OR c.opponent ILIKE %(q)s)")
        p["q"] = f"%{q}%"
    with get_db() as cur:
        cur.execute(_COMP_SELECT + f" WHERE {' AND '.join(where)} ORDER BY c.start_date DESC, c.id DESC", p)
        rows = [_competition(r) for r in cur.fetchall()]
    return [r for r in rows if not state or r["state"] == state]


def _get_comp(cur, cid, lock=False):
    cur.execute(_COMP_SELECT + " WHERE c.id = %s AND c.branch_id = ANY(%s)", (cid, _academy_branch_ids()))
    r = cur.fetchone()
    if not r:
        raise _nf("대회")
    return r


def get_competition(cid):
    with get_db() as cur:
        return _competition(_get_comp(cur, cid), full=True)


def _url(f, key):
    v = f.text(key, "라이브중계 URL", 500)
    if v and not v.startswith(("http://", "https://")):
        f.errors[key] = "http:// 또는 https://로 시작하는 주소를 입력하세요."
    return v


def _comp_values(data):
    f = Form(data)
    v = {
        "branch_id": f.ref("branch_id", "담당 지점", required=True),
        "type": f.choice("type", "유형", tuple(TYPES)),
        "name": f.text("name", "대회(시합)명", 100, required=True),
        "start_date": f.day("start_date", "시작일", required=True),
        "end_date": f.day("end_date", "종료일", required=True),
        "venue": f.text("venue", "장소", 200),
        "opponent": f.text("opponent", "상대팀", 100),
        "rules": f.text("rules", "경기규칙", 2000),
        "live_url": _url(f, "live_url"),
        "supplies": f.text("supplies", "선수 준비물", 1000),
        "notice": f.text("notice", "공지사항", 5000),
        "fee": f.integer("fee", "참가비", lo=0, hi=10_000_000) or 0,
        "companion_fee": f.integer("companion_fee", "동반자 참가비", lo=0, hi=10_000_000) or 0,
        "bank_account": f.text("bank_account", "입금 계좌", 200),
        "result_rank": f.text("result_rank", "결과(순위)", 50),
        "status": f.choice("status", "상태", ("preparing", "finished", "cancelled"), default="preparing"),
    }
    staff = data.get("staff_ids") or []
    if not isinstance(staff, list) or not all(isinstance(i, int) for i in staff):
        f.errors["staff_ids"] = "인솔자를 다시 선택하세요."
        staff = []
    if v["start_date"] and v["end_date"] and v["end_date"] < v["start_date"]:
        f.errors["end_date"] = "종료일은 시작일과 같거나 뒤여야 합니다."
    if v["type"] == "tournament":
        v["opponent"] = None
    f.check()
    if v["branch_id"] not in _academy_branch_ids():
        raise ApiError(400, "VALIDATION_ERROR", "입력값을 확인하세요.", {"branch_id": "접근할 수 있는 지점을 선택하세요."})
    allowed = {s["id"] for s in staff_service.options(g.academy["id"], v["branch_id"], all_staff=True)}
    if not set(staff) <= allowed:
        raise ApiError(400, "VALIDATION_ERROR", "입력값을 확인하세요.", {"staff_ids": "활성 스태프만 선택할 수 있습니다."})
    v["bracket_file_id"] = file_service.check_attachable(data.get("bracket_file_id"), "competition_bracket", v["branch_id"])
    return v, list(dict.fromkeys(staff))


_COMP_COLS = ("branch_id", "type", "name", "start_date", "end_date", "venue", "opponent", "rules", "live_url", "supplies", "notice",
              "fee", "companion_fee", "bank_account", "result_rank", "status", "bracket_file_id")


def _save_staff(cur, cid, staff):
    cur.execute("DELETE FROM ankle_breaker.competition_staff WHERE competition_id = %s", (cid,))
    for s in staff:
        cur.execute("INSERT INTO ankle_breaker.competition_staff (competition_id, staff_id) VALUES (%s, %s)", (cid, s))


def create_competition(data):
    v, staff = _comp_values(data)
    with get_db() as cur:
        cols = (*_COMP_COLS, "created_by")
        cur.execute(
            f"INSERT INTO ankle_breaker.competitions ({', '.join(cols)}) VALUES ({', '.join(['%s'] * len(cols))}) RETURNING id",
            [v[c] for c in _COMP_COLS] + [g.current_user["id"]],
        )
        cid = cur.fetchone()["id"]
        _save_staff(cur, cid, staff)
        for n, (code, title, desc) in enumerate(DEFAULT_MANAGER_CHECKS, 1):
            cur.execute(
                "INSERT INTO ankle_breaker.competition_manager_checks (competition_id, code, title, description, sort_order) VALUES (%s, %s, %s, %s, %s)",
                (cid, code, title, desc, n),
            )
        for n, (phase, title) in enumerate(DEFAULT_CHECKLIST, 1):
            cur.execute(
                "INSERT INTO ankle_breaker.competition_checklists (competition_id, phase, title, sort_order) VALUES (%s, %s, %s, %s)",
                (cid, phase, title, n),
            )
    return get_competition(cid)


def update_competition(cid, data):
    v, staff = _comp_values(data)
    with get_db() as cur:
        old = _get_comp(cur, cid)
        cur.execute(
            f"UPDATE ankle_breaker.competitions SET {', '.join(f'{c} = %s' for c in _COMP_COLS)} WHERE id = %s",
            [v[c] for c in _COMP_COLS] + [cid],
        )
        _save_staff(cur, cid, staff)
        if old["branch_id"] != v["branch_id"]:  # 담당 지점이 바뀌면 참가비 수입도 옮긴다
            _sync_fees(cur, cid)
    return get_competition(cid)


def delete_competition(cid):
    with get_db() as cur:
        r = _get_comp(cur, cid)
        cur.execute(
            """SELECT 1 FROM ankle_breaker.competition_players WHERE competition_id = %s AND fee_status = 'completed'
               UNION ALL SELECT 1 FROM ankle_breaker.competition_companions WHERE competition_id = %s AND fee_status = 'completed' LIMIT 1""",
            (cid, cid),
        )
        if cur.fetchone():
            raise ApiError(409, "CONFLICT", "참가비를 받은 대회는 지울 수 없습니다. 취소로 바꾸세요.")
        cur.execute("DELETE FROM ankle_breaker.competitions WHERE id = %s", (r["id"],))


# ── 일정(타임라인) ────────────────────────────────────────────────────────

def _hm(t):
    return t.strftime("%H:%M") if t else None


def list_timeline(cid):
    with get_db() as cur:
        _get_comp(cur, cid)
        cur.execute(
            """SELECT t.*,
                      (SELECT sum(points) FROM ankle_breaker.game_team_scores s WHERE s.timeline_id = t.id AND s.is_our_team) AS our_score,
                      (SELECT sum(points) FROM ankle_breaker.game_team_scores s WHERE s.timeline_id = t.id AND NOT s.is_our_team) AS their_score
                 FROM ankle_breaker.competition_timeline t WHERE t.competition_id = %s
                ORDER BY t.event_date, t.event_time NULLS FIRST, t.id""",
            (cid,),
        )
        out = []
        for r in cur.fetchall():
            ours, theirs = r["our_score"], r["their_score"]
            result = None
            if ours is not None and theirs is not None:
                result = "승" if ours > theirs else "패" if ours < theirs else "무"
            out.append({
                "id": r["id"], "event_date": _d(r["event_date"]), "event_time": _hm(r["event_time"]), "kind": r["kind"],
                "title": r["title"], "description": r["description"], "opponent": r["opponent"], "court_name": r["court_name"],
                "round": r["round"], "our_score": ours, "their_score": theirs, "result": result,
            })
        return out


def _tl_values(comp, data):
    f = Form(data)
    v = {
        "event_date": f.day("event_date", "날짜", required=True),
        "kind": f.choice("kind", "구분", tuple(KINDS)),
        "title": f.text("title", "내용", 100, required=True),
        "description": f.text("description", "설명", 255),
        "opponent": f.text("opponent", "상대팀", 100),
        "court_name": f.text("court_name", "경기장(코트)", 50),
        "round": f.text("round", "라운드", 20),
    }
    t = f.data.get("event_time")
    v["event_time"] = None
    if t:
        try:
            from datetime import time as _time
            v["event_time"] = _time.fromisoformat(str(t)[:5])
        except ValueError:
            f.errors["event_time"] = "시간이 올바르지 않습니다."
    if v["event_date"] and not (comp["start_date"] <= v["event_date"] <= comp["end_date"]):
        f.errors["event_date"] = "대회 기간 안의 날짜를 고르세요."
    if v["kind"] != "game":
        v["opponent"] = v["court_name"] = v["round"] = None
    f.check()
    return v


_TL_COLS = ("event_date", "event_time", "kind", "title", "description", "opponent", "court_name", "round")


def save_timeline_item(cid, data, tid=None):
    with get_db() as cur:
        comp = _get_comp(cur, cid)
        v = _tl_values(comp, data)
        if tid:
            cur.execute("SELECT kind FROM ankle_breaker.competition_timeline WHERE id = %s AND competition_id = %s", (tid, cid))
            row = cur.fetchone()
            if not row:
                raise _nf("일정")
            if row["kind"] == "game" and v["kind"] != "game":
                cur.execute("SELECT 1 FROM ankle_breaker.game_team_scores WHERE timeline_id = %s UNION ALL SELECT 1 FROM ankle_breaker.game_player_stats WHERE timeline_id = %s LIMIT 1", (tid, tid))
                if cur.fetchone():
                    raise ApiError(409, "CONFLICT", "기록지가 있는 경기는 구분을 바꿀 수 없습니다.")
            cur.execute(f"UPDATE ankle_breaker.competition_timeline SET {', '.join(f'{c} = %s' for c in _TL_COLS)} WHERE id = %s",
                        [v[c] for c in _TL_COLS] + [tid])
        else:
            cur.execute(
                f"INSERT INTO ankle_breaker.competition_timeline (competition_id, {', '.join(_TL_COLS)}) VALUES (%s, {', '.join(['%s'] * len(_TL_COLS))})",
                [cid] + [v[c] for c in _TL_COLS],
            )
    return list_timeline(cid)


def delete_timeline_item(cid, tid):
    with get_db() as cur:
        _get_comp(cur, cid)
        cur.execute("DELETE FROM ankle_breaker.competition_timeline WHERE id = %s AND competition_id = %s RETURNING id", (tid, cid))
        if not cur.fetchone():
            raise _nf("일정")
    return list_timeline(cid)


# ── 참가 선수・동반자・참가비 ──────────────────────────────────────────────

_CP_SELECT = """
    SELECT p.*, m.name, m.birth_date, m.gender, m.phone, gd.phone AS guardian_phone, r.name AS roster_name
      FROM ankle_breaker.competition_players p
      JOIN ankle_breaker.members m ON m.id = p.member_id
      LEFT JOIN ankle_breaker.rosters r ON r.id = p.roster_id
      LEFT JOIN ankle_breaker.member_guardians gd ON gd.member_id = m.id AND gd.is_primary
"""


def players(cid):
    """참가 선수・동반자・셔틀 인원・조건 경고"""
    with get_db() as cur:
        comp = _get_comp(cur, cid)
        cur.execute(_CP_SELECT + " WHERE p.competition_id = %s ORDER BY p.back_number NULLS LAST, m.name", (cid,))
        prow = cur.fetchall()
        cur.execute("SELECT * FROM ankle_breaker.rosters")
        rosters = {r["id"]: r for r in cur.fetchall()}
        cur.execute(
            """SELECT c.*, m.name AS player_name, p.back_number FROM ankle_breaker.competition_companions c
                 JOIN ankle_breaker.competition_players p ON p.id = c.player_id JOIN ankle_breaker.members m ON m.id = p.member_id
                WHERE c.competition_id = %s ORDER BY c.id""",
            (cid,),
        )
        crow = cur.fetchall()
        cur.execute(
            "SELECT COALESCE(sum(seats), 0) AS seats FROM ankle_breaker.vehicles WHERE branch_id = %s AND is_active AND usage = 'shuttle'",
            (comp["branch_id"],),
        )
        seats = cur.fetchone()["seats"]
    with_companion = {c["player_id"] for c in crow}
    plist = [{
        "id": r["id"], "member_id": r["member_id"], "roster_id": r["roster_id"], "roster_name": r["roster_name"],
        "name": r["name"], "birth_date": _d(r["birth_date"]), "gender": r["gender"], "phone": r["phone"],
        "guardian_phone": r["guardian_phone"], "back_number": r["back_number"], "position": r["position"],
        "fee_status": r["fee_status"], "fee_amount": r["fee_amount"], "fee_paid_on": _d(r["fee_paid_on"]),
        "fee_paid_method": r["fee_paid_method"], "uses_shuttle": r["uses_shuttle"], "has_companion": r["id"] in with_companion,
        # 대회 시작일 기준으로 로스터 조건을 다시 본다(11)
        "ineligible": eligibility(rosters[r["roster_id"]], r["birth_date"], r["gender"], comp["start_date"]) if r["roster_id"] in rosters else None,
    } for r in prow]
    clist = [{
        "id": c["id"], "player_id": c["player_id"], "player_name": c["player_name"], "back_number": c["back_number"],
        "name": c["name"], "phone": c["phone"], "fee_status": c["fee_status"], "fee_amount": c["fee_amount"],
        "fee_paid_on": _d(c["fee_paid_on"]), "fee_paid_method": c["fee_paid_method"], "uses_shuttle": c["uses_shuttle"],
    } for c in crow]
    staff = len(comp["staff_ids"])
    riders = sum(p["uses_shuttle"] for p in plist) + sum(c["uses_shuttle"] for c in clist)
    return {
        "players": plist,
        "companions": clist,
        "shuttle": {"players": sum(p["uses_shuttle"] for p in plist), "companions": sum(c["uses_shuttle"] for c in clist),
                    "staff": staff, "total": riders + (staff if riders else 0), "seats": int(seats)},
        "fees": {
            "fee": comp["fee"], "companion_fee": comp["companion_fee"],
            "paid": sum(p["fee_amount"] or 0 for p in plist if p["fee_status"] == "completed")
            + sum(c["fee_amount"] or 0 for c in clist if c["fee_status"] == "completed"),
            "waiting": sum(1 for p in plist if p["fee_status"] == "waiting" and comp["fee"])
            + sum(1 for c in clist if c["fee_status"] == "waiting" and comp["companion_fee"]),
        },
    }


def import_roster(cid, data):
    """로스터의 활성 선수를 불러온다(이미 있는 선수는 건너뜀)"""
    f = Form(data)
    rid = f.ref("roster_id", "로스터", required=True)
    f.check()
    with get_db() as cur:
        _get_comp(cur, cid)
        _get_roster(cur, rid)
        cur.execute(
            """INSERT INTO ankle_breaker.competition_players (competition_id, member_id, roster_id, back_number, position)
               SELECT %s, p.member_id, p.roster_id, p.back_number, p.position
                 FROM ankle_breaker.roster_players p JOIN ankle_breaker.members m ON m.id = p.member_id
                WHERE p.roster_id = %s AND p.is_active AND m.is_active
               ON CONFLICT (competition_id, member_id) DO NOTHING""",
            (cid, rid),
        )
        added = cur.rowcount
    return {"added": added, **players(cid)}


def update_player(cid, pid, data):
    f = Form(data)
    back = f.integer("back_number", "백넘버", lo=0, hi=999)
    pos = data.get("position") or None
    shuttle = f.flag("uses_shuttle", False)
    if pos not in (None, *POSITIONS):
        f.errors["position"] = "포지션을 선택하세요."
    f.check()
    with get_db() as cur:
        _get_comp(cur, cid)
        cur.execute(
            "UPDATE ankle_breaker.competition_players SET back_number = %s, position = %s, uses_shuttle = %s WHERE id = %s AND competition_id = %s RETURNING id",
            (back, pos, shuttle, pid, cid),
        )
        if not cur.fetchone():
            raise _nf("선수")
    return players(cid)


def remove_player(cid, pid):
    with get_db() as cur:
        _get_comp(cur, cid)
        cur.execute("SELECT fee_status FROM ankle_breaker.competition_players WHERE id = %s AND competition_id = %s", (pid, cid))
        r = cur.fetchone()
        if not r:
            raise _nf("선수")
        cur.execute("SELECT 1 FROM ankle_breaker.game_player_stats WHERE player_id = %s LIMIT 1", (pid,))
        if cur.fetchone():
            raise ApiError(409, "CONFLICT", "기록지에 기록이 있는 선수는 뺄 수 없습니다.")
        if r["fee_status"] == "completed":
            raise ApiError(409, "CONFLICT", "참가비를 받은 선수는 뺄 수 없습니다. 납부 확인을 먼저 되돌리세요.")
        cur.execute("SELECT id FROM ankle_breaker.competition_companions WHERE player_id = %s AND fee_status = 'completed'", (pid,))
        if cur.fetchone():
            raise ApiError(409, "CONFLICT", "참가비를 받은 동반자가 있습니다. 납부 확인을 먼저 되돌리세요.")
        cur.execute("DELETE FROM ankle_breaker.competition_players WHERE id = %s", (pid,))
    return players(cid)


def save_companion(cid, data, comp_id=None):
    f = Form(data)
    v = {
        "player_id": f.ref("player_id", "선수", required=True),
        "name": f.text("name", "동반자명", 50, required=True),
        "phone": f.phone("phone"),
        "uses_shuttle": f.flag("uses_shuttle", False),
    }
    f.check()
    with get_db() as cur:
        _get_comp(cur, cid)
        cur.execute("SELECT 1 FROM ankle_breaker.competition_players WHERE id = %s AND competition_id = %s", (v["player_id"], cid))
        if not cur.fetchone():
            raise ApiError(400, "VALIDATION_ERROR", "입력값을 확인하세요.", {"player_id": "이 대회의 선수를 선택하세요."})
        if comp_id:
            cur.execute(
                "UPDATE ankle_breaker.competition_companions SET player_id = %s, name = %s, phone = %s, uses_shuttle = %s WHERE id = %s AND competition_id = %s RETURNING id",
                (v["player_id"], v["name"], _digits(v["phone"]), v["uses_shuttle"], comp_id, cid),
            )
            if not cur.fetchone():
                raise _nf("동반자")
        else:
            cur.execute(
                "INSERT INTO ankle_breaker.competition_companions (competition_id, player_id, name, phone, uses_shuttle) VALUES (%s, %s, %s, %s, %s)",
                (cid, v["player_id"], v["name"], _digits(v["phone"]), v["uses_shuttle"]),
            )
    return players(cid)


def delete_companion(cid, comp_id):
    with get_db() as cur:
        _get_comp(cur, cid)
        cur.execute("SELECT fee_status FROM ankle_breaker.competition_companions WHERE id = %s AND competition_id = %s", (comp_id, cid))
        r = cur.fetchone()
        if not r:
            raise _nf("동반자")
        if r["fee_status"] == "completed":
            raise ApiError(409, "CONFLICT", "참가비를 받은 동반자는 지울 수 없습니다. 납부 확인을 먼저 되돌리세요.")
        cur.execute("DELETE FROM ankle_breaker.competition_companions WHERE id = %s", (comp_id,))
    return players(cid)


def set_fee(cid, kind, row_id, data):
    """참가비 상태: completed(납부일・수단, 그날 수입) / exempt / waiting(되돌리기)"""
    table = {"player": "competition_players", "companion": "competition_companions"}.get(kind)
    if not table:
        raise ApiError(400, "VALIDATION_ERROR", "대상을 확인하세요.")
    f = Form(data)
    status = f.choice("fee_status", "납부 상태", FEE_STATUSES)
    paid_on = method = None
    if status == "completed":
        paid_on = f.day("paid_on", "납부일", required=True)
        method = f.choice("method", "납부 수단", PAY_METHODS)
    f.check()
    if paid_on and paid_on > kst_today():
        raise ApiError(400, "VALIDATION_ERROR", "입력값을 확인하세요.", {"paid_on": "오늘 이후 날짜는 입력할 수 없습니다."})
    with get_db() as cur:
        comp = _get_comp(cur, cid)
        amount = comp["fee"] if kind == "player" else comp["companion_fee"]
        if status == "completed" and not amount:
            raise ApiError(400, "VALIDATION_ERROR", "참가비가 0원입니다. 면제로 두세요.")
        cur.execute(
            f"""UPDATE ankle_breaker.{table} SET fee_status = %s, fee_amount = %s, fee_paid_on = %s, fee_paid_method = %s
                 WHERE id = %s AND competition_id = %s RETURNING id""",
            (status, amount if status == "completed" else None, paid_on, method, row_id, cid),
        )
        if not cur.fetchone():
            raise _nf("대상")
        finance_service.sync_source(cur, f"competition_{kind}_fee", row_id)
    if status == "completed" and kind == "player":
        _notify_player(cid, row_id, "MATCH_FEE_PAID", automatic=True)
    return players(cid)


def _sync_fees(cur, cid):
    cur.execute("SELECT id FROM ankle_breaker.competition_players WHERE competition_id = %s", (cid,))
    for r in cur.fetchall():
        finance_service.sync_source(cur, "competition_player_fee", r["id"])
    cur.execute("SELECT id FROM ankle_breaker.competition_companions WHERE competition_id = %s", (cid,))
    for r in cur.fetchall():
        finance_service.sync_source(cur, "competition_companion_fee", r["id"])


# ── 체크리스트 ───────────────────────────────────────────────────────────

def checklists(cid):
    with get_db() as cur:
        _get_comp(cur, cid)
        cur.execute(
            """SELECT k.*, s.name AS checked_by_name FROM ankle_breaker.competition_manager_checks k
                 LEFT JOIN ankle_breaker.staff s ON s.id = k.checked_by WHERE k.competition_id = %s ORDER BY k.sort_order, k.id""",
            (cid,),
        )
        manager = [{"id": r["id"], "code": r["code"], "title": r["title"], "description": r["description"],
                    "checked_at": iso(r["checked_at"]), "checked_by_name": r["checked_by_name"]} for r in cur.fetchall()]
        cur.execute(
            """SELECT k.*, s.name AS checked_by_name FROM ankle_breaker.competition_checklists k
                 LEFT JOIN ankle_breaker.staff s ON s.id = k.checked_by WHERE k.competition_id = %s ORDER BY k.phase, k.sort_order, k.id""",
            (cid,),
        )
        leader = [{"id": r["id"], "phase": r["phase"], "title": r["title"], "note": r["note"],
                   "checked_at": iso(r["checked_at"]), "checked_by_name": r["checked_by_name"]} for r in cur.fetchall()]
    return {"manager": manager, "leader": leader}


def _check_table(kind):
    t = {"manager": "competition_manager_checks", "leader": "competition_checklists"}.get(kind)
    if not t:
        raise ApiError(400, "VALIDATION_ERROR", "체크리스트 종류를 확인하세요.")
    return t


def add_check(cid, kind, data):
    t = _check_table(kind)
    f = Form(data)
    title = f.text("title", "항목", 100, required=True)
    extra = f.text("description" if kind == "manager" else "note", "설명", 255)
    phase = f.choice("phase", "시점", PHASES) if kind == "leader" else None
    f.check()
    with get_db() as cur:
        _get_comp(cur, cid)
        if kind == "manager":
            cur.execute(
                f"""INSERT INTO ankle_breaker.{t} (competition_id, title, description, sort_order)
                    VALUES (%s, %s, %s, (SELECT COALESCE(max(sort_order), 0) + 1 FROM ankle_breaker.{t} WHERE competition_id = %s))""",
                (cid, title, extra, cid),
            )
        else:
            cur.execute(
                f"""INSERT INTO ankle_breaker.{t} (competition_id, phase, title, note, sort_order)
                    VALUES (%s, %s, %s, %s, (SELECT COALESCE(max(sort_order), 0) + 1 FROM ankle_breaker.{t} WHERE competition_id = %s))""",
                (cid, phase, title, extra, cid),
            )
    return checklists(cid)


def toggle_check(cid, kind, item_id, checked):
    t = _check_table(kind)
    with get_db() as cur:
        _get_comp(cur, cid)
        cur.execute(
            f"""UPDATE ankle_breaker.{t} SET checked_by = %s, checked_at = CASE WHEN %s THEN now() END
                 WHERE id = %s AND competition_id = %s RETURNING id""",
            (g.current_user["id"] if checked else None, checked, item_id, cid),
        )
        if not cur.fetchone():
            raise _nf("항목")
    return checklists(cid)


def delete_check(cid, kind, item_id):
    t = _check_table(kind)
    with get_db() as cur:
        _get_comp(cur, cid)
        cur.execute(f"DELETE FROM ankle_breaker.{t} WHERE id = %s AND competition_id = %s RETURNING id", (item_id, cid))
        if not cur.fetchone():
            raise _nf("항목")
    return checklists(cid)


def _auto_check(cid, code):
    with get_db() as cur:
        cur.execute(
            """UPDATE ankle_breaker.competition_manager_checks SET checked_by = %s, checked_at = now()
                WHERE competition_id = %s AND code = %s AND checked_at IS NULL""",
            (g.current_user["id"], cid, code),
        )


# ── 메시지 ───────────────────────────────────────────────────────────────

def _money(n):
    return f"{n:,}원"


def _recipient(p):
    """보호자 번호가 있으면 보호자에게, 없으면 선수에게"""
    return p["guardian_phone"] or p["phone"]


def _comp_vars(comp, timeline):
    # 알림톡 변수는 비면 발송 실패라 공지에 쓰는 값은 기본 문구를 넣는다
    gather = next((t for t in timeline if t["kind"] == "gather" and t["event_time"] and t["event_date"] == _d(comp["start_date"])), None)
    period = _d(comp["start_date"]) if comp["start_date"] == comp["end_date"] else f"{_d(comp['start_date'])} ~ {_d(comp['end_date'])}"
    return {
        "대회명": comp["name"],
        "일시": period,
        "장소": comp["venue"] or "추후 안내",
        "집결시간": f"{gather['event_time']} {gather['title']}" if gather else "추후 안내",
        "준비물": comp["supplies"] or "없음",
        "공지사항": comp["notice"] or "없음",
        "참가비": _money(comp["fee"]),
        "동반자참가비": _money(comp["companion_fee"]),
        "입금계좌": comp["bank_account"] or "",
    }


def _notify_player(cid, pid, trigger, automatic=False):
    with get_db() as cur:
        comp = _get_comp(cur, cid)
        cur.execute(_CP_SELECT + " WHERE p.id = %s", (pid,))
        p = cur.fetchone()
    if not p:
        return None
    vars_ = {**_comp_vars(comp, []), "이름": p["name"], "금액": _money(p["fee_amount"] or comp["fee"])}
    try:
        return message_service.send(trigger, comp["branch_id"], [{"name": p["name"], "phone": _recipient(p), "member_id": p["member_id"], "variables": vars_}],
                                    source_type=SOURCE, source_id=cid, automatic=automatic)
    except ApiError:
        if not automatic:
            raise
        return None


def send_message(cid, kind, data):
    """대회 공지(notice) / 참가비 안내(fee_guide)를 참가 선수(보호자)에게 보낸다. player_ids를 주면 그 선수만."""
    trigger = {"notice": "MATCH_NOTICE", "fee_guide": "MATCH_FEE_GUIDE"}.get(kind)
    if not trigger:
        raise ApiError(400, "VALIDATION_ERROR", "메시지 종류를 확인하세요.")
    ids = data.get("player_ids") if isinstance(data, dict) else None
    with get_db() as cur:
        comp = _get_comp(cur, cid)
        cur.execute(_CP_SELECT + " WHERE p.competition_id = %s ORDER BY p.id", (cid,))
        plist = [p for p in cur.fetchall() if not ids or p["id"] in ids]
    if kind == "fee_guide":
        plist = [p for p in plist if p["fee_status"] == "waiting"]
    if not plist:
        raise ApiError(400, "VALIDATION_ERROR", "보낼 선수가 없습니다.")
    base = _comp_vars(comp, list_timeline(cid))
    recipients = [{"name": p["name"], "phone": _recipient(p), "member_id": p["member_id"], "variables": {**base, "이름": p["name"]}} for p in plist]
    log_ids = message_service.send(trigger, comp["branch_id"], recipients, source_type=SOURCE, source_id=cid, raise_config_error=True)
    _auto_check(cid, "notice" if kind == "notice" else "fee_notice")
    with get_db() as cur:
        cur.execute("SELECT status, count(*) AS n FROM ankle_breaker.message_logs WHERE id = ANY(%s) GROUP BY status", (log_ids,))
        counts = {r["status"]: r["n"] for r in cur.fetchall()}
    return {"sent": len(log_ids), "by_status": counts}


# ── 기록지 ───────────────────────────────────────────────────────────────

def _game(cur, cid, tid):
    cur.execute("SELECT * FROM ankle_breaker.competition_timeline WHERE id = %s AND competition_id = %s", (tid, cid))
    t = cur.fetchone()
    if not t:
        raise _nf("경기")
    if t["kind"] != "game":
        raise ApiError(400, "VALIDATION_ERROR", "구분이 경기인 일정만 기록지를 쓸 수 있습니다.")
    return t


def _period_key(p):
    return (0, int(p)) if p.isdigit() else (1, int(p[2:]))


def get_sheet(cid, tid):
    with get_db() as cur:
        _get_comp(cur, cid)
        t = _game(cur, cid, tid)
        cur.execute("SELECT is_our_team, period, points FROM ankle_breaker.game_team_scores WHERE timeline_id = %s", (tid,))
        scores = cur.fetchall()
        cur.execute("SELECT * FROM ankle_breaker.game_player_stats WHERE timeline_id = %s", (tid,))
        stats = cur.fetchall()
    periods = sorted({"1", "2", "3", "4"} | {s["period"] for s in scores} | {s["period"] for s in stats}, key=_period_key)
    team = {"ours": {}, "theirs": {}}
    for s in scores:
        team["ours" if s["is_our_team"] else "theirs"][s["period"]] = s["points"]
    ours, theirs = sum(team["ours"].values()), sum(team["theirs"].values())
    plist = players(cid)["players"]
    player_points = sum(s["points"] for s in stats)
    return {
        "game": {"id": t["id"], "event_date": _d(t["event_date"]), "event_time": _hm(t["event_time"]), "title": t["title"],
                 "opponent": t["opponent"], "court_name": t["court_name"], "round": t["round"]},
        "periods": periods,
        "team": team,
        "totals": {"ours": ours, "theirs": theirs, "result": None if not team["ours"] and not team["theirs"] else ("승" if ours > theirs else "패" if ours < theirs else "무")},
        "players": [{k: p[k] for k in ("id", "name", "back_number", "position")} for p in plist],
        "stats": [{"player_id": s["player_id"], "period": s["period"], **{k: s[k] for k in STAT_FIELDS}, "points": s["points"]} for s in stats],
        "player_points": player_points,
        "mismatch": bool(stats) and bool(team["ours"]) and player_points != ours,
    }


def save_sheet(cid, tid, data):
    """기록지 전체 저장: {team: {ours: {period: n}, theirs: {...}}, stats: [{player_id, period, oreb, ...}]}"""
    if not isinstance(data, dict):
        raise ApiError(400, "VALIDATION_ERROR", "기록지를 확인하세요.")
    team = data.get("team") or {}
    stats = data.get("stats") or []
    errs = {}
    rows_scores = []
    for side in ("ours", "theirs"):
        for period, pts in (team.get(side) or {}).items():
            if not PERIOD_RE.match(str(period)):
                errs[f"team.{side}.{period}"] = "쿼터를 확인하세요."
                continue
            if pts in (None, ""):
                continue
            try:
                n = int(pts)
            except (TypeError, ValueError):
                n = -1
            if not 0 <= n <= 300:
                errs[f"team.{side}.{period}"] = "0 이상의 점수를 입력하세요."
                continue
            rows_scores.append((side == "ours", str(period), n))
    rows_stats = []
    with get_db() as cur:
        _get_comp(cur, cid)
        _game(cur, cid, tid)
        cur.execute("SELECT id FROM ankle_breaker.competition_players WHERE competition_id = %s", (cid,))
        valid = {r["id"] for r in cur.fetchall()}
    for i, s in enumerate(stats if isinstance(stats, list) else []):
        if not isinstance(s, dict) or s.get("player_id") not in valid or not PERIOD_RE.match(str(s.get("period"))):
            errs[f"stats.{i}"] = "선수・쿼터를 확인하세요."
            continue
        vals = {}
        for k in STAT_FIELDS:
            try:
                vals[k] = int(s.get(k) or 0)
            except (TypeError, ValueError):
                vals[k] = -1
        if min(vals.values()) < 0 or max(vals.values()) > 200:
            errs[f"stats.{i}"] = "0 이상의 숫자로 입력하세요."
            continue
        if vals["fg3m"] > vals["fg3a"] or vals["fg2m"] > vals["fg2a"] or vals["ftm"] > vals["fta"]:
            errs[f"stats.{i}"] = "성공 수는 시도 수보다 클 수 없습니다."
            continue
        if any(vals.values()):
            rows_stats.append((s["player_id"], str(s["period"]), vals))
    if errs:
        raise ApiError(400, "VALIDATION_ERROR", next(iter(errs.values())), errs)
    with get_db() as cur:
        cur.execute("DELETE FROM ankle_breaker.game_team_scores WHERE timeline_id = %s", (tid,))
        cur.execute("DELETE FROM ankle_breaker.game_player_stats WHERE timeline_id = %s", (tid,))
        for ours, period, n in rows_scores:
            cur.execute("INSERT INTO ankle_breaker.game_team_scores (timeline_id, is_our_team, period, points) VALUES (%s, %s, %s, %s)",
                        (tid, ours, period, n))
        for pid, period, vals in rows_stats:
            cur.execute(
                f"INSERT INTO ankle_breaker.game_player_stats (timeline_id, player_id, period, {', '.join(STAT_FIELDS)}) VALUES (%s, %s, %s, {', '.join(['%s'] * len(STAT_FIELDS))})",
                [tid, pid, period, *[vals[k] for k in STAT_FIELDS]],
            )
    return get_sheet(cid, tid)


def options():
    return {
        "branches": [{"id": b["id"], "name": b["name"]} for b in g.branches],
        "staff": [{"id": s["id"], "name": s["name"], "role": s["role"]} for s in staff_service.options(g.academy["id"], g.branch_id, all_staff=True)],
        "rosters": list_rosters(),
    }


# ── 수입・지출(28) 원천 ──────────────────────────────────────────────────

def _fee_loader(kind):
    sql = {
        "player": """SELECT p.fee_amount AS amount, p.fee_paid_on AS paid_on, p.fee_paid_method AS method, p.fee_status,
                            c.branch_id, c.name AS comp_name, m.name AS who
                       FROM ankle_breaker.competition_players p JOIN ankle_breaker.competitions c ON c.id = p.competition_id
                       JOIN ankle_breaker.members m ON m.id = p.member_id WHERE p.id = %s""",
        "companion": """SELECT x.fee_amount AS amount, x.fee_paid_on AS paid_on, x.fee_paid_method AS method, x.fee_status,
                               c.branch_id, c.name AS comp_name, x.name || ' (' || m.name || ' 동반)' AS who
                          FROM ankle_breaker.competition_companions x JOIN ankle_breaker.competitions c ON c.id = x.competition_id
                          JOIN ankle_breaker.competition_players p ON p.id = x.player_id JOIN ankle_breaker.members m ON m.id = p.member_id
                         WHERE x.id = %s""",
    }[kind]

    def load(cur, sid):
        cur.execute(sql, (sid,))
        r = cur.fetchone()
        if not r:
            return None
        if r["fee_status"] != "completed" or not r["amount"] or not r["paid_on"]:
            return r["branch_id"], None
        return r["branch_id"], {
            "category_code": "competition_fee",
            "tx_date": r["paid_on"],
            "amount": r["amount"],
            "method": r["method"],
            "description": f"{'동반자 ' if kind == 'companion' else ''}대회 참가비 · {r['who']} ({r['comp_name']})"[:200],
            "counterparty": r["who"],
        }

    return load


finance_service.register_source("competition_player_fee", "대회 참가비", "/competition/matches", _fee_loader("player"),
                                "SELECT id FROM ankle_breaker.competition_players")
finance_service.register_source("competition_companion_fee", "대회 동반자 참가비", "/competition/matches", _fee_loader("companion"),
                                "SELECT id FROM ankle_breaker.competition_companions")



def _receivables(branches):
    """미수금(28・30): 대회일이 지났는데 참가비(선수・동반자)가 납부 대기인 것. 지점 = 선수 멤버의 지점"""
    from utils.clock import today as kst_today
    with get_db() as cur:
        cur.execute(
            """SELECT 'player' AS kind, p.id, m.name AS who, c.name AS comp_name, c.start_date, COALESCE(p.fee_amount, c.fee) AS amount
                 FROM ankle_breaker.competition_players p
                 JOIN ankle_breaker.competitions c ON c.id = p.competition_id
                 JOIN ankle_breaker.members m ON m.id = p.member_id
                WHERE m.branch_id = ANY(%(b)s) AND c.status <> 'cancelled' AND p.fee_status = 'waiting' AND c.start_date < %(t)s
               UNION ALL
               SELECT 'companion', cp.id, cp.name, c.name, c.start_date, COALESCE(cp.fee_amount, c.companion_fee)
                 FROM ankle_breaker.competition_companions cp
                 JOIN ankle_breaker.competition_players p ON p.id = cp.player_id
                 JOIN ankle_breaker.competitions c ON c.id = cp.competition_id
                 JOIN ankle_breaker.members m ON m.id = p.member_id
                WHERE m.branch_id = ANY(%(b)s) AND c.status <> 'cancelled' AND cp.fee_status = 'waiting' AND c.start_date < %(t)s
                ORDER BY 5""",
            {"b": list(branches), "t": kst_today()},
        )
        return [{"key": f"competition_{r['kind']}:{r['id']}", "source": "대회 참가비", "target": r["who"],
                 "description": f"{'동반자 ' if r['kind'] == 'companion' else ''}{r['comp_name']}", "amount": r["amount"],
                 "base_date": r["start_date"].isoformat(), "base_label": "대회일", "link": "/competition/matches"}
                for r in cur.fetchall() if r["amount"]]


finance_service.RECEIVABLES = finance_service.RECEIVABLES + (_receivables,)

# ── 학원일정(29) 원천 ────────────────────────────────────────────────────

def _schedule_items(branch_id, start, end, _kinds):
    with get_db() as cur:
        cur.execute(_COMP_SELECT + " WHERE c.branch_id = %s AND c.status <> 'cancelled' AND c.start_date <= %s AND c.end_date >= %s",
                    (branch_id, end, start))
        rows = cur.fetchall()
    out = []
    for r in rows:
        details = [{"label": "유형", "value": TYPES[r["type"]]}, {"label": "기간", "value": f"{_d(r['start_date'])} ~ {_d(r['end_date'])}"}]
        if r["venue"]:
            details.append({"label": "장소", "value": r["venue"]})
        if r["opponent"]:
            details.append({"label": "상대팀", "value": r["opponent"]})
        if r["staff_names"]:
            details.append({"label": "인솔자", "value": ", ".join(r["staff_names"])})
        details.append({"label": "참가 선수", "value": f"{r['player_count']}명"})
        out.append({
            "key": f"competition:{r['id']}", "kind": "competition", "title": r["name"],
            "sub": " · ".join(x for x in (r["venue"], ", ".join(r["staff_names"])) if x),
            "start_date": _d(r["start_date"]), "end_date": _d(r["end_date"]), "start_time": None, "end_time": None, "all_day": True,
            "source_type": SOURCE, "source_id": r["id"], "occurrence_date": _d(r["start_date"]),
            "link": "/competition/matches", "editable": False, "tentative": False, "details": details,
        })
    return out


schedule_service.register_kind(35, "competition", "대회・시합", True, _schedule_items)
