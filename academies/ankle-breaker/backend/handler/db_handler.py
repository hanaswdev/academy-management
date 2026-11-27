import re
import threading
from contextlib import contextmanager

import psycopg2
from psycopg2.extras import RealDictCursor
from psycopg2.pool import ThreadedConnectionPool

from config import ACADEMY_SCHEMA

_IDENTIFIER = re.compile(r"^[a-z_][a-z0-9_]*$")
_pools = {}
_lock = threading.Lock()
_settings = {}


def init_app(app):
    cfg = app.config
    admin_schema = cfg["DB_ADMIN_SCHEMA"]
    if not _IDENTIFIER.match(admin_schema):
        raise RuntimeError("DB_ADMIN_SCHEMA must be a plain lowercase identifier")
    _settings.update(
        host=cfg["DB_HOST"],
        port=cfg["DB_PORT"],
        user=cfg["DB_USER"],
        password=cfg["DB_PASSWORD"],
        default_db=cfg["DB_ACADEMY_NAME"],
        maxconn=cfg["DB_POOL_MAX"],
        options=f"-c search_path={ACADEMY_SCHEMA},{admin_schema},public -c timezone=UTC",
    )


def _get_pool(dbname):
    pool = _pools.get(dbname)
    if pool is None:
        with _lock:
            pool = _pools.get(dbname)
            if pool is None:
                pool = ThreadedConnectionPool(
                    1,
                    _settings["maxconn"],
                    host=_settings["host"],
                    port=_settings["port"],
                    user=_settings["user"],
                    password=_settings["password"],
                    dbname=dbname,
                    options=_settings["options"],
                    connect_timeout=5,
                    application_name="ankle-breaker-api",
                )
                _pools[dbname] = pool
    return pool


@contextmanager
def get_db(dbname=None):
    """RealDictCursor를 돌려준다. 블록이 정상 종료되면 commit, 예외가 나면 rollback한다."""
    pool = _get_pool(dbname or _settings["default_db"])
    conn = pool.getconn()
    try:
        with conn.cursor(cursor_factory=RealDictCursor) as cur:
            yield cur
        conn.commit()
    except Exception:
        if not conn.closed:
            try:
                conn.rollback()
            except psycopg2.Error:
                pass
        raise
    finally:
        pool.putconn(conn, close=bool(conn.closed))


def close_all():
    with _lock:
        for pool in _pools.values():
            pool.closeall()
        _pools.clear()
