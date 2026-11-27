import logging

from flask import current_app

from handler.db_handler import get_db
from handler.response_handler import ApiError

logger = logging.getLogger(__name__)


def get_academy():
    """admin.academies에서 ACADEMY_SLUG에 해당하는 학원을 조회한다."""
    slug = current_app.config["ACADEMY_SLUG"]
    with get_db() as cur:
        cur.execute(
            "SELECT id, slug, name, status, emblem_path FROM admin.academies WHERE slug = %s",
            (slug,),
        )
        academy = cur.fetchone()
    if not academy:
        logger.error("Academy not registered in admin.academies: %s", slug)
        raise ApiError(500, "INTERNAL_ERROR", "학원 정보를 찾을 수 없습니다.")
    return academy


def get_active_academy():
    academy = get_academy()
    if academy["status"] != "active":
        raise ApiError(403, "ACADEMY_INACTIVE", "비활성화된 학원입니다.")
    return academy


def serialize_academy(academy):
    return {
        "id": academy["id"],
        "slug": academy["slug"],
        "name": academy["name"],
        "emblem_path": academy["emblem_path"],
    }
