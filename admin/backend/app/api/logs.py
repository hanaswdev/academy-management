from flask import Blueprint, g, request
from flask_jwt_extended import jwt_required
from sqlalchemy import func, select

from app.errors import ValidationError
from app.extensions import db
from app.models import Academy, AccessLog, MenuLog
from app.services.api_keys import require_api_key
from app.utils.pagination import paginate, sort_clause
from app.utils.responses import created, iso, ok
from app.utils.validators import int_arg, json_body, parse_datetime, parse_ip, parse_range

bp = Blueprint("logs", __name__, url_prefix="/api/logs")

MAX_BATCH = 100
EVENT_TYPES = ("login", "logout")
PERIODS = ("day", "week", "month")


def _items():
    data = json_body(allow_list=True)
    items = data if isinstance(data, list) else [data]
    if not items:
        raise ValidationError({"_": "로그가 비어 있습니다."})
    if len(items) > MAX_BATCH:
        raise ValidationError({"_": f"한 번에 최대 {MAX_BATCH}건까지 보낼 수 있습니다."})
    return items


def _user_id(item, errors):
    uid = item.get("user_id")
    if isinstance(uid, int) and not isinstance(uid, bool):
        uid = str(uid)
    if not isinstance(uid, str) or not uid.strip() or len(uid) > 100:
        errors["user_id"] = "1~100자 문자열이어야 합니다."
        return None
    return uid.strip()


def _collect(items, parse):
    rows, all_errors = [], {}
    for i, item in enumerate(items):
        errors = {}
        if not isinstance(item, dict):
            all_errors[str(i)] = {"_": "객체여야 합니다."}
            continue
        row = parse(item, errors)
        if errors:
            all_errors[str(i)] = errors
        else:
            rows.append(row)
    if all_errors:
        raise ValidationError(all_errors if len(items) > 1 else all_errors["0"])
    db.session.add_all(rows)
    db.session.commit()
    return created({"accepted": len(rows)})


def _parse_access(item, errors):
    uid = _user_id(item, errors)
    if item.get("event_type") not in EVENT_TYPES:
        errors["event_type"] = "login 또는 logout이어야 합니다."
    occurred = parse_datetime(item.get("occurred_at"))
    if occurred is None:
        errors["occurred_at"] = "시간대를 포함한 ISO 8601 일시여야 합니다."
    ip = None
    if item.get("ip") not in (None, ""):
        ip = parse_ip(item["ip"])
        if ip is None:
            errors["ip"] = "IP 주소 형식이 올바르지 않습니다."
    ua = item.get("user_agent")
    if ua is not None and not isinstance(ua, str):
        errors["user_agent"] = "문자열이어야 합니다."
    if errors:
        return None
    return AccessLog(
        academy_id=g.academy.id,
        user_id=uid,
        event_type=item["event_type"],
        occurred_at=occurred,
        ip=ip,
        user_agent=ua[:512] if ua else None,
    )


def _parse_menu(item, errors):
    uid = _user_id(item, errors)
    path = item.get("menu_path")
    if not isinstance(path, str) or not path.strip() or len(path) > 255:
        errors["menu_path"] = "1~255자 문자열이어야 합니다."
    accessed = parse_datetime(item.get("accessed_at"))
    if accessed is None:
        errors["accessed_at"] = "시간대를 포함한 ISO 8601 일시여야 합니다."
    duration = item.get("duration_sec")
    if duration is not None and (not isinstance(duration, int) or isinstance(duration, bool) or duration < 0):
        errors["duration_sec"] = "0 이상의 정수여야 합니다."
    if errors:
        return None
    return MenuLog(academy_id=g.academy.id, user_id=uid, menu_path=path.strip(), accessed_at=accessed, duration_sec=duration)


@bp.post("/access")
@require_api_key()
def collect_access():
    return _collect(_items(), _parse_access)


@bp.post("/menu")
@require_api_key()
def collect_menu():
    return _collect(_items(), _parse_menu)


def _academy_ref(log, name, slug):
    return {"id": log.academy_id, "name": name, "slug": slug}


def _base_filters(stmt, model, time_col):
    start, end = parse_range()
    stmt = stmt.where(time_col >= start, time_col < end)
    if (academy_id := int_arg("academy_id")) is not None:
        stmt = stmt.where(model.academy_id == academy_id)
    if user_id := request.args.get("user_id", "").strip():
        stmt = stmt.where(model.user_id == user_id)
    return stmt


