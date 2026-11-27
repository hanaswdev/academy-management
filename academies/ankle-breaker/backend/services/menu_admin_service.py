"""메뉴 관리 화면 (02_MENUS.md): 지점별 메뉴 구성 일괄 저장, 스태프별 메뉴 권한 매트릭스."""
import re
import unicodedata

from config import SUPER_ROLES
from handler.db_handler import get_db
from handler.response_handler import ApiError
from services.menu_service import list_branch_menus

# 메뉴 관리: 원장과, 원장이 이 메뉴 권한을 준 매니저・지점장이 쓴다. 메뉴는 늘 켜져 있어야 한다.
# 메뉴 관리 권한 자체는 원장만 주고 뺄 수 있고, 지점 역할이 매니저・지점장인 스태프에게만 줄 수 있다.
# (경로는 바뀔 수 있으므로 code로 판단)
MENU_ADMIN_CODE = "settings_menus"
MENU_ADMIN_ROLES = ("branch_manager", "manager")

_ICON = re.compile(r"^(tb:)?[a-z0-9]+(-[a-z0-9]+)*$")  # Lucide 이름, 또는 tb: 접두어의 Tabler 이름
# 서비스 경로: /로 시작하는 소문자・숫자・하이픈 경로 (예: /settings/staff)
_PATH = re.compile(r"^(/[a-z0-9]+(-[a-z0-9]+)*)+$")


def _nfc(value):
    return unicodedata.normalize("NFC", value.strip()) if isinstance(value, str) else value


def _is_int(value):
    return isinstance(value, int) and not isinstance(value, bool)


def _validation(fields):
    raise ApiError(400, "VALIDATION_ERROR", "입력값을 확인하세요.", fields)


# ── 메뉴 구성 ───────────────────────────────────────────────────────────────

def get_branch_menus(branch_id):
    """지점의 메뉴 배치(비활성 포함). 카테고리 순서 → 메뉴 순서."""
    return list_branch_menus(branch_id, active_only=False)


