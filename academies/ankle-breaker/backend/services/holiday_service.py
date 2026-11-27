"""공휴일 (29_SCHEDULE.md, 17_CLASS_SCHEDULE.md, STYLE 9.2).

- 서비스 키(HOLIDAY_API_KEY)가 있으면 한국천문연구원 특일 정보 getRestDeInfo로 해마다 불러 하루 동안 캐시한다(holiday_cache).
  정부가 새로 정한 임시공휴일도 여기서 들어온다.
- 키가 없거나 API가 실패하면 지난 캐시를, 캐시도 없으면 holidays 라이브러리로 계산한다(설날・추석・대체공휴일 포함).
- 응답 모양은 디자인 시스템 useHolidays와 같다: {year, source, holidays: [{date, name}]}.
"""
import json
import logging
from datetime import date, datetime, timedelta, timezone

import holidays as holidays_lib
import requests
from flask import current_app

from handler.db_handler import get_db
from handler.response_handler import ApiError

logger = logging.getLogger(__name__)

API_URL = "https://apis.data.go.kr/B090041/openapi/service/SpcdeInfoService/getRestDeInfo"
CACHE_TTL = timedelta(days=1)
_LIB_NAMES = {"신정연휴": "신정"}


def _fetch_api(year, key):
    res = requests.get(
        API_URL,
        params={"serviceKey": key, "solYear": year, "numOfRows": 100, "_type": "json"},
        timeout=5,
    )
    res.raise_for_status()
    body = res.json()["response"]
    header = body.get("header", {})
    if header.get("resultCode") not in ("00", "0000"):
        raise RuntimeError(f"특일 정보 오류 {header.get('resultCode')}: {header.get('resultMsg')}")
    items = (body.get("body") or {}).get("items") or {}
    rows = items.get("item", []) if isinstance(items, dict) else []
    if isinstance(rows, dict):
        rows = [rows]
    out = []
    for r in rows:
        if r.get("isHoliday") != "Y":
            continue
        d = str(r["locdate"])
        out.append({"date": f"{d[:4]}-{d[4:6]}-{d[6:8]}", "name": r.get("dateName", "").strip()})
    return sorted(out, key=lambda h: h["date"])


def _from_library(year):
    kr = holidays_lib.country_holidays("KR", years=year, language="ko")
    out = []
    for d, names in sorted(kr.items()):
        for name in names.split("; "):
            out.append({"date": d.isoformat(), "name": _LIB_NAMES.get(name, name)})
    return out


def _read_cache(year):
    with get_db() as cur:
        cur.execute("SELECT source, holidays, fetched_at FROM ankle_breaker.holiday_cache WHERE year = %s", (year,))
        return cur.fetchone()


def _write_cache(year, source, items):
    with get_db() as cur:
        cur.execute(
            """INSERT INTO ankle_breaker.holiday_cache (year, source, holidays, fetched_at)
               VALUES (%s, %s, %s, now())
               ON CONFLICT (year) DO UPDATE SET source = EXCLUDED.source, holidays = EXCLUDED.holidays, fetched_at = now()""",
            (year, source, json.dumps(items, ensure_ascii=False)),
        )


def get_year(year):
    if not isinstance(year, int) or not 1950 <= year <= 2100:
        raise ApiError(400, "VALIDATION_ERROR", "연도를 확인하세요.")
    cached = _read_cache(year)
    if cached and datetime.now(timezone.utc) - cached["fetched_at"] < CACHE_TTL:
        return {"year": year, "source": cached["source"], "holidays": cached["holidays"]}

    key = current_app.config.get("HOLIDAY_API_KEY")
    if key:
        try:
            items = _fetch_api(year, key)
            _write_cache(year, "api", items)
            return {"year": year, "source": "api", "holidays": items}
        except Exception as exc:  # noqa: BLE001 — 실패해도 화면은 라이브러리 값으로 보여준다
            logger.warning("공휴일 API 실패 (%s): %s", year, exc)
    if cached:
        return {"year": year, "source": cached["source"], "holidays": cached["holidays"]}
    return {"year": year, "source": "library", "holidays": _from_library(year)}


def between(start, end):
    """start~end(포함) 사이 공휴일 {날짜 문자열: [이름]}"""
    out = {}
    for y in range(start.year, end.year + 1):
        for h in get_year(y)["holidays"]:
            if start.isoformat() <= h["date"] <= end.isoformat():
                out.setdefault(h["date"], []).append(h["name"])
    return out


def is_holiday(day: date):
    return day.isoformat() in between(day, day)
