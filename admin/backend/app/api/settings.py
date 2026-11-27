from flask import Blueprint
from flask_jwt_extended import current_user, jwt_required
from sqlalchemy import select

from app.errors import ValidationError
from app.extensions import db
from app.models import Setting
from app.utils.responses import iso, ok
from app.utils.validators import STATUSES, json_body, parse_datetime, utcnow

bp = Blueprint("settings", __name__, url_prefix="/api/settings")

DEFAULTS = {
    "maintenance": {"enabled": False, "message": "", "starts_at": None, "ends_at": None},
    "academy_defaults": {"status": "active", "sport": ""},
}


def _validate_maintenance(v, errors):
    out = {}
    if "enabled" in v:
        if not isinstance(v["enabled"], bool):
            errors["maintenance.enabled"] = "true 또는 false여야 합니다."
        out["enabled"] = v["enabled"]
    if "message" in v:
        msg = v["message"] or ""
        if not isinstance(msg, str) or len(msg) > 500:
            errors["maintenance.message"] = "500자 이하로 입력하세요."
        out["message"] = msg.strip() if isinstance(msg, str) else msg
    for k in ("starts_at", "ends_at"):
        if k in v:
            if v[k] in (None, ""):
                out[k] = None
            elif (dt := parse_datetime(v[k])) is None:
                errors[f"maintenance.{k}"] = "시간대를 포함한 ISO 8601 일시여야 합니다."
            else:
                out[k] = dt.isoformat()
    return out


def _validate_defaults(v, errors):
    out = {}
    if "status" in v:
        if v["status"] not in STATUSES:
            errors["academy_defaults.status"] = "active 또는 inactive여야 합니다."
        out["status"] = v["status"]
    if "sport" in v:
        sport = v["sport"] or ""
        if not isinstance(sport, str) or len(sport) > 50:
            errors["academy_defaults.sport"] = "50자 이하로 입력하세요."
        out["sport"] = sport.strip() if isinstance(sport, str) else sport
    return out


def maintenance_active(m, now=None):
    """점검 중인지: enabled이고, 현재 시각이 [starts_at, ends_at) 안이다. 비어 있는 경계는 제한 없음 (ADMIN.md §7)."""
    if not m.get("enabled"):
        return False
    now = now or utcnow()
    starts, ends = parse_datetime(m.get("starts_at")), parse_datetime(m.get("ends_at"))
    return (starts is None or starts <= now) and (ends is None or now < ends)


VALIDATORS = {"maintenance": _validate_maintenance, "academy_defaults": _validate_defaults}


def load_settings():
    rows = {s.key: s for s in db.session.execute(select(Setting)).scalars()}
    return rows, {k: {**DEFAULTS.get(k, {}), **(rows[k].value if k in rows else {})} for k in DEFAULTS}


def _response(rows, values):
    meta = {k: {"updated_at": iso(r.updated_at), "updated_by": r.updated_by} for k, r in rows.items()}
    return ok(values, meta=meta)


@bp.get("")
@jwt_required(locations=["headers"])
def get_settings():
    return _response(*load_settings())


@bp.put("")
@jwt_required(locations=["headers"])
def put_settings():
    data = json_body()
    errors, updates = {}, {}
    for key, value in data.items():
        if key not in VALIDATORS:
            errors[key] = "알 수 없는 설정 항목입니다."
        elif not isinstance(value, dict):
            errors[key] = "객체여야 합니다."
        else:
            updates[key] = VALIDATORS[key](value, errors)
    if errors:
        raise ValidationError(errors)
    rows, values = load_settings()
    merged_all = {key: {**values[key], **patch} for key, patch in updates.items()}
    if m := merged_all.get("maintenance"):
        starts, ends = parse_datetime(m.get("starts_at")), parse_datetime(m.get("ends_at"))
        if starts and ends and starts >= ends:
            raise ValidationError({"maintenance.ends_at": "종료 일시는 시작 일시보다 늦어야 합니다."})
    for key, merged in merged_all.items():
        if key in rows:
            rows[key].value = merged
            rows[key].updated_by = current_user.id
        else:
            db.session.add(Setting(key=key, value=merged, updated_by=current_user.id))
    db.session.commit()
    return _response(*load_settings())