def save_branch_menus(branch_id, items):
    """메뉴 구성 일괄 저장. items: [{menu_id, path, category, category_order, category_icon, sort_order, name_override, icon, is_active}]

    path(서비스 경로)는 메뉴 마스터(menus.path) 값이라 모든 지점에 함께 적용된다.
    """
    if not isinstance(items, list) or not items:
        raise ApiError(400, "VALIDATION_ERROR", "저장할 메뉴 목록이 없습니다.")

    with get_db() as cur:
        cur.execute("SELECT id, code, path, icon FROM ankle_breaker.menus")
        master = cur.fetchall()
    paths = {r["id"]: r["path"] for r in master}
    codes = {r["id"]: r["code"] for r in master}
    new_paths = {}
    default_icons = {r["id"]: r["icon"] for r in master}

    fields = {}
    rows = []
    seen = set()
    category_orders = {}
    category_icons = {}
    for i, raw in enumerate(items):
        key = f"items[{i}]"
        if not isinstance(raw, dict):
            fields[key] = "메뉴 항목 형식이 올바르지 않습니다."
            continue
        menu_id = raw.get("menu_id")
        if not _is_int(menu_id) or menu_id not in paths:
            fields[f"{key}.menu_id"] = "등록되지 않은 메뉴입니다."
            continue
        if menu_id in seen:
            fields[f"{key}.menu_id"] = "같은 메뉴가 두 번 들어 있습니다."
            continue
        seen.add(menu_id)

        path = raw.get("path", paths[menu_id])
        path = path.strip().rstrip("/") if isinstance(path, str) else None
        if not path:
            fields[f"{key}.path"] = "서비스 경로를 입력하세요."
        elif len(path) > 255 or not _PATH.match(path):
            fields[f"{key}.path"] = "/로 시작하는 영문 소문자・숫자・하이픈 경로여야 합니다(예: /settings/staff)."
        elif path in new_paths.values():
            fields[f"{key}.path"] = "다른 메뉴와 경로가 같습니다."
        else:
            new_paths[menu_id] = path

        category = _nfc(raw.get("category"))
        if not isinstance(category, str) or not category:
            fields[f"{key}.category"] = "카테고리를 입력하세요."
        elif len(category) > 50:
            fields[f"{key}.category"] = "카테고리는 50자 이하여야 합니다."

        category_order = raw.get("category_order")
        sort_order = raw.get("sort_order")
        if not _is_int(category_order) or category_order < 0:
            fields[f"{key}.category_order"] = "카테고리 순서는 0 이상의 정수여야 합니다."
        if not _is_int(sort_order) or sort_order < 0:
            fields[f"{key}.sort_order"] = "메뉴 순서는 0 이상의 정수여야 합니다."
        if isinstance(category, str) and category and _is_int(category_order):
            prev = category_orders.setdefault(category, category_order)
            if prev != category_order:
                fields[f"{key}.category_order"] = "같은 카테고리는 순서가 같아야 합니다."

        category_icon = raw.get("category_icon")
        category_icon = category_icon.strip() if isinstance(category_icon, str) else None
        if not category_icon or len(category_icon) > 50 or not _ICON.match(category_icon):
            fields[f"{key}.category_icon"] = "카테고리 아이콘은 Lucide 이름(예: layout-dashboard)이나 Tabler 이름(예: tb:ball-basketball)이어야 합니다."
        elif isinstance(category, str) and category:
            if category_icons.setdefault(category, category_icon) != category_icon:
                fields[f"{key}.category_icon"] = "같은 카테고리는 아이콘이 같아야 합니다."

        name_override = raw.get("name_override")
        if name_override is not None:
            if not isinstance(name_override, str):
                fields[f"{key}.name_override"] = "메뉴명이 올바르지 않습니다."
            else:
                name_override = _nfc(name_override) or None
                if name_override and len(name_override) > 100:
                    fields[f"{key}.name_override"] = "메뉴명은 100자 이하여야 합니다."

        icon = raw.get("icon")
        if icon is not None:
            if not isinstance(icon, str):
                fields[f"{key}.icon"] = "아이콘이 올바르지 않습니다."
            else:
                icon = icon.strip() or None
                if icon and (len(icon) > 50 or not _ICON.match(icon)):
                    fields[f"{key}.icon"] = "Lucide 이름(예: layout-dashboard)이나 Tabler 이름(예: tb:ball-basketball)이어야 합니다."

        is_active = raw.get("is_active", True)
        if not isinstance(is_active, bool):
            fields[f"{key}.is_active"] = "활성 여부가 올바르지 않습니다."
        elif not is_active and codes[menu_id] == MENU_ADMIN_CODE:
            fields[f"{key}.is_active"] = "메뉴 관리는 끌 수 없습니다."

        if icon == default_icons[menu_id]:
            icon = None  # 기본 아이콘이면 따로 저장하지 않는다 (menus.icon을 따른다)

        rows.append((menu_id, category, category_order, category_icon, sort_order, name_override, icon, is_active))

    # 목록에 없는 메뉴의 경로와도 겹치면 안 된다
    for i, raw in enumerate(items):
        mid = raw.get("menu_id") if isinstance(raw, dict) else None
        if mid in new_paths:
            clash = [o for o, p in paths.items() if o not in new_paths and p == new_paths[mid]]
            if clash:
                fields[f"items[{i}].path"] = "다른 메뉴와 경로가 같습니다."

    if fields:
        _validation(fields)

    changed_paths = {mid: p for mid, p in new_paths.items() if p != paths[mid]}
    if changed_paths:
        with get_db() as cur:
            # UNIQUE(path) 충돌을 피하려고 먼저 임시 값으로 비운 뒤 새 경로를 넣는다
            for mid in changed_paths:
                cur.execute("UPDATE ankle_breaker.menus SET path = '#' || id WHERE id = %s", (mid,))
            for mid, p in changed_paths.items():
                cur.execute("UPDATE ankle_breaker.menus SET path = %s WHERE id = %s", (p, mid))

    list_branch_menus(branch_id)  # 빠진 메뉴 행을 기본값으로 채운다 (ensure_branch_menus)
    with get_db() as cur:
        for menu_id, category, category_order, category_icon, sort_order, name_override, icon, is_active in rows:
            cur.execute(
                """
                INSERT INTO ankle_breaker.branch_menus
                       (branch_id, menu_id, category, category_order, category_icon, sort_order, name_override, icon, is_active)
                VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s)
                ON CONFLICT (branch_id, menu_id) DO UPDATE
                   SET category = EXCLUDED.category,
                       category_order = EXCLUDED.category_order,
                       category_icon = EXCLUDED.category_icon,
                       sort_order = EXCLUDED.sort_order,
                       name_override = EXCLUDED.name_override,
                       icon = EXCLUDED.icon,
                       is_active = EXCLUDED.is_active
                """,
                (branch_id, menu_id, category, category_order, category_icon, sort_order, name_override, icon, is_active),
            )
        # 안전장치: 메뉴 관리는 늘 켜 둔다
        cur.execute(
            """
            UPDATE ankle_breaker.branch_menus bm SET is_active = true
              FROM ankle_breaker.menus m
             WHERE m.id = bm.menu_id AND bm.branch_id = %s AND m.code = %s AND NOT bm.is_active
            """,
            (branch_id, MENU_ADMIN_CODE),
        )
    return get_branch_menus(branch_id)


