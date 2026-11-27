"""코트 (05_COURTS.md).

- 종목・코트 종류: 학원 공통. 화면에서 추가・수정하고, 쓰는 중이면 비활성화만 한다.
- 코트: 지점별, 2단계(상위 코트는 최상위 코트만). 도면 위치는 도면 이미지 크기에 대한 비율(%).
- 마스터 도면: 지점마다 이미지 1장(jpg・png・webp). PDF는 받지 않는다.
- 예약 충돌 규칙과 "사용 중인 코트는 상위 코트를 바꿀 수 없다"는 수업(17)・렌탈(10)을 만들 때 잇는다.
"""
from psycopg2 import errors

from handler.db_handler import get_db
from handler.response_handler import ApiError, iso
from utils import uploads
from utils.forms import Form


def _not_found(what):
    return ApiError(404, "NOT_FOUND", f"{what}을(를) 찾을 수 없습니다.")


# ── 종목・코트 종류 (공통) ─────────────────────────────────────────────────

def list_sports():
    """종목과 그 종류(비활성 포함). 화면이 활성 여부로 거른다."""
    with get_db() as cur:
        cur.execute("SELECT id, code, name, sort_order, is_active FROM ankle_breaker.court_sports ORDER BY sort_order, id")
        sports = cur.fetchall()
        cur.execute("SELECT id, sport_id, name, sort_order, is_active FROM ankle_breaker.court_types ORDER BY sort_order, id")
        types = cur.fetchall()
        cur.execute("SELECT sport_id, court_type_id, count(*) AS n FROM ankle_breaker.courts GROUP BY sport_id, court_type_id")
        usage = cur.fetchall()
    sport_use = {}
    type_use = {}
    for u in usage:
        sport_use[u["sport_id"]] = sport_use.get(u["sport_id"], 0) + u["n"]
        if u["court_type_id"]:
            type_use[u["court_type_id"]] = u["n"]
    return [
        {
            **s,
            "court_count": sport_use.get(s["id"], 0),
            "types": [{**t, "court_count": type_use.get(t["id"], 0)} for t in types if t["sport_id"] == s["id"]],
        }
        for s in sports
    ]


def _sport_values(data):
    f = Form(data)
    values = {"name": f.text("name", "종목", 30, required=True), "is_active": f.flag("is_active", True)}
    f.check()
    return values


def _dup(field, msg):
    return ApiError(409, "CONFLICT", msg, {field: msg})


def create_sport(data):
    v = _sport_values(data)
    try:
        with get_db() as cur:
            cur.execute(
                """
                INSERT INTO ankle_breaker.court_sports (name, is_active, sort_order)
                VALUES (%(name)s, %(is_active)s, (SELECT COALESCE(max(sort_order), 0) + 1 FROM ankle_breaker.court_sports))
                RETURNING id
                """,
                v,
            )
            return cur.fetchone()["id"]
    except errors.UniqueViolation:
        raise _dup("name", "이미 있는 종목입니다.") from None


def update_sport(sport_id, data):
    v = _sport_values(data)
    try:
        with get_db() as cur:
            cur.execute("UPDATE ankle_breaker.court_sports SET name = %(name)s, is_active = %(is_active)s WHERE id = %(id)s",
                        {**v, "id": sport_id})
            if cur.rowcount == 0:
                raise _not_found("종목")
    except errors.UniqueViolation:
        raise _dup("name", "이미 있는 종목입니다.") from None


def _type_values(data):
    f = Form(data)
    values = {"name": f.text("name", "종류", 30, required=True), "is_active": f.flag("is_active", True)}
    f.check()
    return values


