from datetime import timedelta

import click
from flask import current_app
from psycopg import sql
from sqlalchemy import delete, func, select
from werkzeug.security import generate_password_hash

from app.extensions import db
from app.models import AccessLog, AdminUser, MenuLog, PasswordResetToken, TokenBlocklist
from app.utils.validators import PASSWORD_RULE, utcnow, valid_password


def apply_migrations(echo=print):
    """Run database/*.sql files not yet recorded in schema_migrations, in order."""
    schema = current_app.config["ADMIN_SCHEMA"]
    files = sorted(current_app.config["DATABASE_DIR"].glob("[0-9][0-9]_*.sql"))
    raw = db.engine.raw_connection()
    try:
        with raw.cursor() as cur:
            cur.execute(sql.SQL("CREATE SCHEMA IF NOT EXISTS {}").format(sql.Identifier(schema)))
            cur.execute(sql.SQL("SET search_path TO {}").format(sql.Identifier(schema)))
            cur.execute(
                "CREATE TABLE IF NOT EXISTS schema_migrations ("
                "filename VARCHAR(255) PRIMARY KEY, applied_at TIMESTAMPTZ NOT NULL DEFAULT now())"
            )
            cur.execute("SELECT filename FROM schema_migrations")
            applied = {r[0] for r in cur.fetchall()}
        raw.commit()
        count = 0
        for path in files:
            if path.name in applied:
                continue
            with raw.cursor() as cur:
                cur.execute(sql.SQL("SET LOCAL search_path TO {}").format(sql.Identifier(schema)))
                cur.execute(path.read_text(encoding="utf-8"))
                cur.execute("INSERT INTO schema_migrations (filename) VALUES (%s)", (path.name,))
            raw.commit()
            echo(f"applied {path.name}")
            count += 1
        echo(f"done: {count} file(s) applied")
    except Exception:
        raw.rollback()
        raise
    finally:
        raw.close()


def purge(echo=print):
    cutoff = utcnow() - timedelta(days=current_app.config["LOG_RETENTION_DAYS"])
    now = utcnow()
    results = {
        "access_logs": db.session.execute(delete(AccessLog).where(AccessLog.occurred_at < cutoff)).rowcount,
        "menu_logs": db.session.execute(delete(MenuLog).where(MenuLog.accessed_at < cutoff)).rowcount,
        "token_blocklist": db.session.execute(delete(TokenBlocklist).where(TokenBlocklist.expires_at < now)).rowcount,
        "password_reset_tokens": db.session.execute(
            delete(PasswordResetToken).where(PasswordResetToken.expires_at < now - timedelta(days=1))
        ).rowcount,
    }
    db.session.commit()
    for k, v in results.items():
        echo(f"{k}: {v} row(s) deleted")
    return results


def register_cli(app):
    @app.cli.command("init-db")
    def init_db():
        """Apply pending database/*.sql files."""
        apply_migrations(click.echo)

    @app.cli.command("create-superadmin")
    @click.option("--reset-password", is_flag=True, help="Reset the password if the account already exists.")
    def create_superadmin(reset_password):
        """Create the superadmin from SUPERADMIN_EMAIL / SUPERADMIN_PASSWORD."""
        email = current_app.config["SUPERADMIN_EMAIL"].strip()
        password = current_app.config["SUPERADMIN_PASSWORD"]
        if not email or not password:
            raise click.ClickException("SUPERADMIN_EMAIL and SUPERADMIN_PASSWORD must be set in .env")
        if not valid_password(password):
            raise click.ClickException(f"SUPERADMIN_PASSWORD: {PASSWORD_RULE}")
        user = db.session.execute(select(AdminUser).where(func.lower(AdminUser.email) == email.lower())).scalar_one_or_none()
        if user and not reset_password:
            click.echo(f"already exists: {email} (use --reset-password to reset)")
            return
        if user:
            user.password_hash = generate_password_hash(password)
            user.password_changed_at = utcnow()
            msg = f"password reset: {email}"
        else:
            db.session.add(AdminUser(email=email, password_hash=generate_password_hash(password), name="슈퍼 관리자"))
            msg = f"created: {email}"
        db.session.commit()
        click.echo(msg)

    @app.cli.command("purge-logs")
    def purge_logs():
        """Delete logs older than LOG_RETENTION_DAYS and expired tokens."""
        purge(click.echo)