def create_menu(branch_id, body):
    """카테고리에 새 메뉴를 추가한다 (메뉴 관리 > 카테고리의 "메뉴 추가").

    메뉴는 학원 공통 마스터(menus)에 만들고 지금 지점의 그 카테고리 맨 끝에 놓는다. 다른 지점에는 기본값
    (default_category 등)으로 들어간다. 아직 화면이 없는 메뉴는 "화면 준비 중"으로 열린다.
    body: {name, path, description, category, category_icon}
    """
    if not isinstance(body, dict):
        _validation({"name": "요청 형식이 올바르지 않습니다."})
    fields = {}
    name = _nfc(body.get("name")) if isinstance(body.get("name"), str) else ""
    if not name:
        fields["name"] = "메뉴명을 입력하세요."
    elif len(name) > 100:
        fields["name"] = "메뉴명은 100자 이하여야 합니다."
    path = body.get("path")
    path = path.strip().rstrip("/") if isinstance(path, str) else ""
    if not path:
        fields["path"] = "서비스 경로를 입력하세요."
    elif len(path) > 255 or not _PATH.match(path):
        fields["path"] = "/로 시작하는 영문 소문자・숫자・하이픈 경로여야 합니다(예: /settings/staff)."
    description = _nfc(body.get("description")) if isinstance(body.get("description"), str) else None
    category = _nfc(body.get("category")) if isinstance(body.get("category"), str) else ""
    if not category:
        fields["category"] = "카테고리를 입력하세요."
    elif len(category) > 50:
        fields["category"] = "카테고리는 50자 이하여야 합니다."
    category_icon = body.get("category_icon")
    if not isinstance(category_icon, str) or not _ICON.match(category_icon.strip() or "-"):
        category_icon = "folder"
    if fields:
        _validation(fields)

    list_branch_menus(branch_id)  # 지점 메뉴 행을 채워 둔다
    with get_db() as cur:
        cur.execute("SELECT 1 FROM ankle_breaker.menus WHERE path = %s", (path,))
        if cur.fetchone():
            _validation({"path": "다른 메뉴와 경로가 같습니다."})
        base = re.sub(r"[^a-z0-9]+", "_", path.strip("/")).strip("_")[:40] or "menu"
        code, n = base, 1
        while True:
            cur.execute("SELECT 1 FROM ankle_breaker.menus WHERE code = %s", (code,))
            if not cur.fetchone():
                break
            n += 1
            code = f"{base}_{n}"
        cur.execute(
            """
            SELECT COALESCE(MAX(category_order), (SELECT COALESCE(MAX(category_order), 0) + 1
                                                    FROM ankle_breaker.branch_menus WHERE branch_id = %(b)s))
                       AS category_order,
                   COALESCE(MAX(sort_order), 0) + 1 AS sort_order
              FROM ankle_breaker.branch_menus WHERE branch_id = %(b)s AND category = %(c)s
            """,
            {"b": branch_id, "c": category},
        )
        pos = cur.fetchone()
        cur.execute(
            """
            SELECT category_icon FROM ankle_breaker.branch_menus
             WHERE branch_id = %s AND category = %s AND category_icon IS NOT NULL LIMIT 1
            """,
            (branch_id, category),
        )
        existing_icon = cur.fetchone()
        if existing_icon:
            category_icon = existing_icon["category_icon"]
        cur.execute(
            """
            INSERT INTO ankle_breaker.menus
                   (code, name, path, icon, description, default_category, default_category_order,
                    default_sort_order, default_category_icon)
            VALUES (%s, %s, %s, 'circle', %s, %s, %s, %s, %s)
            RETURNING id
            """,
            (code, name, path, description or None, category, pos["category_order"], pos["sort_order"], category_icon),
        )
        menu_id = cur.fetchone()["id"]
        cur.execute(
            """
            INSERT INTO ankle_breaker.branch_menus
                   (branch_id, menu_id, category, category_order, category_icon, sort_order)
            VALUES (%s, %s, %s, %s, %s, %s)
            """,
            (branch_id, menu_id, category, pos["category_order"], category_icon, pos["sort_order"]),
        )
    return next(m for m in list_branch_menus(branch_id, active_only=False) if m["id"] == menu_id)


