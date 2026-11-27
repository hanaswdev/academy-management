import logging

from flask import jsonify
from werkzeug.exceptions import HTTPException

logger = logging.getLogger(__name__)

_HTTP_ERRORS = {
    400: ("VALIDATION_ERROR", "잘못된 요청입니다."),
    401: ("UNAUTHORIZED", "로그인이 필요합니다."),
    403: ("FORBIDDEN", "권한이 없습니다."),
    404: ("NOT_FOUND", "대상을 찾을 수 없습니다."),
    405: ("METHOD_NOT_ALLOWED", "허용되지 않은 요청 방식입니다."),
    409: ("CONFLICT", "이미 존재하는 데이터입니다."),
    413: ("FILE_TOO_LARGE", "업로드 파일 크기가 너무 큽니다."),
}


class ApiError(Exception):
    def __init__(self, status, code, message, fields=None):
        super().__init__(message)
        self.status = status
        self.code = code
        self.message = message
        self.fields = fields


def success(data=None, status=200, meta=None):
    body = {"data": data}
    if meta is not None:
        body["meta"] = meta
    return jsonify(body), status


def created(data=None):
    return success(data, 201)


def error(status, code, message, fields=None):
    body = {"code": code, "message": message}
    if fields:
        body["fields"] = fields
    return jsonify({"error": body}), status


def iso(dt):
    return dt.isoformat() if dt else None


def register_error_handlers(app):
    @app.errorhandler(ApiError)
    def _api_error(e):
        return error(e.status, e.code, e.message, e.fields)

    @app.errorhandler(HTTPException)
    def _http_error(e):
        code, message = _HTTP_ERRORS.get(e.code, ("ERROR", e.description or e.name))
        return error(e.code, code, message)

    @app.errorhandler(Exception)
    def _unhandled(e):
        logger.exception("Unhandled error")
        return error(500, "INTERNAL_ERROR", "서버 오류가 발생했습니다.")
