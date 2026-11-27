import os

from flask import Blueprint, g, request, send_file

from handler.jwt_handler import token_required
from handler.response_handler import ApiError, created
from services import file_service

bp = Blueprint("files", __name__, url_prefix="/api/files")


@bp.post("")
@token_required
def upload():
    """multipart/form-data: feature, file. 현재 지점(X-Branch-Id)의 파일로 저장한다."""
    return created(file_service.upload(g.current_user, g.branch_id, request.form.get("feature"), request.files.get("file")))


@bp.get("/<int:file_id>")
@token_required
def download(file_id):
    path, row = file_service.resolve_download(g.current_user, g.branches, g.branch_id, file_id)
    if not os.path.isfile(path):
        raise ApiError(404, "NOT_FOUND", "파일을 찾을 수 없습니다.")
    resp = send_file(
        path,
        mimetype=row["content_type"],
        as_attachment=request.args.get("download") in ("1", "true"),
        download_name=row["original_filename"],
        max_age=0,
    )
    resp.headers["Cache-Control"] = "private, no-store"
    resp.headers["X-Content-Type-Options"] = "nosniff"
    return resp
