import io

from conftest import academy_payload, key_headers, make_business_no
from sqlalchemy import text

from app.extensions import db

PNG = b"\x89PNG\r\n\x1a\n" + b"\x00" * 64


def test_create_academy_creates_schema_and_returns_key_once(app, client, auth, academy):
    assert academy["slug"] == "test"
    assert academy["api_key"].startswith("ak_")
    assert academy["api_key_prefix"] == academy["api_key"][:8]
    assert academy["status"] == "active"
    assert academy["branch_count"] == 0
    with app.app_context():
        assert db.session.execute(text("SELECT 1 FROM pg_namespace WHERE nspname = 'test'")).scalar() == 1
    assert academy["schema"] == "test"
    detail = client.get(f"/api/academies/{academy['id']}", headers=auth).get_json()["data"]
    assert "api_key" not in detail


def test_create_requires_auth(client):
    assert client.post("/api/academies", json=academy_payload()).status_code == 401


def test_create_validation(client, auth):
    res = client.post("/api/academies", json={"slug": "abc2"}, headers=auth)
    fields = res.get_json()["error"]["fields"]
    assert res.status_code == 400
    assert {"name", "business_no", "representative", "email"} <= set(fields)

    for slug in ("abc2", "a", "-ab", "ab-", "a--b", "Abc", "admin", "under_score"):
        res = client.post("/api/academies", json=academy_payload(slug=slug), headers=auth)
        assert "slug" in res.get_json()["error"]["fields"], slug

    res = client.post("/api/academies", json=academy_payload(business_no="1234567890"), headers=auth)
    assert "business_no" in res.get_json()["error"]["fields"]
    res = client.post("/api/academies", json=academy_payload(homepage="ftp://x"), headers=auth)
    assert "homepage" in res.get_json()["error"]["fields"]


def test_duplicates(client, auth, academy):
    res = client.post("/api/academies", json=academy_payload(slug="test", seed=111111111), headers=auth)
    assert res.status_code == 400 and "slug" in res.get_json()["error"]["fields"]
    res = client.post("/api/academies", json=academy_payload(slug="other"), headers=auth)
    assert res.status_code == 409


def test_slug_rejected_if_schema_exists(app, client, auth):
    with app.app_context():
        db.session.execute(text('CREATE SCHEMA "taken"'))
        db.session.commit()
    res = client.get("/api/academies/check-slug?slug=taken", headers=auth).get_json()["data"]
    assert res["available"] is False
    assert client.get("/api/academies/check-slug?slug=fresh", headers=auth).get_json()["data"]["available"] is True


def test_hyphenated_slug_uses_underscore_schema(app, client, auth):
    res = client.post("/api/academies", json=academy_payload(slug="ankle-breaker"), headers=auth)
    assert res.status_code == 201
    assert res.get_json()["data"]["schema"] == "ankle_breaker"
    with app.app_context():
        names = set(db.session.execute(text("SELECT nspname FROM pg_namespace WHERE nspname IN ('ankle_breaker', 'ankle-breaker')")).scalars())
    assert names == {"ankle_breaker"}


def test_slug_rejected_if_underscore_schema_exists(app, client, auth):
    with app.app_context():
        db.session.execute(text("CREATE SCHEMA taken_name"))
        db.session.commit()
    res = client.get("/api/academies/check-slug?slug=taken-name", headers=auth).get_json()["data"]
    assert res["available"] is False


def test_business_no_accepts_hyphens(client, auth):
    raw = make_business_no(222333444)
    res = client.post(
        "/api/academies", json=academy_payload(slug="hyphen", business_no=f"{raw[:3]}-{raw[3:5]}-{raw[5:]}"), headers=auth
    )
    assert res.status_code == 201
    assert res.get_json()["data"]["business_no"] == raw


def test_list_search_filter_paginate(client, auth):
    for i, slug in enumerate(["alpha", "beta", "gamma"]):
        client.post("/api/academies", json=academy_payload(slug=slug, seed=100000000 + i), headers=auth)
    client.patch("/api/academies/2/status", json={"status": "inactive"}, headers=auth)

    res = client.get("/api/academies?size=2", headers=auth).get_json()
    assert res["meta"] == {"page": 1, "size": 2, "total": 3}
    assert [a["slug"] for a in res["data"]] == ["gamma", "beta"]

    assert [a["slug"] for a in client.get("/api/academies?q=alp", headers=auth).get_json()["data"]] == ["alpha"]
    assert [a["slug"] for a in client.get("/api/academies?status=inactive", headers=auth).get_json()["data"]] == ["beta"]
    assert client.get("/api/academies?sort=bogus", headers=auth).status_code == 400
    assert client.get("/api/academies?size=500", headers=auth).status_code == 400


