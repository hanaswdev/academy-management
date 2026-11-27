from datetime import datetime, timedelta, timezone

from conftest import key_headers
from sqlalchemy import text

from app.cli import purge
from app.extensions import db


def _now(offset_days=0):
    return (datetime.now(timezone.utc) + timedelta(days=offset_days)).isoformat()


def test_collect_access_logs(client, academy):
    h = key_headers(academy)
    one = {"user_id": "u1", "event_type": "login", "occurred_at": _now(), "ip": "1.2.3.4", "user_agent": "UA" * 400}
    res = client.post("/api/logs/access", json=one, headers=h)
    assert res.status_code == 201 and res.get_json()["data"] == {"accepted": 1}

    batch = [
        {"user_id": "u2", "event_type": "login", "occurred_at": _now()},
        {"user_id": 7, "event_type": "logout", "occurred_at": _now()},
    ]
    assert client.post("/api/logs/access", json=batch, headers=h).get_json()["data"]["accepted"] == 2


def test_collect_validation_rejects_whole_batch(client, auth, academy):
    h = key_headers(academy)
    batch = [
        {"user_id": "u1", "event_type": "login", "occurred_at": _now()},
        {"user_id": "", "event_type": "enter", "occurred_at": "2026-01-01T00:00:00", "ip": "999.1.1.1"},
    ]
    res = client.post("/api/logs/access", json=batch, headers=h)
    assert res.status_code == 400
    assert set(res.get_json()["error"]["fields"]["1"]) == {"user_id", "event_type", "occurred_at", "ip"}
    assert client.get("/api/logs/access", headers=auth).get_json()["meta"]["total"] == 0
    assert client.post("/api/logs/access", json=[{}] * 101, headers=h).status_code == 400


def test_collect_auth(client, auth, academy):
    body = {"user_id": "u1", "event_type": "login", "occurred_at": _now()}
    assert client.post("/api/logs/access", json=body).status_code == 401
    bad = {"X-Academy-Slug": "test", "X-Api-Key": "ak_wrong"}
    assert client.post("/api/logs/access", json=body, headers=bad).status_code == 401
    client.patch(f"/api/academies/{academy['id']}/status", json={"status": "inactive"}, headers=auth)
    res = client.post("/api/logs/access", json=body, headers=key_headers(academy))
    assert res.status_code == 403 and res.get_json()["error"]["code"] == "ACADEMY_INACTIVE"
    # status endpoint still works for inactive academies
    status = client.get("/api/service/status", headers=key_headers(academy)).get_json()["data"]
    assert status["academy"]["status"] == "inactive"


def test_list_access_filters(client, auth, academy):
    h = key_headers(academy)
    client.post(
        "/api/logs/access",
        json=[
            {"user_id": "u1", "event_type": "login", "occurred_at": _now()},
            {"user_id": "u2", "event_type": "logout", "occurred_at": _now()},
            {"user_id": "u1", "event_type": "login", "occurred_at": _now(-30)},
        ],
        headers=h,
    )
    res = client.get("/api/logs/access", headers=auth).get_json()
    assert res["meta"]["total"] == 2  # default range: last 7 days
    assert res["data"][0]["academy"] == {"id": academy["id"], "name": academy["name"], "slug": "test"}
    assert client.get("/api/logs/access?event_type=logout", headers=auth).get_json()["meta"]["total"] == 1
    assert client.get("/api/logs/access?user_id=u1", headers=auth).get_json()["meta"]["total"] == 1

    start = (datetime.now(timezone.utc) - timedelta(days=40)).date().isoformat()
    assert client.get(f"/api/logs/access?from={start}", headers=auth).get_json()["meta"]["total"] == 3
    assert client.get("/api/logs/access?from=2020-01-01", headers=auth).status_code == 400  # > 1 year
    assert client.get("/api/logs/access?academy_id=999", headers=auth).get_json()["meta"]["total"] == 0


