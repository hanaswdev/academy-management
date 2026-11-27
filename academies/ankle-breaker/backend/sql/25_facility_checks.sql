-- 시설 점검 체크 (22_FACILITY_INSPECTION.md). 항목・장소・빈도는 06(facility_check_items)
-- period_key: daily·as_needed 'YYYY-MM-DD'(체크한 날), weekly 'YYYY-Www'(ISO 주, 월~일), monthly 'YYYY-MM'
-- frequency: 체크할 때 항목의 빈도. 수시(as_needed)는 이력만 남으므로 주기마다 한 건 제한이 없다.
CREATE TABLE ankle_breaker.facility_checks (
    id              BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    branch_id       BIGINT       NOT NULL REFERENCES admin.branches (id),
    item_id         BIGINT       NOT NULL REFERENCES ankle_breaker.facility_check_items (id) ON DELETE CASCADE,
    frequency       VARCHAR(20)  NOT NULL CHECK (frequency IN ('daily', 'weekly', 'monthly', 'as_needed')),
    period_key      VARCHAR(10)  NOT NULL,
    check_date      DATE         NOT NULL,   -- 체크한 날(KST)
    result          VARCHAR(10)  NOT NULL DEFAULT 'ok' CHECK (result IN ('ok', 'issue')),
    note            VARCHAR(500),
    photo_file_id   BIGINT       REFERENCES ankle_breaker.files (id) ON DELETE SET NULL,
    cost            INTEGER      CHECK (cost > 0),            -- "주문" 항목: 지출 등록(28, 소모품)
    cost_method     VARCHAR(10)  CHECK (cost_method IN ('toss', 'transfer', 'card', 'cash')),
    checked_by      BIGINT       REFERENCES ankle_breaker.staff (id) ON DELETE SET NULL,
    checked_at      TIMESTAMPTZ  NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX facility_checks_period_uq ON ankle_breaker.facility_checks (item_id, period_key)
    WHERE frequency <> 'as_needed';
CREATE INDEX facility_checks_branch_idx ON ankle_breaker.facility_checks (branch_id, period_key);
CREATE INDEX facility_checks_date_idx ON ankle_breaker.facility_checks (branch_id, check_date);
