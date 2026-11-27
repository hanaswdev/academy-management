import logging

import psycopg2
from flask import Blueprint

from handler.db_handler import get_db
from handler.response_handler import error, success

logger = logging.getLogger(__name__)
bp = Blueprint("health", __name__, url_prefix="/api")


@bp.get("/health")
def health():
    try:
        with get_db() as cur:
            cur.execute("SELECT to_regclass('ankle_breaker.schema_migrations') IS NOT NULL AS migrated")
            migrated = cur.fetchone()["migrated"]
    except psycopg2.Error:
        logger.exception("Health check failed")
        return error(503, "SERVICE_UNAVAILABLE", "데이터베이스에 연결할 수 없습니다.")
    return success({"status": "ok", "db": "ok", "migrated": migrated})
