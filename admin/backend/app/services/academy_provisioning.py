from psycopg import sql
from sqlalchemy import exists, select, text

from app.extensions import db
from app.models import Academy
from app.utils.validators import RESERVED_SLUGS, SLUG_RE


def schema_name(slug):
    """slug → DB 스키마 이름. 하이픈을 밑줄로 바꿔 따옴표 없이 쓸 수 있게 한다 (예: ankle-breaker → ankle_breaker).

    slug에는 밑줄이 들어갈 수 없으므로(SLUG_RE) 서로 다른 slug가 같은 스키마 이름이 되지 않는다.
    """
    return slug.replace("-", "_")


def schema_exists(name):
    return db.session.execute(
        text("SELECT EXISTS (SELECT 1 FROM pg_namespace WHERE nspname = :n)"), {"n": name}
    ).scalar_one()


def slug_problem(slug):
    """Return a user-facing reason why the slug can't be used, or None."""
    if not slug or not SLUG_RE.match(slug) or "--" in slug:
        return "영문 소문자와 하이픈만 사용해 2~63자로 입력하세요. (하이픈으로 시작·끝나거나 연속 사용 불가)"
    if slug in RESERVED_SLUGS:
        return "예약어라 사용할 수 없습니다."
    if db.session.execute(select(exists().where(Academy.slug == slug))).scalar_one():
        return "이미 등록된 slug입니다."
    if schema_exists(schema_name(slug)):
        return "같은 이름의 DB 스키마가 이미 존재합니다."
    return None


def create_schema(slug):
    """Create the academy schema (schema_name(slug)) inside the current session transaction."""
    raw = db.session.connection().connection.dbapi_connection
    with raw.cursor() as cur:
        cur.execute(sql.SQL("CREATE SCHEMA {}").format(sql.Identifier(schema_name(slug))))
