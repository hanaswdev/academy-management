import logging

from flask import Flask, g, request
from flask_cors import CORS
from werkzeug.middleware.proxy_fix import ProxyFix

import cli
from config import Config
from handler import db_handler, jwt_handler
from handler.response_handler import ApiError, register_error_handlers
from routes import register_routes


def _parse_branch_header():
    raw = request.headers.get("X-Branch-Id", "").strip()
    if not raw:
        return None
    if not raw.isdigit():
        raise ApiError(400, "VALIDATION_ERROR", "X-Branch-Id 헤더가 올바르지 않습니다.")
    return int(raw)


def create_app(config=Config):
    app = Flask(__name__)
    app.config.from_object(config)
    app.json.ensure_ascii = False
    if not app.config["JWT_SECRET_KEY"]:
        raise RuntimeError("JWT_SECRET_KEY is not set")
    if app.config["JWT_ALGORITHM"] not in ("HS256", "HS384", "HS512"):
        raise RuntimeError("JWT_ALGORITHM must be HS256, HS384 or HS512")

    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")
    app.wsgi_app = ProxyFix(app.wsgi_app, x_for=1, x_proto=1, x_host=1)

    if app.config["CORS_ORIGINS"]:
        CORS(
            app,
            resources={r"/api/*": {"origins": app.config["CORS_ORIGINS"]}},
            allow_headers=["Authorization", "Content-Type", "X-Branch-Id"],
        )

    db_handler.init_app(app)
    jwt_handler.init_app(app)
    register_error_handlers(app)
    register_routes(app)
    cli.register(app)

    @app.before_request
    def _branch_context():
        g.requested_branch_id = _parse_branch_header()

    return app


app = create_app()
