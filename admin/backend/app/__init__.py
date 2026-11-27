import logging
from datetime import timezone

from flask import Flask, send_from_directory
from sqlalchemy import exists, select

from app.config import Config
from app.errors import error_response, register_error_handlers
from app.extensions import db, jwt


def create_app(config_class=Config):
    app = Flask(__name__)
    app.config.from_object(config_class)
    if not app.config.get("JWT_SECRET_KEY"):
        raise RuntimeError("JWT_SECRET_KEY is not configured")
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")

    db.init_app(app)
    jwt.init_app(app)
    _register_jwt_callbacks()
    register_error_handlers(app)

    from app.api import register_blueprints

    register_blueprints(app)

    from app.cli import register_cli

    register_cli(app)

    @app.get("/uploads/<path:filename>")
    def uploads(filename):
        return send_from_directory(app.config["UPLOAD_DIR"], filename, max_age=3600)

    return app


def _register_jwt_callbacks():
    from app.models import AdminUser, TokenBlocklist

    @jwt.user_lookup_loader
    def _load_user(_header, payload):
        return db.session.get(AdminUser, int(payload["sub"]))

    @jwt.token_in_blocklist_loader
    def _is_revoked(_header, payload):
        if db.session.execute(select(exists().where(TokenBlocklist.jti == payload["jti"]))).scalar_one():
            return True
        user = db.session.get(AdminUser, int(payload["sub"]))
        if not user or not user.is_active:
            return True
        changed = int(user.password_changed_at.astimezone(timezone.utc).timestamp())
        return payload["iat"] < changed

    @jwt.expired_token_loader
    def _expired(_header, _payload):
        return error_response(401, "TOKEN_EXPIRED", "토큰이 만료되었습니다.")

    @jwt.invalid_token_loader
    def _invalid(_reason):
        return error_response(401, "UNAUTHORIZED", "인증 정보가 올바르지 않습니다.")

    @jwt.unauthorized_loader
    def _missing(_reason):
        return error_response(401, "UNAUTHORIZED", "로그인이 필요합니다.")

    @jwt.revoked_token_loader
    def _revoked(_header, _payload):
        return error_response(401, "UNAUTHORIZED", "세션이 만료되었습니다. 다시 로그인하세요.")

    @jwt.user_lookup_error_loader
    def _user_missing(_header, _payload):
        return error_response(401, "UNAUTHORIZED", "로그인이 필요합니다.")
