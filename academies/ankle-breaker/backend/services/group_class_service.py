"""그룹 수업 (16_CLASS_GROUP.md). 지점별.

수업 이름(title) = {class name} {level 한글} {코치 이름}, 짧은 이름 = {class name}-{level 한글}(level이 없으면 생략).
시간표 배치(17)가 있는 수업은 배치를 먼저 끝내야 비활성화・삭제할 수 있다.
"""
from handler.db_handler import get_db
from handler.response_handler import ApiError
from services import pricing_service
from utils.forms import Form

CLASS_TYPES = ("hobby", "advanced")
LEVELS = {"lower": "저학년", "upper": "고학년", "beginner": "초급", "intermediate": "중급", "advanced": "상급"}

# 스펙 16의 기본 구성(등록 창의 "기본 구성 불러오기"). 코치・정원은 등록할 때 고른다.
TEMPLATES = [
    {"name": "새싹반", "class_type": "hobby", "level": None, "duration_min": 50, "age_min": 0, "age_max": 9, "plan": "hobby"},
    {"name": "초등반", "class_type": "hobby", "level": "lower", "duration_min": 80, "age_min": 7, "age_max": 14, "plan": "hobby"},
    {"name": "초등반", "class_type": "hobby", "level": "upper", "duration_min": 80, "age_min": 10, "age_max": 15, "plan": "hobby"},
    {"name": "중・고등반", "class_type": "hobby", "level": "beginner", "duration_min": 80, "age_min": 13, "age_max": 19, "plan": "hobby"},
    {"name": "중・고등반", "class_type": "hobby", "level": "intermediate", "duration_min": 80, "age_min": 13, "age_max": 19, "plan": "hobby"},
    {"name": "성인반", "class_type": "hobby", "level": "beginner", "duration_min": 50, "age_min": 18, "age_max": None, "plan": "hobby"},
    {"name": "성인반", "class_type": "hobby", "level": "intermediate", "duration_min": 50, "age_min": 18, "age_max": None, "plan": "hobby"},
    {"name": "성인반", "class_type": "hobby", "level": "advanced", "duration_min": 50, "age_min": 18, "age_max": None, "plan": "hobby"},
    {"name": "초등팀", "class_type": "advanced", "level": None, "duration_min": 80, "age_min": 7, "age_max": 15, "plan": "elementary team"},
    {"name": "중등팀", "class_type": "advanced", "level": None, "duration_min": 80, "age_min": 13, "age_max": 18, "plan": "middle school team"},
    {"name": "고등팀", "class_type": "advanced", "level": None, "duration_min": 80, "age_min": 15, "age_max": 20, "plan": "high school team"},
]


def _nf():
    return ApiError(404, "NOT_FOUND", "그룹 수업을 찾을 수 없습니다.")


def short_name(name, level):
    return f"{name}-{LEVELS[level]}" if level else name


def title(name, level, coach_name):
    return " ".join(x for x in (name, LEVELS.get(level) if level else None, coach_name) if x)


def age_text(age_min, age_max):
    return f"{age_min}세 이상" if age_max is None else f"{age_min}-{age_max}세"


_SELECT = """
SELECT gc.*, s.name AS coach_name, s.color AS coach_color, p.name AS plan_name, p.class_type AS plan_class_type,
       COALESCE((SELECT json_agg(json_build_object('id', cs.id, 'name', cs.name, 'is_active', cs.is_active) ORDER BY x.sort_order)
                   FROM ankle_breaker.group_class_subjects x JOIN ankle_breaker.curriculum_subjects cs ON cs.id = x.subject_id
                  WHERE x.group_class_id = gc.id), '[]') AS subjects,
       (SELECT count(*) FROM ankle_breaker.class_slots sl
         WHERE sl.group_class_id = gc.id AND (sl.end_date IS NULL OR sl.end_date >= (now() AT TIME ZONE 'Asia/Seoul')::date)) AS active_slot_count,
       (SELECT count(*) FROM ankle_breaker.class_slots sl WHERE sl.group_class_id = gc.id) AS slot_count
  FROM ankle_breaker.group_classes gc
  JOIN ankle_breaker.staff s ON s.id = gc.coach_id
  JOIN ankle_breaker.group_price_plans p ON p.id = gc.price_plan_id
"""


