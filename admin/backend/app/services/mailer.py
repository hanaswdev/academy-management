import logging
import smtplib
import ssl
from email.message import EmailMessage

from flask import current_app

log = logging.getLogger(__name__)


def send_mail(to, subject, body):
    cfg = current_app.config
    if not (cfg["SMTP_USER"] and cfg["SMTP_PASSWORD"]):
        log.warning("SMTP is not configured; mail to %s was not sent (subject=%s)", to, subject)
        return False
    msg = EmailMessage()
    msg["From"] = cfg["SMTP_FROM"]
    msg["To"] = to
    msg["Subject"] = subject
    msg.set_content(body)
    with smtplib.SMTP_SSL(cfg["SMTP_HOST"], cfg["SMTP_PORT"], context=ssl.create_default_context(), timeout=15) as s:
        s.login(cfg["SMTP_USER"], cfg["SMTP_PASSWORD"])
        s.send_message(msg)
    return True


def send_password_reset(to, link):
    body = (
        "Academy Management 관리자 비밀번호 재설정 요청이 접수되었습니다.\n\n"
        f"아래 링크에서 30분 안에 새 비밀번호를 설정하세요.\n{link}\n\n"
        "본인이 요청하지 않았다면 이 메일을 무시하세요."
    )
    try:
        sent = send_mail(to, "[Academy Management] 비밀번호 재설정", body)
    except (smtplib.SMTPException, OSError):
        log.exception("Failed to send password reset mail to %s", to)
        return
    if not sent and current_app.debug:
        log.warning("[dev] password reset link for %s: %s", to, link)
