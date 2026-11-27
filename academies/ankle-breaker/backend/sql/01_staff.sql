-- 스태프(서비스 사용자). role: owner(원장) / manager(운영자) / coach(코치) / staff(일반 스태프)
-- password_hash가 NULL이면 로그인할 수 없다.

CREATE TABLE ankle_breaker.staff (
    id                   BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name                 VARCHAR(50)  NOT NULL,
    nickname             VARCHAR(50),
    email                VARCHAR(255) NOT NULL,
    password_hash        VARCHAR(255),
    phone                VARCHAR(20),
    role                 VARCHAR(20)  NOT NULL DEFAULT 'staff',
    profile_image_path   VARCHAR(255),
    is_active            BOOLEAN      NOT NULL DEFAULT true,
    last_login_at        TIMESTAMPTZ,
    password_changed_at  TIMESTAMPTZ,
    created_at           TIMESTAMPTZ  NOT NULL DEFAULT now(),
    updated_at           TIMESTAMPTZ  NOT NULL DEFAULT now(),
    CONSTRAINT staff_role_ck CHECK (role IN ('owner', 'manager', 'coach', 'staff'))
);

CREATE UNIQUE INDEX staff_email_uq ON ankle_breaker.staff (lower(email));
CREATE INDEX staff_role_idx ON ankle_breaker.staff (role);

CREATE TRIGGER staff_updated_at BEFORE UPDATE ON ankle_breaker.staff
    FOR EACH ROW EXECUTE FUNCTION ankle_breaker.set_updated_at();