# ── 메뉴 권한 ───────────────────────────────────────────────────────────────

def _branch_staff(branch_id, staff_id=None):
    """지점 소속(staff_branches) 활성 스태프. 원장은 권한 대상이 아니라 뺀다."""
    with get_db() as cur:
        cur.execute(
            f"""
            SELECT s.id, s.name, s.nickname, s.role AS staff_role, sb.role AS branch_role, sb.is_primary
              FROM ankle_breaker.staff_branches sb
              JOIN ankle_breaker.staff s ON s.id = sb.staff_id
             WHERE sb.branch_id = %s AND s.is_active AND s.role NOT IN ('owner', 'developer')
                   {"AND s.id = %s" if staff_id is not None else ""}
             ORDER BY CASE sb.role WHEN 'branch_manager' THEN 1 WHEN 'manager' THEN 2
                                   WHEN 'coach' THEN 3 ELSE 4 END, s.name, s.id
            """,
            (branch_id, staff_id) if staff_id is not None else (branch_id,),
        )
        return cur.fetchall()


def _grantable_menus(branch_id):
    """권한을 줄 수 있는 메뉴: 지점에서 켜진 메뉴 (메뉴 관리 포함 — 주는 규칙은 _apply_rules)."""
    return list_branch_menus(branch_id, active_only=True)


def _admin_menu_id(menus):
    return next((m["id"] for m in menus if m["code"] == MENU_ADMIN_CODE), None)


def _is_owner(actor):
    return actor["role"] in SUPER_ROLES  # 원장・개발자


def _apply_rules(actor, staff, admin_id, current, wanted):
    """한 스태프의 원하는 권한(wanted)에 위임 규칙을 적용한다. 바뀔 결과 집합을 돌려준다.

    - 원장이 아니면 자기 자신의 권한은 바꿀 수 없다.
    - 메뉴 관리 권한은 원장만 주고 뺀다(원장이 아니면 그 칸은 지금 상태 그대로 둔다).
    - 메뉴 관리 권한은 지점 역할이 매니저・지점장인 스태프에게만 줄 수 있다.
    """
    if not _is_owner(actor) and staff["id"] == actor["id"]:
        raise ApiError(403, "FORBIDDEN", "자기 자신의 메뉴 권한은 바꿀 수 없습니다.")
    if admin_id is not None:
        if not _is_owner(actor):
            wanted = (wanted - {admin_id}) | (current & {admin_id})
        elif admin_id in wanted and admin_id not in current and staff["branch_role"] not in MENU_ADMIN_ROLES:
            _validation({"menu_ids": f"{staff['name']}: 메뉴 관리 권한은 매니저・지점장에게만 줄 수 있습니다."})
    return wanted


