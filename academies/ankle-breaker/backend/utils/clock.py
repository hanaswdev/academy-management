"""한국 시간 기준 오늘・지금. 서버 시계와 DB 세션은 UTC라서 date.today()・CURRENT_DATE는 오전 9시 전까지 하루 늦다."""
from datetime import datetime, timedelta, timezone

KST = timezone(timedelta(hours=9))


def now():
    return datetime.now(KST)


def today():
    return now().date()
