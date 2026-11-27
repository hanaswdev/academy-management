-- 수입・지출 공통 모듈 (28_FINANCE.md, 00_COMMON.md §6.1)
-- 카테고리는 학원 공통. code가 있는 카테고리는 다른 기능이 자동 등록에 쓰는 기본 카테고리라 지울 수 없다(이름은 바꿀 수 있음).

CREATE TABLE ankle_breaker.finance_categories (
    id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    type        VARCHAR(10)  NOT NULL CHECK (type IN ('income', 'expense')),
    code        VARCHAR(40)  UNIQUE,
    name        VARCHAR(50)  NOT NULL,
    is_private  BOOLEAN      NOT NULL DEFAULT false,   -- 원장(・개발자)만 본다
    sort_order  INTEGER      NOT NULL,
    is_active   BOOLEAN      NOT NULL DEFAULT true,
    created_at  TIMESTAMPTZ  NOT NULL DEFAULT now(),
    updated_at  TIMESTAMPTZ  NOT NULL DEFAULT now(),
    UNIQUE (type, name)
);

CREATE TRIGGER finance_categories_updated_at BEFORE UPDATE ON ankle_breaker.finance_categories
    FOR EACH ROW EXECUTE FUNCTION ankle_breaker.set_updated_at();

INSERT INTO ankle_breaker.finance_categories (type, code, name, is_private, sort_order) VALUES
    ('income', 'tuition', '수강료', false, 1),
    ('income', 'rental', '대관료', false, 2),
    ('income', 'competition_fee', '대회 참가비', false, 3),
    ('income', 'uniform_sale', '유니폼 판매', false, 4),
    ('income', 'income_etc', '기타 수입', false, 5),
    ('expense', 'rent', '임대료', false, 1),
    ('expense', 'utilities', '공과금(전기・수도・가스)', false, 2),
    ('expense', 'payroll', '인건비', true, 3),
    ('expense', 'coach_fee', '강사료', true, 4),
    ('expense', 'promo_banner', '홍보-현수막', false, 5),
    ('expense', 'promo_brochure', '홍보-전단지', false, 6),
    ('expense', 'promo_online', '홍보-온라인', false, 7),
    ('expense', 'vehicle_insurance', '차량 보험', false, 8),
    ('expense', 'vehicle_maintenance', '차량 정비', false, 9),
    ('expense', 'vehicle_fuel', '차량 유류비', false, 10),
    ('expense', 'uniform_purchase', '유니폼 매입', false, 11),
    ('expense', 'supplies', '소모품', false, 12),
    ('expense', 'equipment', '장비 구입', false, 13),
    ('expense', 'pg_fee', '수수료(PG 등)', false, 14),
    ('expense', 'tuition_refund', '수강료 환불', false, 15),
    ('expense', 'competition_fee_payment', '대회 참가비 납부', false, 16),
    ('expense', 'expense_etc', '기타 지출', false, 17);

CREATE TABLE ankle_breaker.finance_transactions (
    id              BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    branch_id       BIGINT       NOT NULL REFERENCES admin.branches (id),
    tx_date         DATE         NOT NULL,
    type            VARCHAR(10)  NOT NULL CHECK (type IN ('income', 'expense')),
    category_id     BIGINT       NOT NULL REFERENCES ankle_breaker.finance_categories (id),
    description     VARCHAR(200) NOT NULL,
    amount          BIGINT       NOT NULL CHECK (amount > 0),
    method          VARCHAR(10)  CHECK (method IN ('toss', 'transfer', 'card', 'cash')),  -- 자동 등록은 모를 수 있음
    counterparty    VARCHAR(100),
    -- 자동 등록: 원천 기록. (source_type, source_id)마다 한 행. 수동 등록은 NULL
    source_type     VARCHAR(40),
    source_id       BIGINT,
    payment_id      BIGINT,                              -- payments (결제 기능을 만들 때 FK)
    refund_of_id    BIGINT       REFERENCES ankle_breaker.finance_transactions (id),
    status          VARCHAR(10)  NOT NULL DEFAULT 'completed' CHECK (status IN ('completed', 'cancelled')),
    file_id         BIGINT       REFERENCES ankle_breaker.files (id),
    memo            TEXT,
    created_by      BIGINT       REFERENCES ankle_breaker.staff (id) ON DELETE SET NULL,
    updated_by      BIGINT       REFERENCES ankle_breaker.staff (id) ON DELETE SET NULL,
    cancelled_at    TIMESTAMPTZ,
    cancelled_by    BIGINT       REFERENCES ankle_breaker.staff (id) ON DELETE SET NULL,
    created_at      TIMESTAMPTZ  NOT NULL DEFAULT now(),
    updated_at      TIMESTAMPTZ  NOT NULL DEFAULT now(),
    CHECK ((source_type IS NULL) = (source_id IS NULL))
);

CREATE INDEX finance_transactions_branch_idx ON ankle_breaker.finance_transactions (branch_id, tx_date);
CREATE INDEX finance_transactions_category_idx ON ankle_breaker.finance_transactions (category_id);
CREATE UNIQUE INDEX finance_transactions_source_uq ON ankle_breaker.finance_transactions (source_type, source_id)
    WHERE source_type IS NOT NULL;
CREATE TRIGGER finance_transactions_updated_at BEFORE UPDATE ON ankle_breaker.finance_transactions
    FOR EACH ROW EXECUTE FUNCTION ankle_breaker.set_updated_at();
