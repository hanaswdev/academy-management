"""파일 업로드 저장 (00_COMMON.md §5).

backend/uploads/{branch_id|common}/{기능}/{yyyy}/{mm}/{uuid}.{ext}에 저장하고 DB에는 상대 경로만 둔다.
/uploads/ 는 nginx가 정적으로 내려준다(개인정보 파일은 여기에 두지 않는다).
"""
import os
import uuid
from datetime import datetime
from zoneinfo import ZoneInfo

from config import Config
from handler.response_handler import ApiError

IMAGE_EXTENSIONS = ("jpg", "jpeg", "png", "webp")
DOCUMENT_EXTENSIONS = ("pdf",)
CONTENT_TYPES = {"jpg": "image/jpeg", "png": "image/png", "webp": "image/webp", "pdf": "application/pdf"}
MAX_BYTES = 10 * 1024 * 1024
_KST = ZoneInfo("Asia/Seoul")


def _extension(filename):
    return filename.rsplit(".", 1)[-1].lower() if filename and "." in filename else ""


def _looks_like_image(head, ext):
    if ext in ("jpg", "jpeg"):
        return head[:3] == b"\xff\xd8\xff"
    if ext == "png":
        return head[:8] == b"\x89PNG\r\n\x1a\n"
    if ext == "webp":
        return head[:4] == b"RIFF" and head[8:12] == b"WEBP"
    if ext == "pdf":
        return head[:5] == b"%PDF-"
    return False


def _check(file, allowed, field):
    """파일을 검증하고 (확장자, 크기)를 돌려준다."""
    if file is None or not file.filename:
        raise ApiError(400, "VALIDATION_ERROR", "파일을 선택하세요.", {field: "파일을 선택하세요."})
    ext = _extension(file.filename)
    if ext not in allowed:
        msg = f"{', '.join(allowed)} 파일만 올릴 수 있습니다."
        raise ApiError(400, "VALIDATION_ERROR", msg, {field: msg})
    stream = file.stream
    stream.seek(0, os.SEEK_END)
    size = stream.tell()
    stream.seek(0)
    if size == 0:
        raise ApiError(400, "VALIDATION_ERROR", "빈 파일입니다.", {field: "빈 파일입니다."})
    if size > MAX_BYTES:
        raise ApiError(413, "FILE_TOO_LARGE", "10MB 이하 파일만 올릴 수 있습니다.", {field: "10MB 이하 파일만 올릴 수 있습니다."})
    if not _looks_like_image(stream.read(12), ext):
        raise ApiError(400, "VALIDATION_ERROR", "파일 내용이 확장자와 맞지 않습니다.", {field: "파일 내용이 확장자와 맞지 않습니다."})
    stream.seek(0)
    return ("jpg" if ext == "jpeg" else ext), size


def save_private_file(file, feature, scope="common", field="file"):
    """개인정보 파일(이미지/PDF)을 private_uploads에 저장한다. (상대 경로, content_type, 크기)를 돌려준다."""
    ext, size = _check(file, IMAGE_EXTENSIONS + DOCUMENT_EXTENSIONS, field)
    now = datetime.now(_KST)
    rel_dir = os.path.join(str(scope), feature, f"{now:%Y}", f"{now:%m}")
    abs_dir = os.path.join(Config.PRIVATE_UPLOAD_DIR, rel_dir)
    os.makedirs(abs_dir, mode=0o700, exist_ok=True)
    name = f"{uuid.uuid4().hex}.{ext}"
    abs_path = os.path.join(abs_dir, name)
    file.save(abs_path)
    os.chmod(abs_path, 0o600)
    return os.path.join(rel_dir, name).replace(os.sep, "/"), CONTENT_TYPES[ext], size


def private_abs_path(rel_path):
    """private_uploads 안의 절대 경로. 폴더 밖이면 None."""
    root = os.path.realpath(Config.PRIVATE_UPLOAD_DIR)
    target = os.path.realpath(os.path.join(root, rel_path or ""))
    return target if target.startswith(root + os.sep) else None


def save_image(file, feature, scope="common", field="file"):
    """werkzeug FileStorage를 검증・저장하고 상대 경로를 돌려준다."""
    if file is None or not file.filename:
        raise ApiError(400, "VALIDATION_ERROR", "파일을 선택하세요.", {field: "파일을 선택하세요."})
    ext = _extension(file.filename)
    if ext not in IMAGE_EXTENSIONS:
        raise ApiError(400, "VALIDATION_ERROR", "jpg, jpeg, png, webp 이미지만 올릴 수 있습니다.",
                       {field: "jpg, jpeg, png, webp 이미지만 올릴 수 있습니다."})
    stream = file.stream
    stream.seek(0, os.SEEK_END)
    size = stream.tell()
    stream.seek(0)
    if size == 0:
        raise ApiError(400, "VALIDATION_ERROR", "빈 파일입니다.", {field: "빈 파일입니다."})
    if size > MAX_BYTES:
        raise ApiError(413, "FILE_TOO_LARGE", "10MB 이하 파일만 올릴 수 있습니다.", {field: "10MB 이하 파일만 올릴 수 있습니다."})
    if not _looks_like_image(stream.read(12), ext):
        raise ApiError(400, "VALIDATION_ERROR", "이미지 파일이 올바르지 않습니다.", {field: "이미지 파일이 올바르지 않습니다."})
    stream.seek(0)

    now = datetime.now(_KST)
    rel_dir = os.path.join(str(scope), feature, f"{now:%Y}", f"{now:%m}")
    abs_dir = os.path.join(Config.UPLOAD_DIR, rel_dir)
    os.makedirs(abs_dir, mode=0o755, exist_ok=True)
    name = f"{uuid.uuid4().hex}.{'jpg' if ext == 'jpeg' else ext}"
    abs_path = os.path.join(abs_dir, name)
    file.save(abs_path)
    os.chmod(abs_path, 0o644)  # nginx(다른 사용자)가 읽을 수 있게
    return os.path.join(rel_dir, name).replace(os.sep, "/")


def public_url(rel_path):
    return f"/uploads/{rel_path}" if rel_path else None


def delete_file(rel_path):
    """저장해 둔 파일을 지운다. 업로드 폴더 밖 경로는 무시한다."""
    if not rel_path:
        return
    root = os.path.realpath(Config.UPLOAD_DIR)
    target = os.path.realpath(os.path.join(root, rel_path))
    if not target.startswith(root + os.sep):
        return
    try:
        os.remove(target)
    except OSError:
        pass
