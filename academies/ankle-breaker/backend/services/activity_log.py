"""admin 접속 로그 연동 (admin/docs/ADMIN.md §6).

로그인·로그아웃은 접속 로그(POST /api/logs/access), 화면 이동은 메뉴 접속 로그(POST /api/logs/menu)로 보낸다.
- 사용자 ID는 직원 로그인 이메일이다 (admin 로그 화면에서 누구인지 바로 알아보도록).
- 보내기는 워커마다 스레드 하나가 뒤에서 맡는다. admin이 느리거나 꺼져 있어도 로그인과 화면은 기다리지 않고,
  실패하면 경고 로그만 남긴다. API Key는 로그에 남기지 않는다.
"""
import logging
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone

import requests
from flask import current_app, request

logger = logging.getLogger(__name__)
_pool = ThreadPoolExecutor(max_workers=1, thread_name_prefix="activity-log")
SEND_TIMEOUT = 5
MAX_DURATION = 24 * 3600


def _now():
    return datetime.now(timezone.utc)


def _post(url, headers, path, item):
    try:
        res = requests.post(url + path, json=item, headers=headers, timeout=SEND_TIMEOUT)
        if not res.ok:
            logger.warning("activity log %s -> %s", path, res.status_code)
    except requests.RequestException as e:
        logger.warning("activity log %s failed: %s", path, e.__class__.__name__)


def _submit(path, item):
    cfg = current_app.config
    if not cfg.get("ADMIN_API_KEY") or cfg.get("TESTING"):
        return
    headers = {"X-Academy-Slug": cfg["ACADEMY_SLUG"], "X-Api-Key": cfg["ADMIN_API_KEY"]}
    _pool.submit(_post, cfg["ADMIN_API_URL"], headers, path, item)


def access(event_type, staff):
    """event_type: login | logout"""
    _submit("/api/logs/access", {
        "user_id": staff["email"],
        "event_type": event_type,
        "occurred_at": _now().isoformat(),
        "ip": request.remote_addr,
        "user_agent": (request.headers.get("User-Agent") or "")[:512] or None,
    })


def menu(staff, menu_path, duration_sec):
    """화면에 머문 뒤 떠날 때 부른다. 들어간 시각은 지금에서 머문 시간을 빼서 정한다."""
    _submit("/api/logs/menu", {
        "user_id": staff["email"],
        "menu_path": menu_path,
        "accessed_at": (_now() - timedelta(seconds=duration_sec or 0)).isoformat(),
        "duration_sec": duration_sec,
    })


def clean_menu(body):
    """화면이 보낸 {menu_path, duration_sec}를 검사한다. 틀리면 None."""
    path = body.get("menu_path")
    if not isinstance(path, str) or not path.startswith("/") or len(path) > 255:
        return None
    duration = body.get("duration_sec")
    if duration is not None:
        if isinstance(duration, bool) or not isinstance(duration, (int, float)) or duration < 0:
            return None
        duration = min(int(duration), MAX_DURATION)
    return path, duration
