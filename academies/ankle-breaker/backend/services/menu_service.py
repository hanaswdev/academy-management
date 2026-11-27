"""메뉴 구성과 메뉴 권한의 공통 부분 (02_MENUS.md). 메뉴 관리 화면의 API는 menu_admin_service.py."""
from config import SUPER_ROLES
from handler.db_handler import get_db


def ensure_branch_menus(branch_id):
    """지점에 아직 배치하지 않은 메뉴(새 지점, 새로 추가된 페이지)를 menus의 기본값으로 채운다."""
    with get_db() as cur:
        cur.execute(
            """
            INSERT INTO ankle_breaker.branch_menus
                   (branch_id, menu_id, category, category_order, sort_order, category_icon)
            SELECT %s, m.id, m.default_category, m.default_category_order, m.default_sort_order,
                   m.default_category_icon
              FROM ankle_breaker.menus m
            ON CONFLICT (branch_id, menu_id) DO NOTHING
            """,
            (branch_id,),
        )


def list_branch_menus(branch_id, active_only=True):
    """지점의 메뉴 배치. 카테고리 순서 → 메뉴 순서."""
    ensure_branch_menus(branch_id)
    with get_db() as cur:
        cur.execute(
            f"""
            SELECT m.id, m.code, m.path, m.spec_file, m.description,
                   COALESCE(bm.name_override, m.name) AS name, m.name AS default_name, bm.name_override,
                   COALESCE(bm.icon, m.icon) AS icon, m.icon AS default_icon,
                   bm.category, bm.category_order, bm.sort_order, bm.is_active,
                   COALESCE(bm.category_icon, m.default_category_icon) AS category_icon
              FROM ankle_breaker.branch_menus bm
              JOIN ankle_breaker.menus m ON m.id = bm.menu_id
             WHERE bm.branch_id = %s {"AND bm.is_active" if active_only else ""}
             ORDER BY bm.category_order, bm.sort_order, m.id
            """,
            (branch_id,),
        )
        return cur.fetchall()


def is_owner(staff):
    return staff["role"] in SUPER_ROLES  # 원장・개발자는 전 메뉴


def permitted_menu_ids(staff_id, branch_id):
    with get_db() as cur:
        cur.execute(
            "SELECT menu_id FROM ankle_breaker.menu_permissions WHERE staff_id = %s AND branch_id = %s",
            (staff_id, branch_id),
        )
        return {r["menu_id"] for r in cur.fetchall()}


def my_menus(staff, branch_id):
    """현재 지점에서 이 사용자가 볼 수 있는 활성 메뉴 (사이드바용). 원장은 전부."""
    if branch_id is None:
        return []
    menus = list_branch_menus(branch_id)
    if is_owner(staff):
        return menus
    allowed = permitted_menu_ids(staff["id"], branch_id)
    return [m for m in menus if m["id"] in allowed]


def can_access(staff, branch_id, code):
    """메뉴 code로 확인한다(경로는 메뉴 관리에서 바뀔 수 있다)."""
    if is_owner(staff):
        return True
    if branch_id is None:
        return False
    with get_db() as cur:
        cur.execute(
            """
            SELECT 1
              FROM ankle_breaker.menus m
              JOIN ankle_breaker.branch_menus bm ON bm.menu_id = m.id AND bm.branch_id = %(branch)s AND bm.is_active
              JOIN ankle_breaker.menu_permissions p
                   ON p.menu_id = m.id AND p.branch_id = %(branch)s AND p.staff_id = %(staff)s
             WHERE m.code = %(code)s
            """,
            {"branch": branch_id, "staff": staff["id"], "code": code},
        )
        return cur.fetchone() is not None
