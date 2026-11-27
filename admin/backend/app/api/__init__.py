from app.api import academies, auth, branches, logs, service, service_branches, settings


def register_blueprints(app):
    for module in (auth, academies, branches, logs, settings, service, service_branches):
        app.register_blueprint(module.bp)
