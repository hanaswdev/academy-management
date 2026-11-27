import click
import psycopg2

from config import STAFF_ROLES
from handler.db_handler import get_db
from services.academy_service import get_academy
from services.auth_service import hash_password
from services.migration_service import apply_pending
from utils.validators import is_valid_email, normalize_email, password_policy_error


def register(app):
    @app.cli.command("init-db")
    def init_db():
        """sql/*.sql 중 아직 적용하지 않은 파일을 순번대로 실행한다."""
        apply_pending(click.echo)
        # 자동 등록 거래(28)를 원천 기록과 맞춘다. 여러 번 돌려도 같다.
        from services.finance_service import backfill_sources

        backfill_sources()

    @app.cli.command("messages-tick")
    def messages_tick():
        """예약 발송・발송 결과 받기 (systemd timer가 매분 부른다, 26_MESSAGE_HISTORY.md)."""
        from services.message_service import tick

        try:
            result = tick()
        except Exception as exc:  # noqa: BLE001 — 타이머가 계속 돌도록 실패는 기록만
            click.echo(f"messages-tick failed: {exc.__class__.__name__}: {exc}")
            return
        if any(result.values()):
            click.echo(f"messages-tick {result}")

    @app.cli.command("classes-extend")
    def classes_extend():
        """수업시간표 배치의 날짜별 수업을 6개월 앞까지 만든다 (systemd timer가 매일 부른다, 17_CLASS_SCHEDULE.md)."""
        from services.class_schedule_service import extend

        try:
            n = extend()
        except Exception as exc:  # noqa: BLE001 — 타이머가 계속 돌도록 실패는 기록만
            click.echo(f"classes-extend failed: {exc.__class__.__name__}: {exc}")
            return
        click.echo(f"classes-extend created {n} sessions")
        try:
            from services.enrollment_service import expire_carryovers

            click.echo(f"classes-extend expired {expire_carryovers()} carryovers")
        except Exception as exc:  # noqa: BLE001
            click.echo(f"expire-carryovers failed: {exc.__class__.__name__}: {exc}")

    @app.cli.command("create-staff")
    @click.option("--email", required=True)
    @click.option("--name", required=True)
    @click.option("--role", type=click.Choice(STAFF_ROLES), default="developer", show_default=True,
                  help="owner는 학원 이메일(admin.academies.email)일 때만. 원장은 학원 이메일로 처음 로그인하면 자동으로 만들어진다")
    @click.option("--branch-id", "branch_ids", type=int, multiple=True, help="소속 지점(admin.branches.id). 첫 번째가 주 소속")
    @click.password_option()
    def create_staff(email, name, role, branch_ids, password):
        """로그인 가능한 스태프 계정을 만든다 (개발자 계정 등). 원장은 학원 이메일로 처음 로그인하면 자동으로 만들어진다."""
        email = normalize_email(email)
        if not is_valid_email(email):
            raise click.BadParameter("이메일 형식이 올바르지 않습니다.", param_hint="--email")
        if message := password_policy_error(password):
            raise click.BadParameter(message, param_hint="--password")
        academy = get_academy()
        if role == "owner":
            with get_db() as cur:
                cur.execute("SELECT lower(email) AS email FROM admin.academies WHERE id = %s", (academy["id"],))
                if cur.fetchone()["email"] != email:
                    raise click.BadParameter("원장은 학원 이메일(admin.academies.email)로만 만들 수 있습니다.", param_hint="--role")
        try:
            with get_db() as cur:
                if branch_ids:
                    cur.execute(
                        "SELECT id FROM admin.branches WHERE academy_id = %s AND id = ANY(%s)",
                        (academy["id"], list(branch_ids)),
                    )
                    missing = set(branch_ids) - {r["id"] for r in cur.fetchall()}
                    if missing:
                        raise click.BadParameter(f"학원에 없는 지점입니다: {sorted(missing)}", param_hint="--branch-id")
                cur.execute(
                    """
                    INSERT INTO ankle_breaker.staff (name, email, password_hash, role)
                    VALUES (%s, %s, %s, %s) RETURNING id
                    """,
                    (name.strip(), email, hash_password(password), role),
                )
                staff_id = cur.fetchone()["id"]
                for i, branch_id in enumerate(dict.fromkeys(branch_ids)):
                    cur.execute(
                        "INSERT INTO ankle_breaker.staff_branches (staff_id, branch_id, is_primary) VALUES (%s, %s, %s)",
                        (staff_id, branch_id, i == 0),
                    )
        except psycopg2.errors.UniqueViolation:
            raise click.ClickException("이미 등록된 이메일입니다.")
        click.echo(f"created staff id={staff_id} role={role}")

    @app.cli.command("reset-staff-password")
    @click.option("--email", required=True)
    @click.password_option()
    def reset_staff_password(email, password):
        """스태프 비밀번호를 다시 설정한다 (bcrypt → werkzeug 해시 교체 등). 기존 토큰은 모두 무효가 된다."""
        email = normalize_email(email)
        if message := password_policy_error(password):
            raise click.BadParameter(message, param_hint="--password")
        with get_db() as cur:
            cur.execute(
                """
                UPDATE ankle_breaker.staff
                   SET password_hash = %s, password_changed_at = now()
                 WHERE lower(email) = %s
                RETURNING id
                """,
                (hash_password(password), email),
            )
            row = cur.fetchone()
        if not row:
            raise click.ClickException("등록되지 않은 이메일입니다.")
        click.echo(f"password reset for staff id={row['id']}")

    @app.cli.command("init-head-branch")
    def init_head_branch():
        """본점용 admin.branches 행을 admin 지점 등록 API로 한 번 만든다 (01_BRANCH.md 본점 처리)."""
        from services.branch_service import ensure_head_branch, get_head_branch_id

        before = get_head_branch_id()
        head_id = ensure_head_branch(get_academy()["id"])
        click.echo(f"head branch id={head_id}" + (" (already set)" if before else " (created)"))
