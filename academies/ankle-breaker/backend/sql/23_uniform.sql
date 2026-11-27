-- 유니폼・백넘버 관리(18_UNIFORM.md). 지점별.
-- 2026-11-27 결정: 입금은 수동 확인(금액 입력, 기본 판매가), 입금 후 취소는 환불액을 받아 지출로 등록,
-- 멤버 상세(19)에 유니폼 이력・등번호・전달일을 함께 보여 준다.

-- ── 설정 ──
CREATE TABLE ankle_breaker.uniform_settings (
    branch_id    BIGINT        PRIMARY KEY REFERENCES admin.branches (id),
    pickup_note  VARCHAR(200),                      -- 수령 안내 메시지의 {수령방법}
    updated_at   TIMESTAMPTZ   NOT NULL DEFAULT now()
);

-- 타입 × 품목 = 상품 1개. 타입을 더하면 품목 3개가 함께 생긴다.
CREATE TABLE ankle_breaker.uniform_products (
    id            BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    branch_id     BIGINT        NOT NULL REFERENCES admin.branches (id),
    uniform_type  VARCHAR(30)   NOT NULL,
    item          VARCHAR(10)   NOT NULL CHECK (item IN ('set', 'top', 'bottom')),
    sale_price    INTEGER       NOT NULL DEFAULT 0 CHECK (sale_price >= 0),
    cost_price    INTEGER       NOT NULL DEFAULT 0 CHECK (cost_price >= 0),
    is_active     BOOLEAN       NOT NULL DEFAULT true,
    sort_order    INTEGER       NOT NULL DEFAULT 0,
    created_at    TIMESTAMPTZ   NOT NULL DEFAULT now(),
    updated_at    TIMESTAMPTZ   NOT NULL DEFAULT now(),
    UNIQUE (branch_id, uniform_type, item)
);

CREATE TABLE ankle_breaker.uniform_vendors (
    id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    branch_id   BIGINT        NOT NULL REFERENCES admin.branches (id),
    name        VARCHAR(50)   NOT NULL,
    phone       VARCHAR(20),
    note        TEXT,                               -- 주문 방법 메모
    is_active   BOOLEAN       NOT NULL DEFAULT true,
    created_at  TIMESTAMPTZ   NOT NULL DEFAULT now(),
    updated_at  TIMESTAMPTZ   NOT NULL DEFAULT now()
);

-- ── 업체 주문(묶음) ──
CREATE TABLE ankle_breaker.uniform_vendor_orders (
    id           BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    branch_id    BIGINT        NOT NULL REFERENCES admin.branches (id),
    vendor_id    BIGINT        NOT NULL REFERENCES ankle_breaker.uniform_vendors (id),
    ordered_on   DATE          NOT NULL,
    cost_total   INTEGER       NOT NULL DEFAULT 0 CHECK (cost_total >= 0),
    paid_on      DATE,
    paid_method  VARCHAR(10)   CHECK (paid_method IN ('transfer', 'card', 'cash')),
    expected_on  DATE,
    arrived_on   DATE,
    note         TEXT,
    created_by   BIGINT        REFERENCES ankle_breaker.staff (id) ON DELETE SET NULL,
    created_at   TIMESTAMPTZ   NOT NULL DEFAULT now(),
    updated_at   TIMESTAMPTZ   NOT NULL DEFAULT now()
);
CREATE INDEX uniform_vendor_orders_branch_idx ON ankle_breaker.uniform_vendor_orders (branch_id, ordered_on DESC);

