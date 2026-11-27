import logging

from flask import Blueprint, g
from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError

from app.api.settings import load_settings, maintenance_active
from app.errors import error_response
from app.extensions import db
from app.services.api_keys import require_api_key
from app.services.crypto import decrypt
from app.utils.responses import ok

bp = Blueprint("service", __name__, url_prefix="/api")
log = logging.getLogger(__name__)


@bp.get("/service/status")
@require_api_key(allow_inactive=True)
def service_status():
    _, values = load_settings()
    maintenance = {**values["maintenance"], "active": maintenance_active(values["maintenance"])}
    return ok({"academy": {"slug": g.academy.slug, "status": g.academy.status}, "maintenance": maintenance})


@bp.get("/service/credentials")
@require_api_key()
def service_credentials():
    """학원 서비스 백엔드가 메시지 발송에 쓸 솔라피 자격증명을 받아 간다 (ADMIN.md §8.8).

    평문을 돌려주는 유일한 API다. 응답은 캐시하지 않게 하고, 값은 어디에도 로그로 남기지 않는다.
    """
    a = g.academy
    resp, status = ok(
        {
            "solapi": {"api_key": decrypt(a.solapi_api_key_enc), "api_secret": decrypt(a.solapi_api_secret_enc)},
            "kakao_channel_profile_id": a.kakao_channel_profile_id,
            "sms_sender_number": a.sms_sender_number,
        }
    )
    resp.headers["Cache-Control"] = "no-store"
    return resp, status


@bp.get("/health")
def health():
    try:
        db.session.execute(text("SELECT 1"))
    except SQLAlchemyError:
        log.exception("Health check: database unavailable")
        db.session.rollback()
        return error_response(503, "SERVICE_UNAVAILABLE", "데이터베이스에 연결할 수 없습니다.")
    return ok({"status": "ok", "db": "ok"})
