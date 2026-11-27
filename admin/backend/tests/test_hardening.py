"""ADMIN.md §15 B5~B8 보강 사항."""
from datetime import datetime, timedelta, timezone

from conftest import key_headers
from sqlalchemy.exc import OperationalError

from app.api import auth as auth_api
from app.api.settings import maintenance_active
from app.config import _bool, _int
from app.extensions import db


def test_unknown_email_still_runs_a_hash_check(client, monkeypatch):
    calls = []
    real = auth_api.check_password_hash
    monkeypatch.setattr(auth_api, "check_password_hash", lambda h, p: calls.append(1) or real(h, p))
    res = client.post("/api/auth/login", json={"email": "nobody@example.com", "password": "Whatever1!"})
    assert res.status_code == 401 and res.get_json()["error"]["code"] == "INVALID_CREDENTIALS"
    assert calls, "unknown accounts must still spend time on a password hash check"


def test_health_returns_503_when_db_is_down(client, monkeypatch):
    def boom(*a, **k):
        raise OperationalError("SELECT 1", {}, Exception("down"))

    monkeypatch.setattr(db.session, "execute", boom)
    res = client.get("/api/health")
    assert res.status_code == 503 and res.get_json()["error"]["code"] == "SERVICE_UNAVAILABLE"


def test_maintenance_active_window():
    now = datetime(2026, 11, 25, 12, tzinfo=timezone.utc)
    iso = lambda h: (now + timedelta(hours=h)).isoformat()
    assert maintenance_active({"enabled": False}, now) is False
    assert maintenance_active({"enabled": True, "starts_at": None, "ends_at": None}, now) is True
    assert maintenance_active({"enabled": True, "starts_at": iso(1), "ends_at": None}, now) is False  # 예정
    assert maintenance_active({"enabled": True, "starts_at": iso(-1), "ends_at": iso(1)}, now) is True
    assert maintenance_active({"enabled": True, "starts_at": None, "ends_at": iso(-1)}, now) is False  # 끝남


def test_settings_reject_reversed_window_and_status_reports_active(client, auth, academy):
    start = datetime.now(timezone.utc) + timedelta(days=1)
    body = {"maintenance": {"enabled": True, "starts_at": start.isoformat(), "ends_at": (start - timedelta(hours=1)).isoformat()}}
    res = client.put("/api/settings", json=body, headers=auth)
    assert res.status_code == 400 and "maintenance.ends_at" in res.get_json()["error"]["fields"]

    body["maintenance"]["ends_at"] = (start + timedelta(hours=2)).isoformat()
    assert client.put("/api/settings", json=body, headers=auth).status_code == 200
    m = client.get("/api/service/status", headers=key_headers(academy)).get_json()["data"]["maintenance"]
    assert m["enabled"] is True and m["active"] is False  # 내일 시작 예정


def test_empty_env_values_fall_back_to_defaults(monkeypatch):
    monkeypatch.setenv("X_INT", "")
    monkeypatch.setenv("X_BOOL", " ")
    assert _int("X_INT", 900) == 900
    assert _bool("X_BOOL", True) is True
    monkeypatch.setenv("X_INT", "60")
    assert _int("X_INT", 900) == 60
