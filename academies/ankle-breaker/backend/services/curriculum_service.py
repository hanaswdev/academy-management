"""커리큘럼 (13_CLASS_CURRICULUM.md). 학원 공통(지점 구분 없음).

과목(subject) → step(seq 순서, 커리큘럼 content + 체크리스트 prerequisite), 클래스 체크리스트(class_guidelines).
여기서 만든 과목은 그룹 수업(16)・수업시간표(17)・레슨 기록(24)에서 쓴다. 쓰이는 과목・step은 지우지 않고 비활성화한다.
"""
from psycopg2 import errors

from handler.db_handler import get_db
from handler.response_handler import ApiError
from services import file_service
from utils.forms import Form

LEVELS = ("beginner", "intermediate", "advanced")
IMAGE_FEATURE = "curriculum_image"


def _nf(what):
    return ApiError(404, "NOT_FOUND", f"{what}을(를) 찾을 수 없습니다.")


def _lines(text):
    return [x for x in (text or "").split("\n") if x.strip()]


def _in_use_subject(cur, subject_id):
    """그룹 수업(16)・수업시간표(17)・레슨 기록(24)이 생기면 여기서 참조를 확인한다."""
    return False


def _in_use_step(cur, step_id):
    return False


# ── 과목 ────────────────────────────────────────────────────────────────

_SUBJECT_SQL = """
SELECT s.*, f.original_filename AS image_filename,
       (SELECT count(*) FROM ankle_breaker.curriculum_steps x WHERE x.subject_id = s.id AND x.is_active) AS step_count
  FROM ankle_breaker.curriculum_subjects s
  LEFT JOIN ankle_breaker.files f ON f.id = s.image_file_id
"""


def _subject(r):
    return {
        "id": r["id"], "name": r["name"], "description": r["description"], "levels": list(r["levels"] or []),
        "is_team_training": r["is_team_training"], "sort_order": r["sort_order"], "is_active": r["is_active"],
        "image": {"id": r["image_file_id"], "original_filename": r["image_filename"]} if r["image_file_id"] else None,
        "step_count": r["step_count"],
    }


def _step(r):
    return {
        "id": r["id"], "subject_id": r["subject_id"], "seq": r["seq"], "name": r["name"],
        "display_name": r["name"] or f"Step{r['seq']}",
        "content": r["content"], "prerequisite": r["prerequisite"], "is_active": r["is_active"],
    }


def list_subjects(active_only=False):
    with get_db() as cur:
        cur.execute(_SUBJECT_SQL + (" WHERE s.is_active" if active_only else "") + " ORDER BY s.sort_order, s.id")
        return [_subject(r) for r in cur.fetchall()]


def _get_subject(cur, sid):
    cur.execute(_SUBJECT_SQL + " WHERE s.id = %s", (sid,))
    r = cur.fetchone()
    if not r:
        raise _nf("과목")
    return r


def get_subject(sid):
    with get_db() as cur:
        s = _subject(_get_subject(cur, sid))
        cur.execute("SELECT * FROM ankle_breaker.curriculum_steps WHERE subject_id = %s ORDER BY seq", (sid,))
        s["steps"] = [_step(r) for r in cur.fetchall()]
    return s


def _subject_values(data):
    f = Form(data)
    v = {
        "name": f.text("name", "과목 이름", 50, required=True),
        "description": f.text("description", "설명", 500),
        "is_team_training": f.flag("is_team_training", False),
        "is_active": f.flag("is_active", True),
        "image_file_id": f.ref("image_file_id", "대표사진"),
    }
    levels = data.get("levels") if isinstance(data, dict) else None
    if not isinstance(levels, list) or not levels or any(x not in LEVELS for x in levels):
        f.errors["levels"] = "난이도를 하나 이상 선택하세요."
        levels = []
    v["levels"] = [x for x in LEVELS if x in levels]
    if v["is_team_training"] and v["levels"] != ["advanced"]:
        f.errors["is_team_training"] = "team 훈련 과목은 난이도가 상급(advanced)만이어야 합니다."
    f.check()
    v["image_file_id"] = file_service.check_attachable(v["image_file_id"], IMAGE_FEATURE, None)
    if v["image_file_id"]:
        row = file_service.get_file(v["image_file_id"])
        if not (row["content_type"] or "").startswith("image/"):
            raise ApiError(400, "VALIDATION_ERROR", "대표사진은 이미지 파일만 올릴 수 있습니다.", {"image_file_id": "이미지 파일만 올릴 수 있습니다."})
    return v


