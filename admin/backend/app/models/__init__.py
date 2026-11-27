"""ORM mappings for existing tables in the admin schema.

Tables are created only by `database/*.sql` (never `db.create_all()`).
"""

from sqlalchemy import BigInteger, Boolean, CHAR, DateTime, ForeignKey, Integer, String, Text, func
from sqlalchemy.dialects.postgresql import INET, JSONB
from sqlalchemy.orm import Mapped, mapped_column

from app.config import ADMIN_SCHEMA
from app.extensions import db

SCHEMA = {"schema": ADMIN_SCHEMA}


def _fk(table):
    return ForeignKey(f"{ADMIN_SCHEMA}.{table}.id")


def _ts(nullable=False, default=True):
    return mapped_column(DateTime(timezone=True), nullable=nullable, server_default=func.now() if default else None)


class AdminUser(db.Model):
    __tablename__ = "admin_users"
    __table_args__ = SCHEMA

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True)
    email: Mapped[str] = mapped_column(String(255))
    password_hash: Mapped[str] = mapped_column(String(255))
    name: Mapped[str] = mapped_column(String(50), server_default="")
    is_active: Mapped[bool] = mapped_column(Boolean, server_default="true")
    last_login_at = _ts(nullable=True, default=False)
    password_changed_at = _ts()
    created_at = _ts()
    updated_at = _ts()


class PasswordResetToken(db.Model):
    __tablename__ = "password_reset_tokens"
    __table_args__ = SCHEMA

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True)
    admin_user_id: Mapped[int] = mapped_column(BigInteger, _fk("admin_users"))
    token_hash: Mapped[str] = mapped_column(CHAR(64))
    expires_at = mapped_column(DateTime(timezone=True), nullable=False)
    used_at = _ts(nullable=True, default=False)
    created_at = _ts()


class TokenBlocklist(db.Model):
    __tablename__ = "token_blocklist"
    __table_args__ = SCHEMA

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True)
    jti: Mapped[str] = mapped_column(String(64))
    token_type: Mapped[str] = mapped_column(String(10))
    admin_user_id: Mapped[int | None] = mapped_column(BigInteger, _fk("admin_users"))
    expires_at = mapped_column(DateTime(timezone=True), nullable=False)
    created_at = _ts()


class Academy(db.Model):
    __tablename__ = "academies"
    __table_args__ = SCHEMA

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True)
    business_no: Mapped[str] = mapped_column(CHAR(10))
    name: Mapped[str] = mapped_column(String(100))
    slug: Mapped[str] = mapped_column(String(63))
    sport: Mapped[str | None] = mapped_column(String(50))
    emblem_path: Mapped[str | None] = mapped_column(String(255))
    photo_path: Mapped[str | None] = mapped_column(String(255))
    representative: Mapped[str] = mapped_column(String(50))
    phone: Mapped[str | None] = mapped_column(String(20))
    mobile: Mapped[str | None] = mapped_column(String(20))
    email: Mapped[str] = mapped_column(String(255))
    address: Mapped[str | None] = mapped_column(String(255))
    address_detail: Mapped[str | None] = mapped_column(String(255))
    homepage: Mapped[str | None] = mapped_column(String(255))
    status: Mapped[str] = mapped_column(String(10), server_default="active")
    solapi_api_key_enc: Mapped[str | None] = mapped_column(Text)
    solapi_api_secret_enc: Mapped[str | None] = mapped_column(Text)
    pg_info = mapped_column(JSONB)
    kakao_channel_profile_id: Mapped[str | None] = mapped_column(String(100))
    sms_sender_number: Mapped[str | None] = mapped_column(String(20))
    note: Mapped[str | None] = mapped_column(Text)
    api_key_prefix: Mapped[str | None] = mapped_column(String(16))
    api_key_hash: Mapped[str | None] = mapped_column(CHAR(64))
    api_key_issued_at = _ts(nullable=True, default=False)
    owner_password_hash: Mapped[str | None] = mapped_column(String(255))
    owner_password_changed_at = _ts(nullable=True, default=False)
    created_at = _ts()
    updated_at = _ts()


class Branch(db.Model):
    __tablename__ = "branches"
    __table_args__ = SCHEMA

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True)
    academy_id: Mapped[int] = mapped_column(BigInteger, _fk("academies"))
    name: Mapped[str] = mapped_column(String(100))
    address: Mapped[str] = mapped_column(String(255))
    address_detail: Mapped[str | None] = mapped_column(String(255))
    phone: Mapped[str | None] = mapped_column(String(20))
    manager: Mapped[str | None] = mapped_column(String(50))
    manager_email: Mapped[str | None] = mapped_column(String(255))
    manager_phone: Mapped[str | None] = mapped_column(String(20))
    business_hours: Mapped[str | None] = mapped_column(String(255))
    status: Mapped[str] = mapped_column(String(10), server_default="active")
    created_at = _ts()
    updated_at = _ts()


class AccessLog(db.Model):
    __tablename__ = "access_logs"
    __table_args__ = SCHEMA

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True)
    academy_id: Mapped[int] = mapped_column(BigInteger, _fk("academies"))
    user_id: Mapped[str] = mapped_column(String(100))
    event_type: Mapped[str] = mapped_column(String(10))
    occurred_at = mapped_column(DateTime(timezone=True), nullable=False)
    ip = mapped_column(INET)
    user_agent: Mapped[str | None] = mapped_column(Text)
    created_at = _ts()


class MenuLog(db.Model):
    __tablename__ = "menu_logs"
    __table_args__ = SCHEMA

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True)
    academy_id: Mapped[int] = mapped_column(BigInteger, _fk("academies"))
    user_id: Mapped[str] = mapped_column(String(100))
    menu_path: Mapped[str] = mapped_column(String(255))
    accessed_at = mapped_column(DateTime(timezone=True), nullable=False)
    duration_sec: Mapped[int | None] = mapped_column(Integer)
    created_at = _ts()


class Setting(db.Model):
    __tablename__ = "settings"
    __table_args__ = SCHEMA

    key: Mapped[str] = mapped_column(String(50), primary_key=True)
    value = mapped_column(JSONB, nullable=False)
    updated_at = _ts()
    updated_by: Mapped[int | None] = mapped_column(BigInteger, _fk("admin_users"))
