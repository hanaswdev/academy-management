"""admin(academy-management) 서비스 API 클라이언트 (admin/docs/ADMIN.md §8.7).

헤더 X-Academy-Slug + X-Api-Key로 인증한다. API Key는 .env(ADMIN_API_KEY)에만 두고 응답·로그에 남기지 않는다.
admin이 돌려준 검증 오류(400 fields, 409)는 그대로 화면에 전달하고, 연결 실패·5xx는 502로 바꾼다.
"""
import logging

import requests
from flask import current_app

from handler.response_handler import ApiError

logger = logging.getLogger(__name__)


def _call(method, path, payload=None):
    cfg = current_app.config
    if not cfg["ADMIN_API_KEY"]:
        raise ApiError(503, "ADMIN_API_NOT_CONFIGURED", "학원 관리 시스템 연동 키(ADMIN_API_KEY)가 설정되지 않았습니다.")
    try:
        res = requests.request(
            method,
            cfg["ADMIN_API_URL"] + path,
            json=payload,
            headers={"X-Academy-Slug": cfg["ACADEMY_SLUG"], "X-Api-Key": cfg["ADMIN_API_KEY"]},
            timeout=cfg["ADMIN_API_TIMEOUT"],
        )
    except requests.RequestException as e:
        logger.error("admin API %s %s failed: %s", method, path, e.__class__.__name__)
        raise ApiError(502, "ADMIN_API_ERROR", "학원 관리 시스템에 연결하지 못했습니다. 잠시 후 다시 시도하세요.")

    body = res.json() if res.headers.get("Content-Type", "").startswith("application/json") else {}
    if res.ok:
        return body.get("data")
    err = body.get("error") or {}
    if res.status_code in (400, 404, 409):
        raise ApiError(res.status_code, err.get("code", "ERROR"), err.get("message", "요청을 처리하지 못했습니다."), err.get("fields"))
    logger.error("admin API %s %s -> %s %s", method, path, res.status_code, err.get("code"))
    if res.status_code == 401:
        raise ApiError(502, "ADMIN_API_ERROR", "학원 관리 시스템 연동 키가 올바르지 않습니다.")
    raise ApiError(502, "ADMIN_API_ERROR", "학원 관리 시스템에서 요청을 처리하지 못했습니다.")


def create_branch(payload):
    return _call("POST", "/api/service/branches", payload)


def update_branch(branch_id, payload):
    return _call("PUT", f"/api/service/branches/{branch_id}", payload)


def set_branch_status(branch_id, status):
    return _call("PATCH", f"/api/service/branches/{branch_id}/status", {"status": status})


def get_credentials():
    """메시지 발송 자격증명 (ADMIN.md §8.8). 값은 로그로 남기지 않는다."""
    return _call("GET", "/api/service/credentials")