def get_permission_matrix(branch_id, actor):
    staff = _branch_staff(branch_id)
    menus = _grantable_menus(branch_id)
    menu_ids = {m["id"] for m in menus}
    grants = {s["id"]: [] for s in staff}
    if staff:
        with get_db() as cur:
            cur.execute(
                """
                SELECT staff_id, menu_id FROM ankle_breaker.menu_permissions
                 WHERE branch_id = %s AND staff_id = ANY(%s)
                 ORDER BY menu_id
                """,
                (branch_id, list(grants)),
            )
            for r in cur.fetchall():
                if r["menu_id"] in menu_ids:
                    grants[r["staff_id"]].append(r["menu_id"])
    return {
        "staff": [
            {"id": s["id"], "name": s["name"], "nickname": s["nickname"], "role": s["branch_role"],
             "is_primary": s["is_primary"]}
            for s in staff
        ],
        "menus": [
            {"id": m["id"], "name": m["name"], "path": m["path"], "icon": m["icon"],
             "category": m["category"], "category_order": m["category_order"], "sort_order": m["sort_order"]}
            for m in menus
        ],
        "grants": {str(k): v for k, v in grants.items()},
        # 화면이 고칠 수 없는 칸을 막는 데 쓴다 (규칙은 서버가 다시 확인한다)
        "rules": {
            "admin_menu_id": _admin_menu_id(menus),
            "admin_roles": list(MENU_ADMIN_ROLES),
            "actor_id": actor["id"],
            "actor_is_owner": _is_owner(actor),
        },
    }


def save_staff_permissions(branch_id, staff_id, menu_ids, actor):
    """지점에서 이 스태프의 메뉴 권한을 menu_ids로 바꾼다. 꺼진 메뉴의 기존 권한은 건드리지 않는다."""
    changed_by = actor["id"]
    found = _branch_staff(branch_id, staff_id)
    if not found:
        raise ApiError(404, "NOT_FOUND", "이 지점에 소속된 스태프가 아니거나 권한 설정 대상이 아닙니다.")
    target = found[0]
    if not isinstance(menu_ids, list) or not all(_is_int(i) for i in menu_ids):
        _validation({"menu_ids": "메뉴 id 목록이어야 합니다."})

    menus = _grantable_menus(branch_id)
    grantable = {m["id"] for m in menus}
    wanted = set(menu_ids)
    invalid = wanted - grantable
    if invalid:
        _validation({"menu_ids": "권한을 줄 수 없는 메뉴가 있습니다(꺼진 메뉴)."})

    with get_db() as cur:
        cur.execute(
            "SELECT menu_id FROM ankle_breaker.menu_permissions WHERE branch_id = %s AND staff_id = %s",
            (branch_id, staff_id),
        )
        current = {r["menu_id"] for r in cur.fetchall()} & grantable
        wanted = _apply_rules(actor, target, _admin_menu_id(menus), current, wanted)
        to_grant = sorted(wanted - current)
        to_revoke = sorted(current - wanted)
        if to_revoke:
            cur.execute(
                """
                DELETE FROM ankle_breaker.menu_permissions
                 WHERE branch_id = %s AND staff_id = %s AND menu_id = ANY(%s)
                """,
                (branch_id, staff_id, to_revoke),
            )
        for menu_id in to_grant:
            cur.execute(
                """
                INSERT INTO ankle_breaker.menu_permissions (branch_id, staff_id, menu_id, created_by)
                VALUES (%s, %s, %s, %s) ON CONFLICT DO NOTHING
                """,
                (branch_id, staff_id, menu_id, changed_by),
            )
        logs = [(m, "grant") for m in to_grant] + [(m, "revoke") for m in to_revoke]
        for menu_id, action in logs:
            cur.execute(
                """
                INSERT INTO ankle_breaker.menu_permission_logs (branch_id, staff_id, menu_id, action, changed_by)
                VALUES (%s, %s, %s, %s, %s)
                """,
                (branch_id, staff_id, menu_id, action, changed_by),
            )
    return {
        "staff_id": staff_id,
        "menu_ids": sorted(wanted),
        "granted": to_grant,
        "revoked": to_revoke,
    }