def create_type(sport_id, data):
    v = _type_values(data)
    try:
        with get_db() as cur:
            cur.execute("SELECT 1 FROM ankle_breaker.court_sports WHERE id = %s", (sport_id,))
            if not cur.fetchone():
                raise _not_found("종목")
            cur.execute(
                """
                INSERT INTO ankle_breaker.court_types (sport_id, name, is_active, sort_order)
                VALUES (%(sport_id)s, %(name)s, %(is_active)s,
                        (SELECT COALESCE(max(sort_order), 0) + 1 FROM ankle_breaker.court_types WHERE sport_id = %(sport_id)s))
                RETURNING id
                """,
                {**v, "sport_id": sport_id},
            )
            return cur.fetchone()["id"]
    except errors.UniqueViolation:
        raise _dup("name", "이 종목에 이미 있는 종류입니다.") from None


def update_type(type_id, data):
    v = _type_values(data)
    try:
        with get_db() as cur:
            cur.execute("UPDATE ankle_breaker.court_types SET name = %(name)s, is_active = %(is_active)s WHERE id = %(id)s",
                        {**v, "id": type_id})
            if cur.rowcount == 0:
                raise _not_found("코트 종류")
    except errors.UniqueViolation:
        raise _dup("name", "이 종목에 이미 있는 종류입니다.") from None


def delete_type(type_id):
    """쓰는 코트가 없을 때만 지운다(쓰는 중이면 비활성화)."""
    with get_db() as cur:
        cur.execute("SELECT 1 FROM ankle_breaker.courts WHERE court_type_id = %s LIMIT 1", (type_id,))
        if cur.fetchone():
            raise ApiError(409, "IN_USE", "이 종류를 쓰는 코트가 있어 지울 수 없습니다. 비활성화하세요.")
        cur.execute("DELETE FROM ankle_breaker.court_types WHERE id = %s", (type_id,))
        if cur.rowcount == 0:
            raise _not_found("코트 종류")


def delete_sport(sport_id):
    with get_db() as cur:
        cur.execute("SELECT 1 FROM ankle_breaker.courts WHERE sport_id = %s LIMIT 1", (sport_id,))
        if cur.fetchone():
            raise ApiError(409, "IN_USE", "이 종목을 쓰는 코트가 있어 지울 수 없습니다. 비활성화하세요.")
        cur.execute("DELETE FROM ankle_breaker.court_types WHERE sport_id = %s", (sport_id,))
        cur.execute("DELETE FROM ankle_breaker.court_sports WHERE id = %s", (sport_id,))
        if cur.rowcount == 0:
            raise _not_found("종목")


# ── 마스터 도면 (지점별) ──────────────────────────────────────────────────

def _plan(row):
    if not row:
        return None
    return {
        "image_url": uploads.public_url(row["image_path"]),
        "original_filename": row["original_filename"],
        "image_width": row["image_width"],
        "image_height": row["image_height"],
        "updated_at": iso(row["updated_at"]),
    }


def get_floor_plan(branch_id):
    with get_db() as cur:
        cur.execute("SELECT * FROM ankle_breaker.court_floor_plans WHERE branch_id = %s", (branch_id,))
        return _plan(cur.fetchone())


def save_floor_plan(branch_id, staff_id, file, width, height):
    """이미지 크기(width・height)는 화면이 이미지를 읽어 보낸다. 위치 비율은 도면이 바뀌어도 그대로 둔다."""
    f = Form({"image_width": width, "image_height": height})
    w = f.integer("image_width", "이미지 가로", lo=1, hi=20000, required=True)
    h = f.integer("image_height", "이미지 세로", lo=1, hi=20000, required=True)
    f.check()
    path = uploads.save_image(file, "courts", scope=branch_id)
    with get_db() as cur:
        cur.execute("SELECT image_path FROM ankle_breaker.court_floor_plans WHERE branch_id = %s", (branch_id,))
        old = cur.fetchone()
        cur.execute(
            """
            INSERT INTO ankle_breaker.court_floor_plans (branch_id, image_path, original_filename, image_width, image_height, updated_by)
            VALUES (%s, %s, %s, %s, %s, %s)
            ON CONFLICT (branch_id) DO UPDATE
               SET image_path = EXCLUDED.image_path, original_filename = EXCLUDED.original_filename,
                   image_width = EXCLUDED.image_width, image_height = EXCLUDED.image_height,
                   updated_by = EXCLUDED.updated_by
            RETURNING *
            """,
            (branch_id, path, file.filename[:255], w, h, staff_id),
        )
        row = cur.fetchone()
    if old:
        uploads.delete_file(old["image_path"])
    return _plan(row)


