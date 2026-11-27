from conftest import academy_payload


def test_branch_crud(client, auth, academy):
    base = f"/api/academies/{academy['id']}/branches"
    assert client.post(base, json={"name": "강남점"}, headers=auth).status_code == 400

    res = client.post(base, json={"name": "강남점", "address": "서울 강남구", "manager": "김담당"}, headers=auth)
    assert res.status_code == 201
    branch = res.get_json()["data"]
    assert branch["status"] == "active"

    assert client.post(base, json={"name": "강남점", "address": "x"}, headers=auth).status_code == 409

    res = client.put(f"{base}/{branch['id']}", json={"business_hours": "평일 10-22"}, headers=auth)
    assert res.get_json()["data"]["business_hours"] == "평일 10-22"

    res = client.patch(f"{base}/{branch['id']}/status", json={"status": "inactive"}, headers=auth)
    assert res.get_json()["data"]["status"] == "inactive"

    assert len(client.get(base, headers=auth).get_json()["data"]) == 1
    assert client.get(f"{base}?status=active", headers=auth).get_json()["data"] == []
    detail = client.get(f"/api/academies/{academy['id']}", headers=auth).get_json()["data"]
    assert detail["branch_count"] == 1


def test_branch_scoped_to_academy(client, auth, academy):
    other = client.post("/api/academies", json=academy_payload(slug="other", seed=987654321), headers=auth).get_json()["data"]
    branch = client.post(
        f"/api/academies/{academy['id']}/branches", json={"name": "본점", "address": "서울"}, headers=auth
    ).get_json()["data"]
    assert client.get(f"/api/academies/{other['id']}/branches/{branch['id']}", headers=auth).status_code == 404
    assert client.get("/api/academies/999/branches", headers=auth).status_code == 404
    # same name allowed in a different academy
    assert client.post(f"/api/academies/{other['id']}/branches", json={"name": "본점", "address": "부산"}, headers=auth).status_code == 201
