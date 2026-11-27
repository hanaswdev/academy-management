import time

from conftest import ADMIN_EMAIL, ADMIN_PASSWORD, login

from app.api import auth as auth_module


def _csrf(client):
    return client.get_cookie("csrf_refresh_token").value


def test_health(client):
    assert client.get("/api/health").get_json() == {"data": {"status": "ok", "db": "ok"}}


def test_login_success_sets_refresh_cookie(client):
    res = login(client)
    assert res.status_code == 200
    body = res.get_json()["data"]
    assert body["user"]["email"] == ADMIN_EMAIL
    assert body["access_token"]
    cookie = client.get_cookie("refresh_token_cookie", path="/api/auth")
    assert cookie is not None and cookie.http_only


def test_login_is_case_insensitive_and_rejects_bad_password(client):
    assert login(client, email=ADMIN_EMAIL.upper()).status_code == 200
    res = login(client, password="wrong-pass1!")
    assert res.status_code == 401
    assert res.get_json()["error"]["code"] == "INVALID_CREDENTIALS"


def test_login_validation(client):
    res = client.post("/api/auth/login", json={})
    assert res.status_code == 400
    assert set(res.get_json()["error"]["fields"]) == {"email", "password"}


def test_me_requires_token(client, auth):
    assert client.get("/api/auth/me").status_code == 401
    assert client.get("/api/auth/me", headers=auth).get_json()["data"]["email"] == ADMIN_EMAIL


def test_refresh_requires_csrf(client):
    login(client)
    assert client.post("/api/auth/refresh").status_code == 401
    res = client.post("/api/auth/refresh", headers={"X-CSRF-TOKEN": _csrf(client)})
    assert res.status_code == 200
    assert res.get_json()["data"]["access_token"]


def test_logout_revokes_tokens(client, auth):
    csrf = _csrf(client)
    assert client.post("/api/auth/logout", headers=auth).status_code == 200
    assert client.get("/api/auth/me", headers=auth).status_code == 401
    assert client.post("/api/auth/refresh", headers={"X-CSRF-TOKEN": csrf}).status_code == 401


def test_change_password_invalidates_old_tokens(client, auth):
    time.sleep(1.1)  # iat has 1-second resolution
    res = client.put(
        "/api/auth/password/change",
        json={"current_password": ADMIN_PASSWORD, "new_password": "NewPassw0rd!"},
        headers=auth,
    )
    assert res.status_code == 200
    new_token = res.get_json()["data"]["access_token"]
    assert client.get("/api/auth/me", headers=auth).status_code == 401
    assert client.get("/api/auth/me", headers={"Authorization": f"Bearer {new_token}"}).status_code == 200
    assert login(client, password="NewPassw0rd!").status_code == 200


def test_change_password_validation(client, auth):
    res = client.put("/api/auth/password/change", json={"current_password": "nope", "new_password": "x"}, headers=auth)
    assert res.get_json()["error"]["fields"] == {"current_password": "현재 비밀번호가 올바르지 않습니다."}
    res = client.put("/api/auth/password/change", json={"current_password": ADMIN_PASSWORD, "new_password": "short"}, headers=auth)
    assert "new_password" in res.get_json()["error"]["fields"]
    res = client.put(
        "/api/auth/password/change", json={"current_password": ADMIN_PASSWORD, "new_password": ADMIN_PASSWORD}, headers=auth
    )
    assert "new_password" in res.get_json()["error"]["fields"]


def test_password_reset_flow(client, monkeypatch):
    sent = {}
    monkeypatch.setattr(auth_module, "send_password_reset", lambda to, link: sent.update(to=to, link=link))

    res = client.post("/api/auth/password/reset-request", json={"email": "unknown@example.com"})
    assert res.status_code == 200 and not sent

    res = client.post("/api/auth/password/reset-request", json={"email": ADMIN_EMAIL})
    assert res.status_code == 200 and sent["to"] == ADMIN_EMAIL
    token = sent["link"].split("token=")[1]

    bad = client.post("/api/auth/password/reset", json={"token": token, "new_password": "weak"})
    assert bad.status_code == 400 and "new_password" in bad.get_json()["error"]["fields"]

    ok = client.post("/api/auth/password/reset", json={"token": token, "new_password": "Reset123!"})
    assert ok.status_code == 200
    again = client.post("/api/auth/password/reset", json={"token": token, "new_password": "Reset456!"})
    assert again.get_json()["error"]["code"] == "INVALID_TOKEN"
    assert login(client, password="Reset123!").status_code == 200
