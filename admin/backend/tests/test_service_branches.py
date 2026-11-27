from conftest import academy_payload, key_headers

BRANCH = {"name": "인천 2호점", "address": "인천 서구 인천터미널로 123", "phone": "032-123-4567", "manager": "홍길동"}


def test_requires_api_key(client, academy):
    assert client.get("/api/service/branches").status_code == 401
    bad = {**key_headers(academy), "X-Api-Key": "ak_wrong"}
    assert client.get("/api/service/branches", headers=bad).status_code == 401


def test_crud_flow_matches_admin_view(client, auth, academy):
    h = key_headers(academy)
    res = client.post("/api/service/branches", json=BRANCH, headers=h)
    assert res.status_code == 201
    branch = res.get_json()["data"]
    assert branch["academy_id"] == academy["id"] and branch["status"] == "active"

    res = client.put(f"/api/service/branches/{branch['id']}", json={"phone": "032-999-0000"}, headers=h)
    assert res.status_code == 200 and res.get_json()["data"]["phone"] == "032-999-0000"

    res = client.patch(f"/api/service/branches/{branch['id']}/status", json={"status": "inactive"}, headers=h)
    assert res.get_json()["data"]["status"] == "inactive"

    assert [b["id"] for b in client.get("/api/service/branches?status=active", headers=h).get_json()["data"]] == []
    assert client.get(f"/api/service/branches/{branch['id']}", headers=h).get_json()["data"]["name"] == BRANCH["name"]

    # 관리자 화면에서도 같은 행이 보인다
    admin_list = client.get(f"/api/academies/{academy['id']}/branches", headers=auth).get_json()["data"]
    assert [b["id"] for b in admin_list] == [branch["id"]]


def test_validation_and_duplicate_name(client, academy):
    h = key_headers(academy)
    res = client.post("/api/service/branches", json={"name": ""}, headers=h)
    assert res.status_code == 400 and {"name", "address"} <= set(res.get_json()["error"]["fields"])
    assert client.post("/api/service/branches", json=BRANCH, headers=h).status_code == 201
    assert client.post("/api/service/branches", json=BRANCH, headers=h).status_code == 409


def test_cannot_touch_other_academy_branch(client, auth, academy):
    other = client.post("/api/academies", json=academy_payload(slug="other", seed=987654321), headers=auth).get_json()["data"]
    branch = client.post("/api/service/branches", json=BRANCH, headers=key_headers(other)).get_json()["data"]
    h = key_headers(academy)
    assert client.get(f"/api/service/branches/{branch['id']}", headers=h).status_code == 404
    assert client.put(f"/api/service/branches/{branch['id']}", json={"phone": "02-111-2222"}, headers=h).status_code == 404
    assert client.get("/api/service/branches", headers=h).get_json()["data"] == []


def test_inactive_academy_is_rejected(client, auth, academy):
    client.patch(f"/api/academies/{academy['id']}/status", json={"status": "inactive"}, headers=auth)
    res = client.get("/api/service/branches", headers=key_headers(academy))
    assert res.status_code == 403 and res.get_json()["error"]["code"] == "ACADEMY_INACTIVE"


def test_manager_contact_fields(client, auth, academy):
    h = key_headers(academy)
    body = {**BRANCH, "manager_email": "hong@example.com", "manager_phone": "010-1234-5678"}
    branch = client.post("/api/service/branches", json=body, headers=h).get_json()["data"]
    assert branch["manager_email"] == "hong@example.com" and branch["manager_phone"] == "010-1234-5678"

    res = client.put(f"/api/service/branches/{branch['id']}", json={"manager_email": "not-an-email"}, headers=h)
    assert res.status_code == 400 and "manager_email" in res.get_json()["error"]["fields"]

    # 빈 문자열은 값을 지운다, 관리자 API도 같은 필드를 돌려준다
    client.put(f"/api/service/branches/{branch['id']}", json={"manager_phone": ""}, headers=h)
    detail = client.get(f"/api/academies/{academy['id']}/branches/{branch['id']}", headers=auth).get_json()["data"]
    assert detail["manager_phone"] is None and detail["manager_email"] == "hong@example.com"
