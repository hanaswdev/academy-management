-- 렌탈: 가격표・이용수칙 (09_RENTAL_MANAGEMENT.md), 예약현황 (10_RENTAL_RESERVATIONS.md). 모두 지점별.

CREATE TABLE ankle_breaker.rental_settings (
    branch_id               BIGINT        PRIMARY KEY REFERENCES admin.branches (id),
    deposit_rate            NUMERIC(5,2)  NOT NULL DEFAULT 50 CHECK (deposit_rate BETWEEN 0 AND 100),
    inquiry_phone           VARCHAR(20),
    bank_account            VARCHAR(200),             -- 예약금・잔금 입금 계좌(메시지 #{입금계좌})
    deposit_overdue_hours   INTEGER       NOT NULL DEFAULT 24 CHECK (deposit_overdue_hours > 0),
    updated_at              TIMESTAMPTZ   NOT NULL DEFAULT now()
);
CREATE TRIGGER rental_settings_updated_at BEFORE UPDATE ON ankle_breaker.rental_settings
    FOR EACH ROW EXECUTE FUNCTION ankle_breaker.set_updated_at();

-- 가격은 적용 시작일을 가진다. 가격을 바꿀 때는 새 행을 더해 이미 받은 예약 금액이 바뀌지 않게 한다.
CREATE TABLE ankle_breaker.rental_prices (
    id              BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    branch_id       BIGINT        NOT NULL REFERENCES admin.branches (id),
    court_id        BIGINT        NOT NULL REFERENCES ankle_breaker.courts (id),
    purpose         VARCHAR(10)   NOT NULL CHECK (purpose IN ('game', 'filming')),
    hours           NUMERIC(4,1)  NOT NULL CHECK (hours > 0 AND hours <= 24),
    price           INTEGER       NOT NULL CHECK (price >= 0),
    unit            VARCHAR(10)   NOT NULL CHECK (unit IN ('court', 'person')),
    note            VARCHAR(255),
    effective_from  DATE          NOT NULL,
    is_active       BOOLEAN       NOT NULL DEFAULT true,
    created_at      TIMESTAMPTZ   NOT NULL DEFAULT now(),
    updated_at      TIMESTAMPTZ   NOT NULL DEFAULT now(),
    UNIQUE (court_id, purpose, hours, effective_from)
);
CREATE INDEX rental_prices_branch_idx ON ankle_breaker.rental_prices (branch_id);
CREATE TRIGGER rental_prices_updated_at BEFORE UPDATE ON ankle_breaker.rental_prices
    FOR EACH ROW EXECUTE FUNCTION ankle_breaker.set_updated_at();

CREATE TABLE ankle_breaker.rental_available_hours (
    id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    branch_id   BIGINT    NOT NULL REFERENCES admin.branches (id),
    weekday     SMALLINT  NOT NULL CHECK (weekday BETWEEN 1 AND 7),   -- 1 월 ~ 7 일
    start_time  TIME      NOT NULL,
    end_time    TIME      NOT NULL,
    CHECK (end_time > start_time)
);
CREATE INDEX rental_available_hours_branch_idx ON ankle_breaker.rental_available_hours (branch_id, weekday);

CREATE TABLE ankle_breaker.rental_notices (
    id           BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    branch_id    BIGINT        NOT NULL REFERENCES admin.branches (id),
    notice_type  VARCHAR(10)   NOT NULL CHECK (notice_type IN ('rule', 'procedure')),
    content      VARCHAR(255)  NOT NULL,
    sort_order   INTEGER       NOT NULL,
    is_active    BOOLEAN       NOT NULL DEFAULT true,
    created_at   TIMESTAMPTZ   NOT NULL DEFAULT now(),
    updated_at   TIMESTAMPTZ   NOT NULL DEFAULT now()
);
CREATE INDEX rental_notices_branch_idx ON ankle_breaker.rental_notices (branch_id, notice_type, sort_order);
CREATE TRIGGER rental_notices_updated_at BEFORE UPDATE ON ankle_breaker.rental_notices
    FOR EACH ROW EXECUTE FUNCTION ankle_breaker.set_updated_at();

-- 예약자는 회원(19)이 생기기 전까지 이름・연락처를 직접 적는다(member_id는 나중에 잇는다).
-- 결제는 지금 오프라인만(관리자가 입금 확인). 온라인(토스)은 결제 기능을 만들 때 더한다.
CREATE TABLE ankle_breaker.rental_reservations (
    id                      BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    branch_id               BIGINT        NOT NULL REFERENCES admin.branches (id),
    member_id               BIGINT,
    reservee_name           VARCHAR(50)   NOT NULL,
    reservee_phone          VARCHAR(20)   NOT NULL,
    court_id                BIGINT        NOT NULL REFERENCES ankle_breaker.courts (id),
    purpose                 VARCHAR(10)   NOT NULL CHECK (purpose IN ('game', 'filming')),
    rental_price_id         BIGINT        REFERENCES ankle_breaker.rental_prices (id),
    rental_date             DATE          NOT NULL,
    start_time              TIME          NOT NULL,
    end_time                TIME          NOT NULL,
    hours                   NUMERIC(4,1)  NOT NULL,
    headcount               INTEGER       CHECK (headcount > 0),
    unit                    VARCHAR(10)   NOT NULL CHECK (unit IN ('court', 'person')),
    unit_price              INTEGER       NOT NULL CHECK (unit_price >= 0),
    base_amount             INTEGER       NOT NULL CHECK (base_amount >= 0),
    adjust_amount           INTEGER       NOT NULL DEFAULT 0,
    adjust_reason           VARCHAR(255),
    total_amount            INTEGER       NOT NULL CHECK (total_amount >= 0),
    deposit_amount          INTEGER       NOT NULL CHECK (deposit_amount >= 0),
    balance_amount          INTEGER       NOT NULL CHECK (balance_amount >= 0),
    deposit_method          VARCHAR(10)   NOT NULL DEFAULT 'offline' CHECK (deposit_method IN ('online', 'offline')),
    balance_method          VARCHAR(10)   NOT NULL DEFAULT 'offline' CHECK (balance_method IN ('online', 'offline')),
    deposit_paid_on         DATE,
    deposit_paid_method     VARCHAR(10)   CHECK (deposit_paid_method IN ('toss', 'transfer', 'card', 'cash')),
    balance_paid_on         DATE,
    balance_paid_method     VARCHAR(10)   CHECK (balance_paid_method IN ('toss', 'transfer', 'card', 'cash')),
    status                  VARCHAR(10)   NOT NULL DEFAULT 'pending'
        CHECK (status IN ('pending', 'confirmed', 'completed', 'cancelled')),
    cancelled_by            VARCHAR(10)   CHECK (cancelled_by IN ('customer', 'academy')),
    cancelled_reason        VARCHAR(255),
    cancelled_at            TIMESTAMPTZ,
    refund_amount           INTEGER       NOT NULL DEFAULT 0 CHECK (refund_amount >= 0),
    refunded_on             DATE,
    refund_method           VARCHAR(10)   CHECK (refund_method IN ('toss', 'transfer', 'card', 'cash')),
    note                    VARCHAR(500),
    created_by              BIGINT        REFERENCES ankle_breaker.staff (id) ON DELETE SET NULL,
    created_at              TIMESTAMPTZ   NOT NULL DEFAULT now(),
    updated_at              TIMESTAMPTZ   NOT NULL DEFAULT now(),
    CHECK (end_time > start_time),
    CHECK (total_amount = deposit_amount + balance_amount)
);
CREATE INDEX rental_reservations_branch_idx ON ankle_breaker.rental_reservations (branch_id, rental_date);
CREATE INDEX rental_reservations_court_idx ON ankle_breaker.rental_reservations (court_id, rental_date);
CREATE TRIGGER rental_reservations_updated_at BEFORE UPDATE ON ankle_breaker.rental_reservations
    FOR EACH ROW EXECUTE FUNCTION ankle_breaker.set_updated_at();

-- 수입・지출: 환불 카테고리 (28)
INSERT INTO ankle_breaker.finance_categories (type, code, name, sort_order)
VALUES ('expense', 'rental_refund', '대관료 환불', 16)
ON CONFLICT (code) DO NOTHING;

-- 메시지: 토스 전 계좌 입금 안내 (27, 2026-11-26 결정). 결제 링크가 없어 바로 검수받을 수 있다.
INSERT INTO ankle_breaker.message_templates (trigger_code, title, channel, feature, description, variables, sort_order) VALUES
    ('RENTAL_DEPOSIT_GUIDE', '대관 예약금 계좌 입금 안내', 'ata', '10 렌탈', '오프라인 예약 저장 시', '{예약자,일시,코트,총액,예약금,입금계좌,이용규칙,대관절차}', 13),
    ('RENTAL_BALANCE_GUIDE', '대관 잔금 안내(계좌・현장)', 'ata', '10 렌탈', '이용 1시간 전(예약 발송, 오프라인 잔금)', '{예약자,일시,코트,잔금,입금계좌}', 15)
ON CONFLICT (trigger_code) DO NOTHING;