# ── 코트 (지점별) ─────────────────────────────────────────────────────────

_COURT_SELECT = """
    SELECT c.*, p.name AS parent_name, s.name AS sport_name, t.name AS court_type_name,
           (SELECT count(*) FROM ankle_breaker.courts ch WHERE ch.parent_id = c.id) AS child_count
      FROM ankle_breaker.courts c
      LEFT JOIN ankle_breaker.courts p ON p.id = c.parent_id
      JOIN ankle_breaker.court_sports s ON s.id = c.sport_id
      LEFT JOIN ankle_breaker.court_types t ON t.id = c.court_type_id
"""


def _num(v):
    return float(v) if v is not None else None


def _court(row):
    has_map = row["map_x"] is not None
    return {
        "id": row["id"],
        "name": row["name"],
        "parent_id": row["parent_id"],
        "parent_name": row["parent_name"],
        "sport_id": row["sport_id"],
        "sport_name": row["sport_name"],
        "court_type_id": row["court_type_id"],
        "court_type_name": row["court_type_name"],
        "width_m": _num(row["width_m"]),
        "length_m": _num(row["length_m"]),
        "description": row["description"],
        "map": {k: _num(row[f"map_{k[0]}"]) for k in ("x", "y", "w", "h")} if has_map else None,
        "child_count": row["child_count"],
        "is_active": row["is_active"],
        "created_at": iso(row["created_at"]),
    }


def list_courts(branch_id, include_inactive):
    """상위 코트 다음에 그 하위 코트가 오도록 정렬한다."""
    with get_db() as cur:
        cur.execute(
            _COURT_SELECT + """
             WHERE c.branch_id = %s AND (%s OR c.is_active)
             ORDER BY COALESCE(p.sort_order, c.sort_order), COALESCE(p.name, c.name), c.parent_id NULLS FIRST,
                      c.sort_order, c.name
            """,
            (branch_id, include_inactive),
        )
        return [_court(r) for r in cur.fetchall()]


