import re
from pathlib import Path

from handler.db_handler import get_db

SQL_DIR = Path(__file__).resolve().parent.parent / "sql"
_SQL_FILE = re.compile(r"^\d{2,}_[a-z0-9_]+\.sql$")


def _sql_files():
    return sorted(p for p in SQL_DIR.glob("*.sql") if _SQL_FILE.match(p.name))


def applied_files():
    with get_db() as cur:
        cur.execute("SELECT to_regclass('ankle_breaker.schema_migrations') IS NOT NULL AS ready")
        if not cur.fetchone()["ready"]:
            return set()
        cur.execute("SELECT filename FROM ankle_breaker.schema_migrations")
        return {row["filename"] for row in cur.fetchall()}


def apply_pending(echo=print):
    """아직 적용하지 않은 sql/*.sql 파일을 순번대로 각각 한 트랜잭션으로 실행한다."""
    done = applied_files()
    applied = []
    for path in _sql_files():
        if path.name in done:
            continue
        with get_db() as cur:
            cur.execute(path.read_text(encoding="utf-8"))
            cur.execute("INSERT INTO ankle_breaker.schema_migrations (filename) VALUES (%s)", (path.name,))
        echo(f"applied {path.name}")
        applied.append(path.name)
    if not applied:
        echo("nothing to apply")
    return applied