def serialize(r):
    return {
        "id": r["id"], "name": r["name"], "class_type": r["class_type"], "level": r["level"],
        "level_name": LEVELS.get(r["level"]) if r["level"] else None,
        "title": title(r["name"], r["level"], r["coach_name"]), "short_name": short_name(r["name"], r["level"]),
        "duration_min": r["duration_min"], "age_min": r["age_min"], "age_max": r["age_max"],
        "age_text": age_text(r["age_min"], r["age_max"]), "capacity": r["capacity"],
        "coach_id": r["coach_id"], "coach_name": r["coach_name"], "coach_color": r["coach_color"],
        "price_plan_id": r["price_plan_id"], "plan_name": r["plan_name"],
        "subjects": r["subjects"], "description": r["description"], "is_active": r["is_active"],
        "active_slot_count": r["active_slot_count"], "slot_count": r["slot_count"],
    }


def list_classes(branch_id, active_only=False):
    with get_db() as cur:
        cur.execute(_SELECT + " WHERE gc.branch_id = %s" + (" AND gc.is_active" if active_only else "")
                    + " ORDER BY gc.class_type DESC, gc.name, gc.age_min, gc.level NULLS FIRST, s.name, gc.id", (branch_id,))
        return [serialize(r) for r in cur.fetchall()]


def get_class(branch_id, cid, cur=None):
    def run(c):
        c.execute(_SELECT + " WHERE gc.id = %s AND gc.branch_id = %s", (cid, branch_id))
        r = c.fetchone()
        if not r:
            raise _nf()
        return serialize(r)

    if cur is not None:
        return run(cur)
    with get_db() as c:
        return run(c)


def options(branch_id):
    """등록 창: 코치, 사용 중인 가격표(현재 가격), 사용 중인 과목, 기본 구성"""
    pricing = pricing_service.get_pricing(branch_id)
    plans = [{"id": p["id"], "name": p["name"], "class_type": p["class_type"], "price": p["price"]} for p in pricing["plans"] if p["is_active"]]
    with get_db() as cur:
        cur.execute("SELECT id, name, levels, is_team_training FROM ankle_breaker.curriculum_subjects WHERE is_active ORDER BY sort_order, id")
        subjects = [{"id": r["id"], "name": r["name"], "levels": list(r["levels"]), "is_team_training": r["is_team_training"]} for r in cur.fetchall()]
    by_name = {p["name"]: p["id"] for p in plans}
    templates = [{**t, "short_name": short_name(t["name"], t["level"]), "price_plan_id": by_name.get(t["plan"])} for t in TEMPLATES]
    return {"coaches": pricing_service.coaches(branch_id), "plans": plans, "subjects": subjects,
            "levels": [{"value": k, "label": v} for k, v in LEVELS.items()], "templates": templates}


def _values(branch_id, data):
    f = Form(data)
    v = {
        "name": f.text("name", "class name", 50, required=True),
        "class_type": f.choice("class_type", "수업 종류", CLASS_TYPES),
        "level": data.get("level") or None,
        "duration_min": f.integer("duration_min", "수업 시간", lo=10, hi=300, required=True),
        "age_min": f.integer("age_min", "최소 나이", lo=0, hi=100, required=True),
        "age_max": f.integer("age_max", "최대 나이", lo=0, hi=100),
        "capacity": f.integer("capacity", "정원", lo=1, hi=999, required=True),
        "coach_id": f.ref("coach_id", "코치", required=True),
        "price_plan_id": f.ref("price_plan_id", "가격표", required=True),
        "description": f.text("description", "설명", 500),
    }
    if v["level"] is not None and v["level"] not in LEVELS:
        f.errors["level"] = "level을 확인하세요."
    if v["class_type"] == "advanced" and v["level"]:
        f.errors["level"] = "advanced(team) 수업은 level이 없습니다."
    if v["age_min"] is not None and v["age_max"] is not None and v["age_max"] < v["age_min"]:
        f.errors["age_max"] = "최소 나이보다 크거나 같아야 합니다."
    if v["coach_id"] and v["coach_id"] not in {c["id"] for c in pricing_service.coaches(branch_id)}:
        f.errors["coach_id"] = "이 지점의 코치를 선택하세요."
    subjects = data.get("subject_ids") or []
    if not isinstance(subjects, list) or not all(isinstance(x, int) for x in subjects):
        f.errors["subject_ids"] = "과목을 확인하세요."
        subjects = []
    f.check()
    with get_db() as cur:
        cur.execute("SELECT id, is_active FROM ankle_breaker.group_price_plans WHERE id = %s AND branch_id = %s", (v["price_plan_id"], branch_id))
        plan = cur.fetchone()
        if not plan:
            raise ApiError(400, "VALIDATION_ERROR", "가격표를 선택하세요.", {"price_plan_id": "가격표를 선택하세요."})
        if subjects:
            cur.execute("SELECT id, is_team_training FROM ankle_breaker.curriculum_subjects WHERE id = ANY(%s)", (subjects,))
            found = {r["id"]: r for r in cur.fetchall()}
            if set(subjects) - set(found):
                raise ApiError(400, "VALIDATION_ERROR", "과목을 확인하세요.", {"subject_ids": "과목을 확인하세요."})
            if v["class_type"] != "advanced" and any(found[s]["is_team_training"] for s in subjects):
                raise ApiError(400, "VALIDATION_ERROR", "team 훈련 과목은 advanced(team) 수업에서만 고를 수 있습니다.",
                               {"subject_ids": "team 훈련 과목은 advanced(team) 수업에서만 고를 수 있습니다."})
    v["subject_ids"] = list(dict.fromkeys(subjects))
    return v


