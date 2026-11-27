-- 할인 재구성 (2026-11-27 결정, 14_CLASS_DISCOUNTS.md・15_CLASS_PRICING.md)
-- - 그룹 세션 할인은 이름 붙은 레코드(discount_tables: "A그룹 세션 할인" …)마다 구간표를 가진다. 가격표가 레코드를 고른다.
-- - 개인 수업 세션 할인은 가격 화면에서 코치 × 수업 인원(1:1 …)마다 구간을 둔다.

CREATE TABLE ankle_breaker.discount_tables (
    id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    branch_id   BIGINT       NOT NULL REFERENCES admin.branches (id),
    name        VARCHAR(50)  NOT NULL,
    sort_order  INTEGER      NOT NULL DEFAULT 0,
    is_active   BOOLEAN      NOT NULL DEFAULT true,
    created_at  TIMESTAMPTZ  NOT NULL DEFAULT now(),
    updated_at  TIMESTAMPTZ  NOT NULL DEFAULT now(),
    UNIQUE (branch_id, name)
);
CREATE TRIGGER discount_tables_updated_at BEFORE UPDATE ON ankle_breaker.discount_tables
    FOR EACH ROW EXECUTE FUNCTION ankle_breaker.set_updated_at();

ALTER TABLE ankle_breaker.session_discount_tiers
    ADD COLUMN table_id BIGINT REFERENCES ankle_breaker.discount_tables (id) ON DELETE CASCADE,
    ADD COLUMN students_per_coach SMALLINT CHECK (students_per_coach IN (1, 2, 3, 5, 10));

-- 지금 있는 그룹 구간표 → 지점마다 "A그룹 세션 할인"
INSERT INTO ankle_breaker.discount_tables (branch_id, name, sort_order)
SELECT DISTINCT branch_id, 'A그룹 세션 할인', 1 FROM ankle_breaker.session_discount_tiers WHERE class_kind = 'group'
ON CONFLICT (branch_id, name) DO NOTHING;
UPDATE ankle_breaker.session_discount_tiers t SET table_id = d.id
  FROM ankle_breaker.discount_tables d
 WHERE t.class_kind = 'group' AND d.branch_id = t.branch_id AND d.name = 'A그룹 세션 할인';
-- 개인 구간은 코치 × 인원으로 바뀐다. 이전 코치 전체 구간은 1:1로 옮긴다.
UPDATE ankle_breaker.session_discount_tiers SET students_per_coach = 1 WHERE class_kind = 'private';

ALTER TABLE ankle_breaker.session_discount_tiers DROP CONSTRAINT session_discount_tiers_check1;
ALTER TABLE ankle_breaker.session_discount_tiers ADD CONSTRAINT session_discount_tiers_kind_ck CHECK (
    (class_kind = 'group' AND table_id IS NOT NULL AND coach_id IS NULL AND students_per_coach IS NULL)
 OR (class_kind = 'private' AND table_id IS NULL AND coach_id IS NOT NULL AND students_per_coach IS NOT NULL AND prepay_rate IS NULL)
);
DROP INDEX ankle_breaker.session_discount_tiers_branch_idx;
CREATE INDEX session_discount_tiers_table_idx ON ankle_breaker.session_discount_tiers (table_id, min_sessions);
CREATE INDEX session_discount_tiers_private_idx ON ankle_breaker.session_discount_tiers (branch_id, coach_id, students_per_coach, min_sessions);

-- 가격표가 고르는 할인 레코드(NULL = 할인 없음). 기존 가격표는 A그룹 세션 할인.
ALTER TABLE ankle_breaker.group_price_plans
    ADD COLUMN discount_table_id BIGINT REFERENCES ankle_breaker.discount_tables (id);
UPDATE ankle_breaker.group_price_plans p SET discount_table_id = d.id
  FROM ankle_breaker.discount_tables d
 WHERE d.branch_id = p.branch_id AND d.name = 'A그룹 세션 할인';
