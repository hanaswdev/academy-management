import pytest
from sqlalchemy import text
from werkzeug.security import generate_password_hash

from app import create_app
from app.cli import apply_migrations
from app.config import TestConfig
from app.extensions import db
from app.models import AdminUser

ADMIN_EMAIL = "admin@example.com"
ADMIN_PASSWORD = "Passw0rd!"
SYSTEM_SCHEMAS = "('public', 'information_schema', 'admin')"


def _drop_academy_schemas():
    names = db.session.execute(
        text(f"SELECT nspname FROM pg_namespace WHERE nspname NOT LIKE 'pg\\_%' AND nspname NOT IN {SYSTEM_SCHEMAS}")
    ).scalars()
    for name in names:
        db.session.execute(text(f'DROP SCHEMA "{name}" CASCADE'))
    db.session.commit()


@pytest.fixture(scope="session")
def app(tmp_path_factory):
    class Cfg(TestConfig):
        UPLOAD_DIR = tmp_path_factory.mktemp("uploads")

    assert Cfg.SQLALCHEMY_DATABASE_URI.database != "academy", "tests must not run against the main DB"
    app = create_app(Cfg)
    with app.app_context():
        db.session.execute(text("DROP SCHEMA IF EXISTS admin CASCADE"))
        db.session.commit()
        _drop_academy_schemas()
        apply_migrations(echo=lambda *_: None)
    return app


@pytest.fixture(autouse=True)
def clean_db(app):
    with app.app_context():
        db.session.execute(
            text(
                "TRUNCATE admin.access_logs, admin.menu_logs, admin.branches, admin.academies, "
                "admin.token_blocklist, admin.password_reset_tokens, admin.settings, admin.admin_users "
                "RESTART IDENTITY CASCADE"
            )
        )
        db.session.execute(
            text(
                "INSERT INTO admin.settings (key, value) VALUES "
                "('maintenance', '{\"enabled\": false, \"message\": \"\", \"starts_at\": null, \"ends_at\": null}'), "
                "('academy_defaults', '{\"status\": \"active\", \"sport\": \"\"}')"
            )
        )
        db.session.add(AdminUser(email=ADMIN_EMAIL, password_hash=generate_password_hash(ADMIN_PASSWORD), name="테스트"))
        db.session.commit()
        _drop_academy_schemas()
    yield


@pytest.fixture
def client(app):
    return app.test_client()


def login(client, email=ADMIN_EMAIL, password=ADMIN_PASSWORD):
    return client.post("/api/auth/login", json={"email": email, "password": password})


@pytest.fixture
def auth(client):
    token = login(client).get_json()["data"]["access_token"]
    return {"Authorization": f"Bearer {token}"}


def make_business_no(seed):
    """Build a checksum-valid 10-digit business number from a 9-digit seed."""
    d = [int(c) for c in f"{seed:09d}"]
    weights = [1, 3, 7, 1, 3, 7, 1, 3, 5]
    total = sum(a * b for a, b in zip(d, weights)) + (d[8] * 5) // 10
    return "".join(map(str, d)) + str((10 - total % 10) % 10)


def academy_payload(slug="test", seed=123456789, **extra):
    return {
        "name": f"{slug} 학원",
        "slug": slug,
        "business_no": make_business_no(seed),
        "representative": "홍길동",
        "email": f"{slug}@example.com",
        "owner_password": "Owner-pass1!",
        **extra,
    }


@pytest.fixture
def academy(client, auth):
    """Create an academy; returns its response data (including the one-time api_key)."""
    res = client.post("/api/academies", json=academy_payload(), headers=auth)
    assert res.status_code == 201, res.get_json()
    return res.get_json()["data"]


def key_headers(academy):
    return {"X-Academy-Slug": academy["slug"], "X-Api-Key": academy["api_key"]}