def _save_subjects(cur, cid, ids):
    cur.execute("DELETE FROM ankle_breaker.group_class_subjects WHERE group_class_id = %s", (cid,))
    for n, sid in enumerate(ids, 1):
        cur.execute("INSERT INTO ankle_breaker.group_class_subjects (group_class_id, subject_id, sort_order) VALUES (%s, %s, %s)", (cid, sid, n))


def create_class(branch_id, data):
    v = _values(branch_id, data)
    with get_db() as cur:
        cur.execute(
            """INSERT INTO ankle_breaker.group_classes
                   (branch_id, name, class_type, level, duration_min, age_min, age_max, capacity, coach_id, price_plan_id, description)
               VALUES (%(b)s, %(name)s, %(class_type)s, %(level)s, %(duration_min)s, %(age_min)s, %(age_max)s, %(capacity)s,
                       %(coach_id)s, %(price_plan_id)s, %(description)s)
               RETURNING id""",
            {**v, "b": branch_id},
        )
        cid = cur.fetchone()["id"]
        _save_subjects(cur, cid, v["subject_ids"])
    return get_class(branch_id, cid)


def update_class(branch_id, cid, data):
    """코치・수업 시간이 바뀌면 앞으로의 날짜별 수업에도 반영한다(겹치면 저장하지 않음, 17)."""
    from services import class_schedule_service

    v = _values(branch_id, data)
    with get_db() as cur:
        before = get_class(branch_id, cid, cur)
        cur.execute(
            """UPDATE ankle_breaker.group_classes
                  SET name = %(name)s, class_type = %(class_type)s, level = %(level)s, duration_min = %(duration_min)s,
                      age_min = %(age_min)s, age_max = %(age_max)s, capacity = %(capacity)s, coach_id = %(coach_id)s,
                      price_plan_id = %(price_plan_id)s, description = %(description)s
                WHERE id = %(id)s""",
            {**v, "id": cid},
        )
        _save_subjects(cur, cid, v["subject_ids"])
        if before["coach_id"] != v["coach_id"] or before["duration_min"] != v["duration_min"]:
            class_schedule_service.apply_class_change(cur, branch_id, cid, v["coach_id"], v["duration_min"])
    return get_class(branch_id, cid)


def set_active(branch_id, cid, active):
    with get_db() as cur:
        c = get_class(branch_id, cid, cur)
        if not active and c["active_slot_count"]:
            raise ApiError(409, "CONFLICT", "시간표에 배치된 수업입니다. 수업시간표에서 배치를 먼저 종료하세요.")
        cur.execute("UPDATE ankle_breaker.group_classes SET is_active = %s WHERE id = %s", (bool(active), cid))
    return get_class(branch_id, cid)


def delete_class(branch_id, cid):
    with get_db() as cur:
        c = get_class(branch_id, cid, cur)
        if c["slot_count"]:
            raise ApiError(409, "CONFLICT", "시간표에 배치한 적이 있는 수업은 삭제할 수 없습니다. 비활성화하세요.")
        cur.execute("DELETE FROM ankle_breaker.group_classes WHERE id = %s", (cid,))
    return {"id": cid}
