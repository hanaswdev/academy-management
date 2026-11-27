import uuid
from pathlib import Path

from flask import current_app

from app.errors import ApiError, ValidationError

SIGNATURES = {
    "jpg": lambda h: h[:3] == b"\xff\xd8\xff",
    "png": lambda h: h[:8] == b"\x89PNG\r\n\x1a\n",
    "webp": lambda h: h[:4] == b"RIFF" and h[8:12] == b"WEBP",
}
EXT_ALIASES = {"jpeg": "jpg"}


def _root():
    return Path(current_app.config["UPLOAD_DIR"])


def save_image(file, academy_id, kind):
    if file is None or not file.filename:
        raise ValidationError({"file": "파일을 선택하세요."})
    ext = file.filename.rsplit(".", 1)[-1].lower() if "." in file.filename else ""
    ext = EXT_ALIASES.get(ext, ext)
    if ext not in SIGNATURES:
        raise ValidationError({"file": "jpg, png, webp 파일만 업로드할 수 있습니다."})
    data = file.read()
    if len(data) > current_app.config["MAX_UPLOAD_BYTES"]:
        raise ApiError(413, "FILE_TOO_LARGE", "파일 크기는 5MB 이하여야 합니다.")
    if not SIGNATURES[ext](data[:16]):
        raise ValidationError({"file": "파일 내용이 확장자와 일치하지 않습니다."})
    rel = Path("academies") / str(academy_id) / f"{kind}-{uuid.uuid4().hex}.{ext}"
    dest = _root() / rel
    dest.parent.mkdir(parents=True, exist_ok=True)
    dest.write_bytes(data)
    return rel.as_posix()


def delete_file(rel_path):
    if not rel_path:
        return
    root = _root().resolve()
    path = (root / rel_path).resolve()
    if root in path.parents and path.is_file():
        path.unlink()


def public_url(rel_path):
    return f"/uploads/{rel_path}" if rel_path else None