def get_menu_staff(branch_id, menu_id, actor):
    """메뉴 하나에 대해 이 지점 스태프의 권한 (메뉴 구성 화면의 메뉴별 권한 입력)."""
    menus = _grantable_menus(branch_id)
    if menu_id not in {m["id"] for m in menus}:
        raise ApiError(404, "NOT_FOUND", "권한을 줄 수 있는 메뉴가 아닙니다(꺼진 메뉴).")
    is_admin_menu = menu_id == _admin_menu_id(menus)
    if is_admin_menu and not _is_owner(actor):
        raise ApiError(403, "FORBIDDEN", "메뉴 관리 권한은 원장만 줄 수 있습니다.")
    staff = _branch_staff(branch_id)
    with get_db() as cur:
        cur.execute(
            "SELECT staff_id FROM ankle_breaker.menu_permissions WHERE branch_id = %s AND menu_id = %s",
            (branch_id, menu_id),
        )
        granted = {r["staff_id"] for r in cur.fetchall()}
    rows = []
    for st in staff:
        locked = None
        if not _is_owner(actor) and st["id"] == actor["id"]:
            locked = "자기 자신의 권한은 바꿀 수 없습니다."
        elif is_admin_menu and st["branch_role"] not in MENU_ADMIN_ROLES and st["id"] not in granted:
            locked = "매니저・지점장에게만 줄 수 있습니다."
        rows.append({**st, "locked": locked})
    return {"staff": rows, "staff_ids": sorted(st["id"] for st in staff if st["id"] in granted)}


def save_menu_staff(branch_id, menu_id, staff_ids, actor):
    """메뉴 하나의 권한을 가진 스태프를 staff_ids로 바꾼다. 스태프별 저장과 같은 규칙・이력."""
    changed_by = actor["id"]
    menus = _grantable_menus(branch_id)
    if menu_id not in {m["id"] for m in menus}:
        raise ApiError(404, "NOT_FOUND", "권한을 줄 수 있는 메뉴가 아닙니다(꺼진 메뉴).")
    admin_id = _admin_menu_id(menus)
    if menu_id == admin_id and not _is_owner(actor):
        raise ApiError(403, "FORBIDDEN", "메뉴 관리 권한은 원장만 줄 수 있습니다.")
    if not isinstance(staff_ids, list) or not all(_is_int(i) for i in staff_ids):
        _validation({"staff_ids": "스태프 id 목록이어야 합니다."})
    members = {st["id"]: st for st in _branch_staff(branch_id)}
    wanted = set(staff_ids)
    if wanted - set(members):
        _validation({"staff_ids": "이 지점에 소속된 스태프만 고를 수 있습니다(원장 제외)."})
    with get_db() as cur:
        cur.execute(
            "SELECT staff_id FROM ankle_breaker.menu_permissions WHERE branch_id = %s AND menu_id = %s",
            (branch_id, menu_id),
        )
        current = {r["staff_id"] for r in cur.fetchall()} & set(members)
        # 원장이 아니면 자기 자신의 칸은 지금 상태 그대로
        if not _is_owner(actor) and actor["id"] in members:
            wanted = (wanted - {actor["id"]}) | (current & {actor["id"]})
        if menu_id == admin_id:
            bad = [members[i]["name"] for i in wanted - current if members[i]["branch_role"] not in MENU_ADMIN_ROLES]
            if bad:
                _validation({"staff_ids": f"메뉴 관리 권한은 매니저・지점장에게만 줄 수 있습니다: {', '.join(bad)}"})
        to_grant = sorted(wanted - current)
        to_revoke = sorted(current - wanted)
        if to_revoke:
            cur.execute(
                "DELETE FROM ankle_breaker.menu_permissions WHERE branch_id = %s AND menu_id = %s AND staff_id = ANY(%s)",
                (branch_id, menu_id, to_revoke),
            )
        for staff_id in to_grant:
            cur.execute(
                """
                INSERT INTO ankle_breaker.menu_permissions (branch_id, staff_id, menu_id, created_by)
                VALUES (%s, %s, %s, %s) ON CONFLICT DO NOTHING
                """,
                (branch_id, staff_id, menu_id, changed_by),
            )
        for staff_id, action in [(x, "grant") for x in to_grant] + [(x, "revoke") for x in to_revoke]:
            cur.execute(
                """
                INSERT INTO ankle_breaker.menu_permission_logs (branch_id, staff_id, menu_id, action, changed_by)
                VALUES (%s, %s, %s, %s, %s)
                """,
                (branch_id, staff_id, menu_id, action, changed_by),
            )
    return {"menu_id": menu_id, "staff_ids": sorted(wanted), "granted": to_grant, "revoked": to_revoke}