def _court_values(cur, branch_id, data, court_id=None):
    f = Form(data)
    v = {
        "name": f.text("name", "코트명", 50, required=True),
        "parent_id": f.ref("parent_id", "상위 코트"),
        "sport_id": f.ref("sport_id", "종목", required=True),
        "court_type_id": f.ref("court_type_id", "종류"),
        "width_m": f.decimal("width_m", "가로규격", lo=0.1, hi=9999.9),
        "length_m": f.decimal("length_m", "세로규격", lo=0.1, hi=9999.9),
        "description": f.text("description", "설명", 255),
        "is_active": f.flag("is_active", True),
    }
    m = data.get("map") if isinstance(data, dict) else None
    v.update(map_x=None, map_y=None, map_w=None, map_h=None)
    if m:
        mf = Form(m if isinstance(m, dict) else {})
        x, y = mf.decimal("x", "위치", 0, 100, True), mf.decimal("y", "위치", 0, 100, True)
        w, h = mf.decimal("w", "위치", 0.5, 100, True), mf.decimal("h", "위치", 0.5, 100, True)
        if mf.errors or x + w > 100.001 or y + h > 100.001:
            f.errors["map"] = "도면 위치가 올바르지 않습니다. 다시 그려 주세요."
        else:
            v.update(map_x=x, map_y=y, map_w=w, map_h=h)
    f.check()

    if v["parent_id"]:
        if court_id and v["parent_id"] == court_id:
            raise ApiError(400, "VALIDATION_ERROR", "자기 자신을 상위 코트로 정할 수 없습니다.", {"parent_id": "자기 자신은 고를 수 없습니다."})
        cur.execute("SELECT parent_id FROM ankle_breaker.courts WHERE id = %s AND branch_id = %s", (v["parent_id"], branch_id))
        parent = cur.fetchone()
        if not parent:
            raise ApiError(400, "VALIDATION_ERROR", "상위 코트를 확인하세요.", {"parent_id": "이 지점의 코트를 고르세요."})
        if parent["parent_id"] is not None:
            raise ApiError(400, "VALIDATION_ERROR", "상위 코트는 최상위 코트만 고를 수 있습니다.",
                           {"parent_id": "하위 코트는 상위 코트가 될 수 없습니다(2단계까지)."})
        if court_id:
            cur.execute("SELECT 1 FROM ankle_breaker.courts WHERE parent_id = %s LIMIT 1", (court_id,))
            if cur.fetchone():
                raise ApiError(400, "VALIDATION_ERROR", "하위 코트가 있는 코트는 다른 코트의 하위가 될 수 없습니다.",
                               {"parent_id": "하위 코트가 있어 상위 코트를 정할 수 없습니다(2단계까지)."})
    cur.execute("SELECT 1 FROM ankle_breaker.court_sports WHERE id = %s", (v["sport_id"],))
    if not cur.fetchone():
        raise ApiError(400, "VALIDATION_ERROR", "종목을 확인하세요.", {"sport_id": "종목을 다시 고르세요."})
    if v["court_type_id"]:
        cur.execute("SELECT 1 FROM ankle_breaker.court_types WHERE id = %s AND sport_id = %s", (v["court_type_id"], v["sport_id"]))
        if not cur.fetchone():
            raise ApiError(400, "VALIDATION_ERROR", "종류를 확인하세요.", {"court_type_id": "이 종목의 종류를 고르세요."})
    return v


def _name_conflict():
    return _dup("name", "이 지점에 이미 있는 코트명입니다.")


def _court_row(cur, branch_id, court_id):
    cur.execute(_COURT_SELECT + " WHERE c.id = %s AND c.branch_id = %s", (court_id, branch_id))
    row = cur.fetchone()
    if not row:
        raise _not_found("코트")
    return row


def create_court(branch_id, data):
    try:
        with get_db() as cur:
            v = _court_values(cur, branch_id, data)
            cur.execute(
                """
                INSERT INTO ankle_breaker.courts
                       (branch_id, name, parent_id, sport_id, court_type_id, width_m, length_m, description,
                        map_x, map_y, map_w, map_h, is_active, sort_order)
                VALUES (%(branch_id)s, %(name)s, %(parent_id)s, %(sport_id)s, %(court_type_id)s, %(width_m)s, %(length_m)s,
                        %(description)s, %(map_x)s, %(map_y)s, %(map_w)s, %(map_h)s, %(is_active)s,
                        (SELECT COALESCE(max(sort_order), 0) + 1 FROM ankle_breaker.courts WHERE branch_id = %(branch_id)s))
                RETURNING id
                """,
                {**v, "branch_id": branch_id},
            )
            return _court(_court_row(cur, branch_id, cur.fetchone()["id"]))
    except errors.UniqueViolation:
        raise _name_conflict() from None


def update_court(branch_id, court_id, data):
    try:
        with get_db() as cur:
            _court_row(cur, branch_id, court_id)
            v = _court_values(cur, branch_id, data, court_id)
            cur.execute(
                """
                UPDATE ankle_breaker.courts
                   SET name = %(name)s, parent_id = %(parent_id)s, sport_id = %(sport_id)s, court_type_id = %(court_type_id)s,
                       width_m = %(width_m)s, length_m = %(length_m)s, description = %(description)s,
                       map_x = %(map_x)s, map_y = %(map_y)s, map_w = %(map_w)s, map_h = %(map_h)s, is_active = %(is_active)s
                 WHERE id = %(id)s
                """,
                {**v, "id": court_id},
            )
            return _court(_court_row(cur, branch_id, court_id))
    except errors.UniqueViolation:
        raise _name_conflict() from None
