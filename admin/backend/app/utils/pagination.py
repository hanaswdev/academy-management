from flask import request
from sqlalchemy import func, select

from app.errors import ValidationError
from app.extensions import db

DEFAULT_SIZE = 20
MAX_SIZE = 100


def page_params():
    try:
        page = int(request.args.get("page", 1))
        size = int(request.args.get("size", DEFAULT_SIZE))
    except ValueError:
        raise ValidationError({"page": "숫자여야 합니다."})
    if page < 1:
        raise ValidationError({"page": "1 이상이어야 합니다."})
    if not 1 <= size <= MAX_SIZE:
        raise ValidationError({"size": f"1~{MAX_SIZE} 사이여야 합니다."})
    return page, size


def sort_clause(columns, default):
    """columns: {"name": column}. `?sort=-created_at` → created_at DESC."""
    raw = request.args.get("sort") or default
    desc = raw.startswith("-")
    key = raw.lstrip("-")
    if key not in columns:
        raise ValidationError({"sort": f"허용되지 않은 정렬 기준입니다: {key}"})
    col = columns[key]
    return col.desc() if desc else col.asc()


def paginate(stmt):
    """Run a select statement with page/size. Returns (rows, meta)."""
    page, size = page_params()
    total = db.session.execute(select(func.count()).select_from(stmt.order_by(None).subquery())).scalar_one()
    rows = db.session.execute(stmt.limit(size).offset((page - 1) * size)).all()
    return rows, {"page": page, "size": size, "total": total}
