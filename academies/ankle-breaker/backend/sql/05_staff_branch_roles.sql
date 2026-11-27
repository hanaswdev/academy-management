-- 스태프 (03_STAFF.md): 지점별 역할, 표시 색상, branch_manager 역할, 비밀번호 설정・재설정 토큰
-- staff.role은 "대표 역할"(원장 판단 등)로만 쓰고, 지점마다의 역할은 staff_branches.role에 둔다.

ALTER TABLE ankle_breaker.staff ADD COLUMN color VARCHAR(7);

ALTER TABLE ankle_breaker.staff DROP CONSTRAINT staff_role_ck;
ALTER TABLE ankle_breaker.staff ADD CONSTRAINT staff_role_ck
    CHECK (role IN ('owner', 'branch_manager', 'manager', 'coach', 'staff'));

ALTER TABLE ankle_breaker.staff_branches ADD COLUMN role VARCHAR(20) NOT NULL DEFAULT 'staff';
ALTER TABLE ankle_breaker.staff_branches ADD CONSTRAINT staff_branches_role_ck
    CHECK (role IN ('branch_manager', 'manager', 'coach', 'staff'));

-- 비밀번호 설정(스태프 등록 시, 24시간)・재설정(30분) 링크 토큰. DB에는 SHA-256 해시만 둔다. 한 번만 쓴다.
CREATE TABLE ankle_breaker.password_tokens (
    id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    staff_id    BIGINT       NOT NULL REFERENCES ankle_breaker.staff (id) ON DELETE CASCADE,
    token_hash  CHAR(64)     NOT NULL UNIQUE,
    purpose     VARCHAR(10)  NOT NULL CHECK (purpose IN ('setup', 'reset')),
    expires_at  TIMESTAMPTZ  NOT NULL,
    used_at     TIMESTAMPTZ,
    created_at  TIMESTAMPTZ  NOT NULL DEFAULT now()
);

CREATE INDEX password_tokens_staff_idx ON ankle_breaker.password_tokens (staff_id);
