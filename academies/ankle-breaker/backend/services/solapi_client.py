"""솔라피(Solapi) REST 클라이언트 (27_MESSAGE_TEMPLATES.md, admin ADMIN.md §8.8).

- 자격증명(API 키・시크릿, 발신 프로필 ID, 문자 발신번호)은 admin의 GET /api/service/credentials로 받아 메모리에만 둔다.
  10분마다, 또는 솔라피가 인증 오류를 돌려주면 다시 받는다. 값은 로그・응답에 남기지 않는다.
- 인증: HMAC-SHA256 (ApiKey, Date, salt, signature=HMAC(secret, Date+salt)).
"""
import hashlib
import hmac
import logging
import threading
import time
import uuid
from datetime import datetime, timezone

import requests

from handler.response_handler import ApiError
from services import admin_api

logger = logging.getLogger(__name__)

BASE_URL = "https://api.solapi.com"
CRED_TTL = 600
TIMEOUT = 10

_lock = threading.Lock()
_cache = {"data": None, "at": 0.0}


def credentials(force=False):
    with _lock:
        if not force and _cache["data"] and time.time() - _cache["at"] < CRED_TTL:
            return _cache["data"]
    data = admin_api.get_credentials() or {}
    creds = {
        "api_key": (data.get("solapi") or {}).get("api_key"),
        "api_secret": (data.get("solapi") or {}).get("api_secret"),
        "pf_id": data.get("kakao_channel_profile_id"),
        "sender": (data.get("sms_sender_number") or "").replace("-", "") or None,
    }
    with _lock:
        _cache.update(data=creds, at=time.time())
    return creds


def status():
    """화면용 설정 상태(값은 보여주지 않음)"""
    try:
        c = credentials()
    except ApiError as e:
        return {"connected": False, "error": e.message}
    return {
        "connected": True,
        "api_key": bool(c["api_key"] and c["api_secret"]),
        "pf_id": bool(c["pf_id"]),
        "sender": bool(c["sender"]),
    }


def require(*keys):
    c = credentials()
    names = {"api_key": "솔라피 API 키・시크릿", "pf_id": "카카오 발신 프로필 ID", "sender": "문자 발신번호"}
    missing = [names[k] for k in keys if not (c[k] and (k != "api_key" or c["api_secret"]))]
    if missing:
        raise ApiError(503, "MESSAGE_NOT_CONFIGURED",
                       f"학원 관리 시스템(admin)의 학원 정보에 다음을 등록하세요: {', '.join(missing)}")
    return c


def _auth(c):
    date = datetime.now(timezone.utc).isoformat()
    salt = uuid.uuid4().hex
    sig = hmac.new(c["api_secret"].encode(), (date + salt).encode(), hashlib.sha256).hexdigest()
    return f"HMAC-SHA256 ApiKey={c['api_key']}, Date={date}, salt={salt}, signature={sig}"


class SolapiError(Exception):
    def __init__(self, code, message, status=None):
        super().__init__(message)
        self.code = code
        self.message = message
        self.status = status


def call(method, path, payload=None, params=None, _retry=True):
    c = require("api_key")
    try:
        res = requests.request(
            method, BASE_URL + path, json=payload, params=params, timeout=TIMEOUT,
            headers={"Authorization": _auth(c), "Content-Type": "application/json"},
        )
    except requests.RequestException as e:
        logger.error("solapi %s %s failed: %s", method, path, e.__class__.__name__)
        raise SolapiError("NETWORK", "솔라피에 연결하지 못했습니다.") from e
    try:
        body = res.json()
    except ValueError:
        body = {}
    if res.ok:
        return body
    code = body.get("errorCode") or str(res.status_code)
    msg = body.get("errorMessage") or "솔라피 요청이 실패했습니다."
    if res.status_code in (401, 403) and _retry:
        credentials(force=True)  # admin에서 키를 바꿨을 수 있다
        return call(method, path, payload, params, _retry=False)
    logger.warning("solapi %s %s -> %s %s", method, path, res.status_code, code)
    raise SolapiError(code, msg, res.status_code)


def send_many(messages):
    return call("POST", "/messages/v4/send-many/detail", {"messages": messages})


def group_messages(group_id):
    return call("GET", f"/messages/v4/groups/{group_id}/messages", params={"limit": 500})


def kakao_templates():
    """알림톡 템플릿 목록(솔라피 카카오 템플릿 조회 API). 페이지를 끝까지 넘긴다."""
    out, start_key = [], None
    for _ in range(20):
        params = {"limit": 100}
        if start_key:
            params["startKey"] = start_key
        body = call("GET", "/kakao/v2/templates", params=params)
        items = body.get("templateList") or body.get("templates") or []
        out.extend(items)
        start_key = body.get("nextKey")
        if not start_key or not items:
            break
    return out


def balance():
    return call("GET", "/cash/v1/balance")
