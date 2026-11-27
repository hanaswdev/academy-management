"""입력 검증: 필드 오류를 모아 한 번에 400(VALIDATION_ERROR, fields)으로 돌려준다."""
import re
from datetime import date

from handler.response_handler import ApiError

_PHONE = re.compile(r"^[0-9-]{2,20}$")


class Form:
    """필드 오류를 모아 한 번에 400으로 돌려준다."""

    def __init__(self, data):
        self.data = data if isinstance(data, dict) else {}
        self.errors = {}

    def text(self, key, label, max_len, required=False):
        v = self.data.get(key)
        v = v.strip() if isinstance(v, str) else ("" if v is None else str(v).strip())
        if not v:
            if required:
                self.errors[key] = f"{label}을(를) 입력하세요."
            return None
        if len(v) > max_len:
            self.errors[key] = f"{max_len}자 이내로 입력하세요."
        return v

    def integer(self, key, label, lo=None, hi=None, required=False):
        v = self.data.get(key)
        if v in (None, ""):
            if required:
                self.errors[key] = f"{label}을(를) 입력하세요."
            return None
        try:
            n = int(str(v).replace(",", ""))
        except ValueError:
            self.errors[key] = "숫자로 입력하세요."
            return None
        if (lo is not None and n < lo) or (hi is not None and n > hi):
            self.errors[key] = f"{lo if lo is not None else ''}~{hi if hi is not None else ''} 사이로 입력하세요."
        return n

    def day(self, key, label, required=False):
        v = self.data.get(key)
        if v in (None, ""):
            if required:
                self.errors[key] = f"{label}을(를) 선택하세요."
            return None
        try:
            return date.fromisoformat(str(v)[:10])
        except ValueError:
            self.errors[key] = "날짜가 올바르지 않습니다."
            return None

    def choice(self, key, label, options, default=None):
        v = self.data.get(key, default)
        if v not in options:
            self.errors[key] = f"{label}을(를) 선택하세요."
        return v

    def phone(self, key):
        v = self.text(key, "연락처", 20)
        if v and not _PHONE.match(v):
            self.errors[key] = "숫자와 하이픈(-)만 입력하세요."
        return v

    def flag(self, key, default):
        v = self.data.get(key, default)
        return bool(v)

    def check(self):
        if self.errors:
            raise ApiError(400, "VALIDATION_ERROR", "입력값을 확인하세요.", self.errors)


    def decimal(self, key, label, lo=None, hi=None, required=False):
        v = self.data.get(key)
        if v in (None, ""):
            if required:
                self.errors[key] = f"{label}을(를) 입력하세요."
            return None
        try:
            n = round(float(str(v).replace(",", "")), 3)
        except ValueError:
            self.errors[key] = "숫자로 입력하세요."
            return None
        if (lo is not None and n < lo) or (hi is not None and n > hi):
            self.errors[key] = f"{lo if lo is not None else ''}~{hi if hi is not None else ''} 사이로 입력하세요."
        return n

    def ref(self, key, label, required=False):
        """다른 행 id (정수)"""
        v = self.data.get(key)
        if v in (None, ""):
            if required:
                self.errors[key] = f"{label}을(를) 선택하세요."
            return None
        if not isinstance(v, int) or isinstance(v, bool):
            try:
                v = int(v)
            except (TypeError, ValueError):
                self.errors[key] = f"{label}을(를) 다시 선택하세요."
                return None
        return v