-- ── 신청(행 1개 = 1벌) ──
CREATE TABLE ankle_breaker.uniform_requests (
    id                     BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    branch_id              BIGINT        NOT NULL REFERENCES admin.branches (id),
    member_id              BIGINT        NOT NULL REFERENCES ankle_breaker.members (id),
    product_id             BIGINT        NOT NULL REFERENCES ankle_breaker.uniform_products (id),
    requested_at           TIMESTAMPTZ   NOT NULL DEFAULT now(),
    uniform_type           VARCHAR(30)   NOT NULL,      -- 신청 시점 값(설정이 바뀌어도 유지)
    item                   VARCHAR(10)   NOT NULL CHECK (item IN ('set', 'top', 'bottom')),
    top_size               VARCHAR(5),
    bottom_size            VARCHAR(5),
    back_number            SMALLINT      CHECK (back_number BETWEEN 0 AND 99),
    back_number_lettering  VARCHAR(2),                  -- 비어 있으면 숫자를 그대로 찍는다(0번만 "0"/"00")
    marking_name           VARCHAR(12),
    sale_price             INTEGER       NOT NULL CHECK (sale_price >= 0),
    cost_price             INTEGER       NOT NULL DEFAULT 0 CHECK (cost_price >= 0),
    paid_amount            INTEGER       NOT NULL DEFAULT 0 CHECK (paid_amount >= 0),
    paid_on                DATE,
    payment_method         VARCHAR(10)   CHECK (payment_method IN ('toss', 'transfer', 'card', 'cash')),
    payment_id             BIGINT,                      -- 온라인 결제(토스)를 붙일 때 쓴다
    status                 VARCHAR(15)   NOT NULL DEFAULT 'unpaid'
                           CHECK (status IN ('unpaid', 'paid', 'waiting_order', 'ordered', 'arrived', 'delivered', 'cancelled')),
    vendor_order_id        BIGINT        REFERENCES ankle_breaker.uniform_vendor_orders (id) ON DELETE SET NULL,
    delivered_on           DATE,
    cancelled_reason       VARCHAR(255),
    refund_amount          INTEGER       CHECK (refund_amount >= 0),
    refunded_on            DATE,
    refund_method          VARCHAR(10)   CHECK (refund_method IN ('toss', 'transfer', 'card', 'cash')),
    note                   TEXT,
    created_by             BIGINT        REFERENCES ankle_breaker.staff (id) ON DELETE SET NULL,
    created_at             TIMESTAMPTZ   NOT NULL DEFAULT now(),
    updated_at             TIMESTAMPTZ   NOT NULL DEFAULT now()
);
CREATE INDEX uniform_requests_branch_idx ON ankle_breaker.uniform_requests (branch_id, requested_at DESC);
CREATE INDEX uniform_requests_member_idx ON ankle_breaker.uniform_requests (member_id);
CREATE INDEX uniform_requests_order_idx ON ankle_breaker.uniform_requests (vendor_order_id);

-- 상태 변경 기록(되돌리기 사유 포함)
CREATE TABLE ankle_breaker.uniform_request_logs (
    id           BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    request_id   BIGINT        NOT NULL REFERENCES ankle_breaker.uniform_requests (id) ON DELETE CASCADE,
    from_status  VARCHAR(15),
    to_status    VARCHAR(15)   NOT NULL,
    reason       VARCHAR(255),
    created_by   BIGINT        REFERENCES ankle_breaker.staff (id) ON DELETE SET NULL,
    created_at   TIMESTAMPTZ   NOT NULL DEFAULT now()
);
CREATE INDEX uniform_request_logs_req_idx ON ankle_breaker.uniform_request_logs (request_id);

CREATE TRIGGER uniform_products_updated_at BEFORE UPDATE ON ankle_breaker.uniform_products
    FOR EACH ROW EXECUTE FUNCTION ankle_breaker.set_updated_at();
CREATE TRIGGER uniform_vendors_updated_at BEFORE UPDATE ON ankle_breaker.uniform_vendors
    FOR EACH ROW EXECUTE FUNCTION ankle_breaker.set_updated_at();
CREATE TRIGGER uniform_vendor_orders_updated_at BEFORE UPDATE ON ankle_breaker.uniform_vendor_orders
    FOR EACH ROW EXECUTE FUNCTION ankle_breaker.set_updated_at();
CREATE TRIGGER uniform_requests_updated_at BEFORE UPDATE ON ankle_breaker.uniform_requests
    FOR EACH ROW EXECUTE FUNCTION ankle_breaker.set_updated_at();

-- 기본 타입 black・yellow(지점마다). 가격은 설정 탭에서 넣는다.
INSERT INTO ankle_breaker.uniform_products (branch_id, uniform_type, item, sort_order)
SELECT b.id, t.name, i.item, t.ord * 10 + i.ord
  FROM admin.branches b
 CROSS JOIN (VALUES ('black', 1), ('yellow', 2)) AS t (name, ord)
 CROSS JOIN (VALUES ('set', 1), ('top', 2), ('bottom', 3)) AS i (item, ord)
ON CONFLICT DO NOTHING;

-- 입금 후 취소 환불(지출)
INSERT INTO ankle_breaker.finance_categories (type, code, name, is_private, sort_order)
VALUES ('expense', 'uniform_refund', '유니폼 환불', false, 16)
ON CONFLICT (code) DO NOTHING;