def test_update_ignores_slug_and_masks_solapi(client, auth, academy):
    url = f"/api/academies/{academy['id']}"
    res = client.put(url, json={"slug": "changed", "name": "새 이름", "solapi_api_key": "KEY-ABCDEFGH"}, headers=auth)
    data = res.get_json()["data"]
    assert data["slug"] == "test" and data["name"] == "새 이름"
    assert data["solapi_api_key"] == "****EFGH"

    data = client.put(url, json={"note": "memo"}, headers=auth).get_json()["data"]
    assert data["solapi_api_key"] == "****EFGH"
    data = client.put(url, json={"solapi_api_key": ""}, headers=auth).get_json()["data"]
    assert data["solapi_api_key"] is None

    assert client.put(url, json={"name": ""}, headers=auth).status_code == 400
    assert client.put("/api/academies/999", json={}, headers=auth).status_code == 404


def test_status_change(client, auth, academy):
    url = f"/api/academies/{academy['id']}/status"
    assert client.patch(url, json={"status": "paused"}, headers=auth).status_code == 400
    assert client.patch(url, json={"status": "inactive"}, headers=auth).get_json()["data"]["status"] == "inactive"


def test_reissue_api_key_invalidates_old(client, auth, academy):
    old = key_headers(academy)
    assert client.get("/api/service/status", headers=old).status_code == 200
    new = client.post(f"/api/academies/{academy['id']}/api-key", headers=auth).get_json()["data"]
    assert new["api_key"] != academy["api_key"]
    assert client.get("/api/service/status", headers=old).status_code == 401
    assert client.get("/api/service/status", headers=key_headers(new)).status_code == 200


def test_image_upload_and_delete(app, client, auth, academy):
    url = f"/api/academies/{academy['id']}/images/emblem"
    res = client.post(url, data={"file": (io.BytesIO(PNG), "logo.png")}, headers=auth, content_type="multipart/form-data")
    assert res.status_code == 200, res.get_json()
    emblem_url = res.get_json()["data"]["emblem_url"]
    assert emblem_url.startswith("/uploads/academies/")
    assert client.get(emblem_url).status_code == 200

    fake = client.post(url, data={"file": (io.BytesIO(b"not an image"), "x.png")}, headers=auth, content_type="multipart/form-data")
    assert fake.status_code == 400
    svg = client.post(url, data={"file": (io.BytesIO(b"<svg/>"), "x.svg")}, headers=auth, content_type="multipart/form-data")
    assert svg.status_code == 400
    assert client.post(f"/api/academies/{academy['id']}/images/other", headers=auth).status_code == 404

    res = client.delete(url, headers=auth)
    assert res.get_json()["data"]["emblem_url"] is None
    assert client.get(emblem_url).status_code == 404


def test_default_status_from_settings(client, auth):
    client.put("/api/settings", json={"academy_defaults": {"status": "inactive"}}, headers=auth)
    res = client.post("/api/academies", json=academy_payload(slug="dflt"), headers=auth)
    assert res.get_json()["data"]["status"] == "inactive"


def test_academy_options_lists_all_without_paging(client, auth):
    for i, slug in enumerate(("bravo", "alpha", "charlie")):
        client.post("/api/academies", json=academy_payload(slug=slug, seed=100000000 + i), headers=auth)
    res = client.get("/api/academies/options", headers=auth)
    assert res.status_code == 200 and "meta" not in res.get_json()
    data = res.get_json()["data"]
    assert [a["slug"] for a in data] == ["alpha", "bravo", "charlie"]
    assert set(data[0]) == {"id", "name", "slug", "status"}
    assert client.get("/api/academies/options").status_code == 401


def test_owner_password_required_and_hashed(client, auth):
    from tests.conftest import academy_payload

    res = client.post("/api/academies", json=academy_payload(slug="pw-a", seed=111111111, owner_password=""), headers=auth)
    assert res.status_code == 400 and "owner_password" in res.get_json()["error"]["fields"]
    res = client.post("/api/academies", json=academy_payload(slug="pw-a", seed=111111111, owner_password="short"), headers=auth)
    assert res.status_code == 400 and "owner_password" in res.get_json()["error"]["fields"]
    res = client.post("/api/academies", json=academy_payload(slug="pw-a", seed=111111111), headers=auth)
    assert res.status_code == 201
    data = res.get_json()["data"]
    assert data["owner_password_set"] is True and data["owner_password_changed_at"]
    assert "owner_password" not in data and "owner_password_hash" not in data


def test_owner_password_update_keeps_when_omitted(app, client, auth, academy):
    from app.extensions import db
    from app.models import Academy

    def current_hash():
        with app.app_context():
            return db.session.get(Academy, academy["id"]).owner_password_hash

    before = current_hash()
    assert client.put(f"/api/academies/{academy['id']}", json={"note": "x"}, headers=auth).status_code == 200
    assert current_hash() == before
    assert client.put(f"/api/academies/{academy['id']}", json={"owner_password": "New-pass22!"}, headers=auth).status_code == 200
    assert current_hash() != before
