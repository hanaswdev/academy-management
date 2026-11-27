import logging

from flask import jsonify
from werkzeug.exceptions import HTTPException

log = logging.getLogger(__name__)

HTTP_CODES = {
    400: "VALIDATION_ERROR",
    401: "UNAUTHORIZED",
    403: "FORBIDDEN",
    404: "NOT_FOUND",
    405: "METHOD_NOT_ALLOWED",
    409: "CONFLICT",
    413: "FILE_TOO_LARGE",
}

HTTP_MESSAGES = {
    400: "잘못된 요청입니다.",
    401: "인증이 필요합니다.",
    403: "권한이 없습니다.",
    404: "대상을 찾을 수 없습니다.",
    405: "허용되지 않은 메서드입니다.",
    409: "이미 존재하는 데이터입니다.",
    413: "파일 크기가 너무 큽니다.",
}


class ApiError(Exception):
    def __init__(self, status, code, message, fields=None):
        super().__init__(message)
        self.status = status
        self.code = code
        self.message = message
        self.fields = fields


class ValidationError(ApiError):
    def __init__(self, fields, message="입력값을 확인하세요."):
        super().__init__(400, "VALIDATION_ERROR", message, fields)


class NotFound(ApiError):
    def __init__(self, message="대상을 찾을 수 없습니다."):
        super().__init__(404, "NOT_FOUND", message)


class Conflict(ApiError):
    def __init__(self, message, fields=None):
        super().__init__(409, "CONFLICT", message, fields)


def error_response(status, code, message, fields=None):
    body = {"code": code, "message": message}
    if fields:
        body["fields"] = fields
    return jsonify({"error": body}), status


def register_error_handlers(app):
    @app.errorhandler(ApiError)
    def _api_error(e):
        return error_response(e.status, e.code, e.message, e.fields)

    @app.errorhandler(HTTPException)
    def _http_error(e):
        status = e.code or 500
        return error_response(status, HTTP_CODES.get(status, "ERROR"), HTTP_MESSAGES.get(status, e.description))

    @app.errorhandler(Exception)
    def _unhandled(e):
        log.exception("Unhandled error")
        return error_response(500, "INTERNAL_ERROR", "서버 오류가 발생했습니다.")
