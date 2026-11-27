import ipaddress
import re
from datetime import date, datetime, time, timedelta, timezone
from zoneinfo import ZoneInfo

from flask import request

from app.errors import ValidationError

KST = ZoneInfo("Asia/Seoul")


def utcnow():
    return datetime.now(timezone.utc)

EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
URL_RE = re.compile(r"^https?://[^\s/$.?#].[^\s]*$", re.I)
PHONE_RE = re.compile(r"^[0-9+\-() ]{7,20}$")
SLUG_RE = re.compile(r"^[a-z][a-z-]{0,61}[a-z]$")
RESERVED_SLUGS = {"admin", "public", "api", "app", "www", "mail", "static", "assets", "uploads"}
STATUSES = ("active", "inactive")


def json_body(allow_list=False):
    data = request.get_json(silent=True)
    if data is None:
        data = {}
    if isinstance(data, list) and allow_list:
        return data
    if not isinstance(data, dict):
        raise ValidationError({"_": "JSON 객체가 필요합니다."})
    return data


class Fields:
    """Collects cleaned values and per-field errors, then raises once."""

    def __init__(self, data, partial=False):
        self.data = data
        self.partial = partial
        self.errors = {}
        self.out = {}

    def _get(self, name, required):
        if name not in self.data:
            if required and not self.partial:
                self.errors[name] = "필수 항목입니다."
            return None, False
        return self.data[name], True

    def str(self, name, required=False, max_len=255, pattern=None, message=None, transform=None):
        value, present = self._get(name, required)
        if not present:
            return
        if value is None:
            value = ""
        if not isinstance(value, str):
            self.errors[name] = "문자열이어야 합니다."
            return
        value = value.strip()
        if transform:
            value = transform(value)
        if not value:
            if required:
                self.errors[name] = "필수 항목입니다."
                return
            self.out[name] = None
            return
        if len(value) > max_len:
            self.errors[name] = f"{max_len}자 이하로 입력하세요."
            return
        if pattern and not pattern.match(value):
            self.errors[name] = message or "형식이 올바르지 않습니다."
            return
        self.out[name] = value

    def choice(self, name, choices, required=False):
        value, present = self._get(name, required)
        if not present:
            return
        if value not in choices:
            self.errors[name] = f"{', '.join(choices)} 중 하나여야 합니다."
            return
        self.out[name] = value

    def check(self):
        if self.errors:
            raise ValidationError(self.errors)
        return self.out


def normalize_business_no(value):
    return re.sub(r"[^0-9]", "", value or "")


def valid_business_no(digits):
    if not re.fullmatch(r"\d{10}", digits):
        return False
    d = [int(c) for c in digits]
    weights = [1, 3, 7, 1, 3, 7, 1, 3, 5]
    total = sum(a * b for a, b in zip(d, weights)) + (d[8] * 5) // 10
    return (10 - total % 10) % 10 == d[9]


PASSWORD_RULE = "8자 이상, 영문·숫자·특수문자를 각각 1자 이상 포함해야 합니다."


def valid_password(pw):
    return (
        isinstance(pw, str)
        and len(pw) >= 8
        and re.search(r"[A-Za-z]", pw)
        and re.search(r"\d", pw)
        and re.search(r"[^A-Za-z0-9]", pw)
    )


def parse_datetime(value):
    """ISO 8601 with offset → aware datetime. Returns None if invalid/naive."""
    if not isinstance(value, str):
        return None
    try:
        dt = datetime.fromisoformat(value.replace("Z", "+00:00"))
    except ValueError:
        return None
    return dt if dt.tzinfo else None


def parse_ip(value):
    try:
        return str(ipaddress.ip_address(value))
    except (ValueError, TypeError):
        return None


def parse_range(max_days=366, default_days=7):
    """`from`/`to` query params: YYYY-MM-DD (KST, inclusive) or ISO datetime."""
    errors = {}

    def one(name, end):
        raw = request.args.get(name)
        if not raw:
            return None
        try:
            if len(raw) == 10:
                d = date.fromisoformat(raw)
                if end:
                    return datetime.combine(d + timedelta(days=1), time.min, KST)
                return datetime.combine(d, time.min, KST)
        except ValueError:
            errors[name] = "날짜 형식이 올바르지 않습니다."
            return None
        dt = parse_datetime(raw)
        if dt is None:
            errors[name] = "날짜 형식이 올바르지 않습니다."
        return dt

    start, end = one("from", False), one("to", True)
    if errors:
        raise ValidationError(errors)
    now = datetime.now(KST)
    if end is None:
        end = datetime.combine(now.date() + timedelta(days=1), time.min, KST)
    if start is None:
        start = end - timedelta(days=default_days)
    if start >= end:
        raise ValidationError({"from": "시작일이 종료일보다 늦습니다."})
    if end - start > timedelta(days=max_days):
        raise ValidationError({"from": "조회 기간은 최대 1년입니다."})
    return start, end


def int_arg(name):
    raw = request.args.get(name)
    if raw in (None, ""):
        return None
    try:
        return int(raw)
    except ValueError:
        raise ValidationError({name: "숫자여야 합니다."})
