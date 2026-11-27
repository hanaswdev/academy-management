-- 학원 설정 (1행만). head_branch_id: ankle-breaker가 만든 본점용 admin.branches 행 (01_BRANCH.md 본점 처리)

CREATE TABLE ankle_breaker.academy_settings (
    id              SMALLINT    PRIMARY KEY DEFAULT 1,
    head_branch_id  BIGINT      REFERENCES admin.branches (id),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT academy_settings_single_row_ck CHECK (id = 1)
);

INSERT INTO ankle_breaker.academy_settings (id) VALUES (1);

CREATE TRIGGER academy_settings_updated_at BEFORE UPDATE ON ankle_breaker.academy_settings
    FOR EACH ROW EXECUTE FUNCTION ankle_breaker.set_updated_at();