def _dup_name():
    return ApiError(409, "CONFLICT", "같은 이름의 과목이 있습니다.", {"name": "같은 이름의 과목이 있습니다."})


def create_subject(data):
    v = _subject_values(data)
    try:
        with get_db() as cur:
            cur.execute(
                """INSERT INTO ankle_breaker.curriculum_subjects (name, description, levels, is_team_training, image_file_id, is_active, sort_order)
                   VALUES (%(name)s, %(description)s, %(levels)s, %(is_team_training)s, %(image_file_id)s, %(is_active)s,
                           (SELECT COALESCE(max(sort_order), 0) + 1 FROM ankle_breaker.curriculum_subjects))
                   RETURNING id""",
                v,
            )
            sid = cur.fetchone()["id"]
    except errors.UniqueViolation:
        raise _dup_name()
    return get_subject(sid)


def update_subject(sid, data):
    v = _subject_values(data)
    try:
        with get_db() as cur:
            _get_subject(cur, sid)
            cur.execute(
                """UPDATE ankle_breaker.curriculum_subjects
                      SET name = %(name)s, description = %(description)s, levels = %(levels)s, is_team_training = %(is_team_training)s,
                          image_file_id = %(image_file_id)s, is_active = %(is_active)s
                    WHERE id = %(id)s""",
                {**v, "id": sid},
            )
    except errors.UniqueViolation:
        raise _dup_name()
    return get_subject(sid)


def set_subject_active(sid, active):
    with get_db() as cur:
        _get_subject(cur, sid)
        cur.execute("UPDATE ankle_breaker.curriculum_subjects SET is_active = %s WHERE id = %s", (bool(active), sid))
    return get_subject(sid)


def delete_subject(sid):
    with get_db() as cur:
        _get_subject(cur, sid)
        if _in_use_subject(cur, sid):
            raise ApiError(409, "CONFLICT", "수업에서 쓰는 과목은 삭제할 수 없습니다. 비활성화하세요.")
        cur.execute("DELETE FROM ankle_breaker.curriculum_subjects WHERE id = %s", (sid,))
    return {"id": sid}


def reorder_subjects(ids):
    if not isinstance(ids, list) or not all(isinstance(i, int) for i in ids):
        raise ApiError(400, "VALIDATION_ERROR", "순서를 확인하세요.")
    with get_db() as cur:
        for n, sid in enumerate(ids, 1):
            cur.execute("UPDATE ankle_breaker.curriculum_subjects SET sort_order = %s WHERE id = %s", (n, sid))
    return list_subjects()


# ── step ────────────────────────────────────────────────────────────────

def _get_step(cur, sid, step_id):
    cur.execute("SELECT * FROM ankle_breaker.curriculum_steps WHERE id = %s AND subject_id = %s", (step_id, sid))
    r = cur.fetchone()
    if not r:
        raise _nf("step")
    return r


def _step_values(data):
    f = Form(data)
    v = {
        "name": f.text("name", "step 이름", 50),
        "content": f.text("content", "커리큘럼", 5000, required=True),
        "prerequisite": f.text("prerequisite", "체크리스트", 2000),
        "is_active": f.flag("is_active", True),
    }
    f.check()
    v["content"] = "\n".join(x.rstrip() for x in _lines(v["content"]))
    v["prerequisite"] = "\n".join(x.rstrip() for x in _lines(v["prerequisite"])) or None
    return v


def create_step(sid, data):
    v = _step_values(data)
    with get_db() as cur:
        _get_subject(cur, sid)
        cur.execute(
            """INSERT INTO ankle_breaker.curriculum_steps (subject_id, seq, name, content, prerequisite, is_active)
               VALUES (%(sid)s, (SELECT COALESCE(max(seq), 0) + 1 FROM ankle_breaker.curriculum_steps WHERE subject_id = %(sid)s),
                       %(name)s, %(content)s, %(prerequisite)s, %(is_active)s)
               RETURNING *""",
            {**v, "sid": sid},
        )
        return _step(cur.fetchone())