@bp.get("/access")
@jwt_required(locations=["headers"])
def list_access():
    stmt = select(AccessLog, Academy.name, Academy.slug).join(Academy, Academy.id == AccessLog.academy_id)
    stmt = _base_filters(stmt, AccessLog, AccessLog.occurred_at)
    if event_type := request.args.get("event_type"):
        if event_type not in EVENT_TYPES:
            raise ValidationError({"event_type": "login 또는 logout이어야 합니다."})
        stmt = stmt.where(AccessLog.event_type == event_type)
    stmt = stmt.order_by(sort_clause({"occurred_at": AccessLog.occurred_at}, "-occurred_at"), AccessLog.id.desc())
    rows, meta = paginate(stmt)
    return ok(
        [
            {
                "id": log.id,
                "academy": _academy_ref(log, name, slug),
                "user_id": log.user_id,
                "event_type": log.event_type,
                "occurred_at": iso(log.occurred_at),
                "ip": str(log.ip) if log.ip else None,
                "user_agent": log.user_agent,
            }
            for log, name, slug in rows
        ],
        meta=meta,
    )


@bp.get("/menu")
@jwt_required(locations=["headers"])
def list_menu():
    stmt = select(MenuLog, Academy.name, Academy.slug).join(Academy, Academy.id == MenuLog.academy_id)
    stmt = _base_filters(stmt, MenuLog, MenuLog.accessed_at)
    if path := request.args.get("menu_path", "").strip():
        stmt = stmt.where(MenuLog.menu_path.ilike(f"%{path}%"))
    stmt = stmt.order_by(sort_clause({"accessed_at": MenuLog.accessed_at}, "-accessed_at"), MenuLog.id.desc())
    rows, meta = paginate(stmt)
    return ok(
        [
            {
                "id": log.id,
                "academy": _academy_ref(log, name, slug),
                "user_id": log.user_id,
                "menu_path": log.menu_path,
                "accessed_at": iso(log.accessed_at),
                "duration_sec": log.duration_sec,
            }
            for log, name, slug in rows
        ],
        meta=meta,
    )


def _bucket(col, period):
    return func.date_trunc(period, func.timezone("Asia/Seoul", col))


@bp.get("/stats")
@jwt_required(locations=["headers"])
def stats():
    kind = request.args.get("type", "access")
    period = request.args.get("period", "day")
    if kind not in ("access", "menu"):
        raise ValidationError({"type": "access 또는 menu여야 합니다."})
    if period not in PERIODS:
        raise ValidationError({"period": "day, week, month 중 하나여야 합니다."})
    start, end = parse_range()
    academy_id = int_arg("academy_id")
    meta = {"from": iso(start), "to": iso(end), "period": period, "type": kind}

    if kind == "access":
        base = [AccessLog.occurred_at >= start, AccessLog.occurred_at < end]
        if academy_id is not None:
            base.append(AccessLog.academy_id == academy_id)
        logins = base + [AccessLog.event_type == "login"]
        bucket = _bucket(AccessLog.occurred_at, period).label("bucket")
        rows = db.session.execute(
            select(bucket, func.count(), func.count(func.distinct(AccessLog.user_id))).where(*logins).group_by(bucket).order_by(bucket)
        ).all()
        totals = db.session.execute(
            select(
                func.count().filter(AccessLog.event_type == "login"),
                func.count().filter(AccessLog.event_type == "logout"),
                func.count(func.distinct(AccessLog.user_id)).filter(AccessLog.event_type == "login"),
            ).where(*base)
        ).one()
        return ok(
            {
                "buckets": [{"period_start": b.date().isoformat(), "login_count": c, "unique_users": u} for b, c, u in rows],
                "totals": {"login_count": totals[0], "logout_count": totals[1], "unique_users": totals[2]},
            },
            meta=meta,
        )

    limit = int_arg("limit") or 10
    if not 1 <= limit <= 100:
        raise ValidationError({"limit": "1~100 사이여야 합니다."})
    base = [MenuLog.accessed_at >= start, MenuLog.accessed_at < end]
    if academy_id is not None:
        base.append(MenuLog.academy_id == academy_id)
    bucket = _bucket(MenuLog.accessed_at, period).label("bucket")
    buckets = db.session.execute(select(bucket, func.count()).where(*base).group_by(bucket).order_by(bucket)).all()
    count = func.count().label("cnt")
    by_menu = db.session.execute(
        select(MenuLog.menu_path, count, func.avg(MenuLog.duration_sec), func.count(func.distinct(MenuLog.user_id)))
        .where(*base)
        .group_by(MenuLog.menu_path)
        .order_by(count.desc(), MenuLog.menu_path)
        .limit(limit)
    ).all()
    total = db.session.execute(select(func.count()).where(*base)).scalar_one()
    return ok(
        {
            "buckets": [{"period_start": b.date().isoformat(), "count": c} for b, c in buckets],
            "by_menu": [
                {"menu_path": p, "count": c, "avg_duration_sec": round(float(a), 1) if a is not None else None, "unique_users": u}
                for p, c, a, u in by_menu
            ],
            "totals": {"count": total},
        },
        meta=meta,
    )
