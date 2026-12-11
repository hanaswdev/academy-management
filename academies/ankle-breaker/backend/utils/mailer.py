"""메일 발송 (Gmail SMTP, ANKLE-BREAKER.md §3.3).

SMTP_USER/SMTP_PASSWORD가 비어 있으면 보내지 않고 False를 돌려준다(요청은 실패시키지 않는다).
로그에는 받는 주소(일부 가림)만 남기고 본문(링크・토큰)은 남기지 않는다.
"""
import logging
import os
import smtplib
import ssl
from email.message import EmailMessage
from email.utils import formataddr, parseaddr

from config import Config

logger = logging.getLogger(__name__)

SENDER_NAME = "앵클브레이커"


def mask_email(email):
    """ab***@example.com 꼴. 화면・로그에 주소 전체를 드러내지 않을 때 쓴다."""
    if not email or "@" not in email:
        return ""
    local, domain = email.split("@", 1)
    keep = local[:2] if len(local) > 2 else local[:1]
    return f"{keep}***@{domain}"


def is_configured():
    return bool(Config.SMTP_USER and Config.SMTP_PASSWORD)


def _from_header():
    """SMTP_FROM은 주소만("a@b.com") 또는 이름과 주소("이름 <a@b.com>") 둘 다 받는다.
    이름이 없으면 SENDER_NAME을 붙인다. 이름이 한글이어도 formataddr가 인코딩한다."""
    name, addr = parseaddr(os.getenv("SMTP_FROM") or Config.SMTP_USER or "")
    if not addr:
        addr = Config.SMTP_USER
    return formataddr((name or SENDER_NAME, addr))


def send_mail(to, subject, text, html=None):
    """보냈으면 True. 설정이 없거나 실패하면 False (예외를 던지지 않는다)."""
    if not is_configured():
        logger.warning("SMTP not configured; mail to %s skipped (%s)", mask_email(to), subject)
        return False
    try:
        msg = EmailMessage()
        msg["Subject"] = subject
        msg["From"] = _from_header()
        msg["To"] = to
        msg.set_content(text)
        if html:
            msg.add_alternative(html, subtype="html")
        if Config.SMTP_PORT == 465:
            with smtplib.SMTP_SSL(Config.SMTP_HOST, Config.SMTP_PORT, context=ssl.create_default_context(), timeout=15) as s:
                s.login(Config.SMTP_USER, Config.SMTP_PASSWORD)
                s.send_message(msg)
        else:
            with smtplib.SMTP(Config.SMTP_HOST, Config.SMTP_PORT, timeout=15) as s:
                s.starttls(context=ssl.create_default_context())
                s.login(Config.SMTP_USER, Config.SMTP_PASSWORD)
                s.send_message(msg)
    except (smtplib.SMTPException, OSError, ValueError) as e:
        logger.error("mail to %s failed: %s", mask_email(to), type(e).__name__)
        return False
    logger.info("mail sent to %s (%s)", mask_email(to), subject)
    return True