def update_step(sid, step_id, data):
    v = _step_values(data)
    with get_db() as cur:
        _get_step(cur, sid, step_id)
        cur.execute(
            """UPDATE ankle_breaker.curriculum_steps SET name = %(name)s, content = %(content)s, prerequisite = %(prerequisite)s,
                      is_active = %(is_active)s WHERE id = %(id)s RETURNING *""",
            {**v, "id": step_id},
        )
        return _step(cur.fetchone())


def _renumber(cur, sid, ids):
    for n, step_id in enumerate(ids, 1):
        cur.execute("UPDATE ankle_breaker.curriculum_steps SET seq = %s WHERE id = %s AND subject_id = %s", (n, step_id, sid))


def delete_step(sid, step_id):
    with get_db() as cur:
        _get_step(cur, sid, step_id)
        if _in_use_step(cur, step_id):
            raise ApiError(409, "CONFLICT", "레슨 기록에서 쓴 step은 삭제할 수 없습니다. 비활성화하세요.")
        cur.execute("DELETE FROM ankle_breaker.curriculum_steps WHERE id = %s", (step_id,))
        cur.execute("SELECT id FROM ankle_breaker.curriculum_steps WHERE subject_id = %s ORDER BY seq", (sid,))
        _renumber(cur, sid, [r["id"] for r in cur.fetchall()])
    return {"id": step_id}


def reorder_steps(sid, ids):
    """드래그로 순서를 바꾸면 seq를 1부터 다시 매긴다(같은 과목의 step 전부를 받아야 한다)."""
    with get_db() as cur:
        _get_subject(cur, sid)
        cur.execute("SELECT id FROM ankle_breaker.curriculum_steps WHERE subject_id = %s", (sid,))
        current = {r["id"] for r in cur.fetchall()}
        if not isinstance(ids, list) or set(ids) != current or len(ids) != len(current):
            raise ApiError(400, "VALIDATION_ERROR", "step 순서를 확인하세요. 화면을 새로 고친 뒤 다시 시도하세요.")
        _renumber(cur, sid, ids)
    return get_subject(sid)["steps"]


# ── 클래스 체크리스트 ────────────────────────────────────────────────────

def list_guidelines(active_only=False):
    with get_db() as cur:
        cur.execute(
            "SELECT id, content, sort_order, is_active FROM ankle_breaker.class_guidelines"
            + (" WHERE is_active" if active_only else "") + " ORDER BY sort_order, id"
        )
        return cur.fetchall()


def _guideline_values(data):
    f = Form(data)
    v = {"content": f.text("content", "내용", 500, required=True), "is_active": f.flag("is_active", True)}
    f.check()
    return v


def create_guideline(data):
    v = _guideline_values(data)
    with get_db() as cur:
        cur.execute(
            """INSERT INTO ankle_breaker.class_guidelines (content, is_active, sort_order)
               VALUES (%(content)s, %(is_active)s, (SELECT COALESCE(max(sort_order), 0) + 1 FROM ankle_breaker.class_guidelines))
               RETURNING id, content, sort_order, is_active""",
            v,
        )
        return cur.fetchone()


def update_guideline(gid, data):
    v = _guideline_values(data)
    with get_db() as cur:
        cur.execute(
            "UPDATE ankle_breaker.class_guidelines SET content = %(content)s, is_active = %(is_active)s WHERE id = %(id)s "
            "RETURNING id, content, sort_order, is_active",
            {**v, "id": gid},
        )
        r = cur.fetchone()
    if not r:
        raise _nf("체크리스트")
    return r


def delete_guideline(gid):
    with get_db() as cur:
        cur.execute("DELETE FROM ankle_breaker.class_guidelines WHERE id = %s RETURNING id", (gid,))
        if not cur.fetchone():
            raise _nf("체크리스트")
    return {"id": gid}


def reorder_guidelines(ids):
    if not isinstance(ids, list) or not all(isinstance(i, int) for i in ids):
        raise ApiError(400, "VALIDATION_ERROR", "순서를 확인하세요.")
    with get_db() as cur:
        for n, gid in enumerate(ids, 1):
            cur.execute("UPDATE ankle_breaker.class_guidelines SET sort_order = %s WHERE id = %s", (n, gid))
    return list_guidelines()
