from routes.auth import bp as auth_bp
from routes.branches import bp as branches_bp
from routes.classes import bp as classes_bp
from routes.competition import bp as competition_bp
from routes.coach_shuttle import bp as coach_shuttle_bp
from routes.coach_facility import bp as coach_facility_bp
from routes.coach_schedule import bp as coach_schedule_bp
from routes.coach_students import bp as coach_students_bp
from routes.coach_emergency import bp as coach_emergency_bp
from routes.courts import bp as courts_bp
from routes.dashboard import bp as dashboard_bp
from routes.facility import bp as facility_bp
from routes.files import bp as files_bp
from routes.finance import bp as finance_bp
from routes.health import bp as health_bp
from routes.logs import bp as logs_bp
from routes.menu_admin import bp as menu_admin_bp
from routes.members import bp as members_bp
from routes.menus import bp as menus_bp
from routes.messages import bp as messages_bp
from routes.password import bp as password_bp
from routes.consent import bp as consent_bp
from routes.renewal import bp as renewal_bp
from routes.promotion import bp as promotion_bp
from routes.rental import bp as rental_bp
from routes.schedule import bp as schedule_bp
from routes.staff import bp as staff_bp
from routes.uniform import bp as uniform_bp
from routes.vehicle import bp as vehicle_bp


def register_routes(app):
    for bp in (health_bp, logs_bp, auth_bp, password_bp, consent_bp, renewal_bp, branches_bp, menus_bp, menu_admin_bp, staff_bp, files_bp, vehicle_bp, courts_bp, facility_bp, schedule_bp, finance_bp, promotion_bp, messages_bp, rental_bp, competition_bp, classes_bp, members_bp, uniform_bp, coach_shuttle_bp, coach_facility_bp, coach_schedule_bp, coach_students_bp, coach_emergency_bp, dashboard_bp):
        app.register_blueprint(bp)