def test_menu_logs_and_stats(client, auth, academy):
    h = key_headers(academy)
    res = client.post(
        "/api/logs/menu",
        json=[
            {"user_id": "u1", "menu_path": "/app/students", "accessed_at": _now(), "duration_sec": 30},
            {"user_id": "u2", "menu_path": "/app/students", "accessed_at": _now(), "duration_sec": 60},
            {"user_id": "u1", "menu_path": "/app/payments", "accessed_at": _now()},
        ],
        headers=h,
    )
    assert res.status_code == 201
    assert client.post("/api/logs/menu", json={"user_id": "u", "menu_path": "/x", "accessed_at": _now(), "duration_sec": -1}, headers=h).status_code == 400

    assert client.get("/api/logs/menu?menu_path=student", headers=auth).get_json()["meta"]["total"] == 2

    stats = client.get("/api/logs/stats?type=menu&period=day", headers=auth).get_json()["data"]
    assert stats["totals"]["count"] == 3
    assert stats["by_menu"][0] == {"menu_path": "/app/students", "count": 2, "avg_duration_sec": 45.0, "unique_users": 2}

    client.post(
        "/api/logs/access",
        json=[
            {"user_id": "u1", "event_type": "login", "occurred_at": _now()},
            {"user_id": "u1", "event_type": "login", "occurred_at": _now()},
            {"user_id": "u2", "event_type": "logout", "occurred_at": _now()},
        ],
        headers=h,
    )
    stats = client.get("/api/logs/stats?type=access&period=month", headers=auth).get_json()["data"]
    assert stats["totals"] == {"login_count": 2, "logout_count": 1, "unique_users": 1}
    assert sum(b["login_count"] for b in stats["buckets"]) == 2
    assert client.get("/api/logs/stats?period=year", headers=auth).status_code == 400


def test_settings_and_service_status(client, auth, academy):
    data = client.get("/api/settings", headers=auth).get_json()["data"]
    assert data["maintenance"]["enabled"] is False

    res = client.put("/api/settings", json={"maintenance": {"enabled": True, "message": "점검 중"}}, headers=auth)
    assert res.get_json()["data"]["maintenance"] == {"enabled": True, "message": "점검 중", "starts_at": None, "ends_at": None}

    bad = client.put("/api/settings", json={"unknown": {}, "maintenance": {"enabled": "yes"}}, headers=auth)
    assert set(bad.get_json()["error"]["fields"]) == {"unknown", "maintenance.enabled"}

    status = client.get("/api/service/status", headers=key_headers(academy)).get_json()["data"]
    assert status["maintenance"]["enabled"] is True and status["maintenance"]["message"] == "점검 중"


def test_purge_logs(app, client, academy):
    h = key_headers(academy)
    client.post("/api/logs/access", json={"user_id": "u", "event_type": "login", "occurred_at": _now()}, headers=h)
    client.post("/api/logs/access", json={"user_id": "u", "event_type": "login", "occurred_at": _now(-800)}, headers=h)
    with app.app_context():
        result = purge(echo=lambda *_: None)
        assert result["access_logs"] == 1
        assert db.session.execute(text("SELECT count(*) FROM admin.access_logs")).scalar() == 1


def test_unknown_route_is_json(client):
    res = client.get("/api/nope")
    assert res.status_code == 404 and res.get_json()["error"]["code"] == "NOT_FOUND"


def test_service_credentials_returns_plaintext_once_configured(client, auth, academy):
    h = key_headers(academy)
    res = client.get("/api/service/credentials", headers=h)
    assert res.status_code == 200
    assert res.headers["Cache-Control"] == "no-store"
    assert res.get_json()["data"] == {"solapi": {"api_key": None, "api_secret": None}, "kakao_channel_profile_id": None, "sms_sender_number": None}

    client.put(
        f"/api/academies/{academy['id']}",
        json={"solapi_api_key": "KEY-ABCDEFGH", "solapi_api_secret": "SECRET-1234", "kakao_channel_profile_id": "KA01PF000", "sms_sender_number": "02-000-0000"},
        headers=auth,
    )
    data = client.get("/api/service/credentials", headers=h).get_json()["data"]
    assert data == {"solapi": {"api_key": "KEY-ABCDEFGH", "api_secret": "SECRET-1234"}, "kakao_channel_profile_id": "KA01PF000", "sms_sender_number": "02-000-0000"}


def test_service_credentials_rejects_bad_key_and_inactive(client, auth, academy):
    assert client.get("/api/service/credentials").status_code == 401
    client.patch(f"/api/academies/{academy['id']}/status", json={"status": "inactive"}, headers=auth)
    assert client.get("/api/service/credentials", headers=key_headers(academy)).status_code == 403
