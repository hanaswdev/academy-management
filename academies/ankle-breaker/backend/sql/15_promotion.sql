-- 홍보: 현수막 (07_BANNERS.md), 전단지 (08_BROCHURES.md). 모두 지점별.
-- 선금・잔금・게시비는 지급일이 있으면 지출로 자동 등록된다(28, finance_service.SOURCES).

CREATE TABLE ankle_breaker.banners (
    id                  BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    branch_id           BIGINT       NOT NULL REFERENCES admin.branches (id),
    title               VARCHAR(100) NOT NULL,
    content             VARCHAR(255),
    size                VARCHAR(50),
    quantity            INTEGER      CHECK (quantity > 0),
    deposit_amount      INTEGER      NOT NULL DEFAULT 0 CHECK (deposit_amount >= 0),
    deposit_paid_on     DATE,
    balance_amount      INTEGER      NOT NULL DEFAULT 0 CHECK (balance_amount >= 0),
    balance_paid_on     DATE,
    produced_on         DATE,
    vendor_name         VARCHAR(100),
    vendor_phone        VARCHAR(20),
    status              VARCHAR(20)  NOT NULL DEFAULT 'in_progress' CHECK (status IN ('in_progress', 'completed', 'cancelled')),
    note                TEXT,
    created_by          BIGINT       REFERENCES ankle_breaker.staff (id) ON DELETE SET NULL,
    created_at          TIMESTAMPTZ  NOT NULL DEFAULT now(),
    updated_at          TIMESTAMPTZ  NOT NULL DEFAULT now()
);
CREATE INDEX banners_branch_idx ON ankle_breaker.banners (branch_id);
CREATE TRIGGER banners_updated_at BEFORE UPDATE ON ankle_breaker.banners
    FOR EACH ROW EXECUTE FUNCTION ankle_breaker.set_updated_at();

-- 설치 상태: 저장하는 것은 active / removed(철거 확인) / cancelled. 화면 상태(설치예정・설치중・철거 확인 필요)는 날짜로 계산한다.
CREATE TABLE ankle_breaker.banner_installations (
    id                  BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    branch_id           BIGINT       NOT NULL REFERENCES admin.branches (id),
    banner_id           BIGINT       NOT NULL REFERENCES ankle_breaker.banners (id),
    location            VARCHAR(200) NOT NULL,
    vendor_name         VARCHAR(100),
    vendor_phone        VARCHAR(20),
    installed_on        DATE         NOT NULL,
    remove_on           DATE         NOT NULL,
    removed_on          DATE,
    deposit_amount      INTEGER      NOT NULL DEFAULT 0 CHECK (deposit_amount >= 0),
    deposit_paid_on     DATE,
    balance_amount      INTEGER      NOT NULL DEFAULT 0 CHECK (balance_amount >= 0),
    balance_paid_on     DATE,
    permit_reported     BOOLEAN      NOT NULL DEFAULT false,
    permit_contact      VARCHAR(200),
    status              VARCHAR(20)  NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'removed', 'cancelled')),
    note                TEXT,
    created_by          BIGINT       REFERENCES ankle_breaker.staff (id) ON DELETE SET NULL,
    created_at          TIMESTAMPTZ  NOT NULL DEFAULT now(),
    updated_at          TIMESTAMPTZ  NOT NULL DEFAULT now(),
    CHECK (remove_on >= installed_on)
);
CREATE INDEX banner_installations_branch_idx ON ankle_breaker.banner_installations (branch_id, installed_on);
CREATE INDEX banner_installations_banner_idx ON ankle_breaker.banner_installations (banner_id);
CREATE TRIGGER banner_installations_updated_at BEFORE UPDATE ON ankle_breaker.banner_installations
    FOR EACH ROW EXECUTE FUNCTION ankle_breaker.set_updated_at();

CREATE TABLE ankle_breaker.brochures (
    id                  BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    branch_id           BIGINT       NOT NULL REFERENCES admin.branches (id),
    title               VARCHAR(100) NOT NULL,
    quantity            INTEGER      NOT NULL CHECK (quantity >= 0),
    deposit_amount      INTEGER      NOT NULL DEFAULT 0 CHECK (deposit_amount >= 0),
    deposit_paid_on     DATE,
    balance_amount      INTEGER      NOT NULL DEFAULT 0 CHECK (balance_amount >= 0),
    balance_paid_on     DATE,
    produced_on         DATE,
    vendor_name         VARCHAR(100),
    vendor_phone        VARCHAR(20),
    status              VARCHAR(20)  NOT NULL DEFAULT 'in_progress' CHECK (status IN ('in_progress', 'completed', 'cancelled')),
    note                TEXT,
    created_by          BIGINT       REFERENCES ankle_breaker.staff (id) ON DELETE SET NULL,
    created_at          TIMESTAMPTZ  NOT NULL DEFAULT now(),
    updated_at          TIMESTAMPTZ  NOT NULL DEFAULT now()
);
CREATE INDEX brochures_branch_idx ON ankle_breaker.brochures (branch_id);
CREATE TRIGGER brochures_updated_at BEFORE UPDATE ON ankle_breaker.brochures
    FOR EACH ROW EXECUTE FUNCTION ankle_breaker.set_updated_at();

CREATE TABLE ankle_breaker.apartment_complexes (
    id                  BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    branch_id           BIGINT       NOT NULL REFERENCES admin.branches (id),
    name                VARCHAR(100) NOT NULL,
    nearby_schools      TEXT[]       NOT NULL DEFAULT '{}',
    map_url             VARCHAR(500),
    office_phone        VARCHAR(20),
    households          INTEGER      CHECK (households >= 0),
    buildings           INTEGER      CHECK (buildings >= 0),
    boards              INTEGER      CHECK (boards >= 0),
    default_fee         INTEGER      CHECK (default_fee >= 0),
    apply_weekday       SMALLINT     CHECK (apply_weekday BETWEEN 1 AND 7),   -- 게시 신청 요일(1 월 ~ 7 일)
    apply_note          VARCHAR(255),
    is_active           BOOLEAN      NOT NULL DEFAULT true,
    created_at          TIMESTAMPTZ  NOT NULL DEFAULT now(),
    updated_at          TIMESTAMPTZ  NOT NULL DEFAULT now(),
    UNIQUE (branch_id, name)
);
CREATE TRIGGER apartment_complexes_updated_at BEFORE UPDATE ON ankle_breaker.apartment_complexes
    FOR EACH ROW EXECUTE FUNCTION ankle_breaker.set_updated_at();

CREATE TABLE ankle_breaker.brochure_distributions (
    id                  BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    branch_id           BIGINT       NOT NULL REFERENCES admin.branches (id),
    brochure_id         BIGINT       NOT NULL REFERENCES ankle_breaker.brochures (id),
    complex_id          BIGINT       NOT NULL REFERENCES ankle_breaker.apartment_complexes (id),
    distributed_on      DATE         NOT NULL,
    quantity            INTEGER      NOT NULL CHECK (quantity > 0),
    post_start          DATE,
    post_end            DATE,
    fee                 INTEGER      NOT NULL DEFAULT 0 CHECK (fee >= 0),
    paid_on             DATE,
    note                TEXT,
    created_by          BIGINT       REFERENCES ankle_breaker.staff (id) ON DELETE SET NULL,
    created_at          TIMESTAMPTZ  NOT NULL DEFAULT now(),
    updated_at          TIMESTAMPTZ  NOT NULL DEFAULT now(),
    CHECK (post_end IS NULL OR post_start IS NULL OR post_end >= post_start)
);
CREATE INDEX brochure_distributions_branch_idx ON ankle_breaker.brochure_distributions (branch_id, distributed_on);
CREATE TRIGGER brochure_distributions_updated_at BEFORE UPDATE ON ankle_breaker.brochure_distributions
    FOR EACH ROW EXECUTE FUNCTION ankle_breaker.set_updated_at();

CREATE TABLE ankle_breaker.brochure_street_distributions (
    id                  BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    branch_id           BIGINT       NOT NULL REFERENCES admin.branches (id),
    brochure_id         BIGINT       NOT NULL REFERENCES ankle_breaker.brochures (id),
    distributed_on      DATE         NOT NULL,
    start_time          TIME,
    end_time            TIME,
    quantity            INTEGER      NOT NULL CHECK (quantity > 0),
    location            VARCHAR(200) NOT NULL,
    map_url             VARCHAR(500),
    note                TEXT,
    created_by          BIGINT       REFERENCES ankle_breaker.staff (id) ON DELETE SET NULL,
    created_at          TIMESTAMPTZ  NOT NULL DEFAULT now(),
    updated_at          TIMESTAMPTZ  NOT NULL DEFAULT now(),
    CHECK (end_time IS NULL OR start_time IS NULL OR end_time > start_time)
);
CREATE INDEX brochure_street_branch_idx ON ankle_breaker.brochure_street_distributions (branch_id, distributed_on);
CREATE TRIGGER brochure_street_distributions_updated_at BEFORE UPDATE ON ankle_breaker.brochure_street_distributions
    FOR EACH ROW EXECUTE FUNCTION ankle_breaker.set_updated_at();

CREATE TABLE ankle_breaker.brochure_street_staff (
    street_distribution_id  BIGINT NOT NULL REFERENCES ankle_breaker.brochure_street_distributions (id) ON DELETE CASCADE,
    staff_id                BIGINT NOT NULL REFERENCES ankle_breaker.staff (id) ON DELETE CASCADE,
    PRIMARY KEY (street_distribution_id, staff_id)
);

-- 첨부 파일 여러 개 (시안・사진・전단지 PDF). 파일은 개인정보 파일과 같은 방식(권한 확인 후 내려받기)
CREATE TABLE ankle_breaker.promotion_files (
    owner_type  VARCHAR(30) NOT NULL CHECK (owner_type IN ('banner', 'banner_installation', 'brochure')),
    owner_id    BIGINT      NOT NULL,
    file_id     BIGINT      NOT NULL REFERENCES ankle_breaker.files (id) ON DELETE CASCADE,
    sort_order  INTEGER     NOT NULL DEFAULT 0,
    PRIMARY KEY (owner_type, owner_id, file_id)
);

-- 실제 데이터(08_BROCHURES.md): 본점 단지 목록 (2026-11-26 결정)
INSERT INTO ankle_breaker.apartment_complexes
       (branch_id, name, nearby_schools, map_url, office_phone, households, buildings, boards, default_fee, apply_weekday, apply_note)
SELECT s.head_branch_id, v.name, v.schools, v.map_url, v.phone, v.households, v.buildings, v.boards, v.fee, v.weekday, v.note
  FROM ankle_breaker.academy_settings s
 CROSS JOIN (VALUES
    ('효성해링톤', ARRAY['나곡초', '나곡중'], 'https://share.google/tBCPbRY1OmjKcsNt6', '0316935692', 970, 11, 37, 55000, 2::smallint, '화요일마다 관리실에 신청을 받습니다 (39장 가져와서 직접 올리기)'),
    ('민속마을신창미션힐아파트', ARRAY['나곡초', '나곡중'], 'https://share.google/QdpX3mJAtXLux4YFH', '0312867072', 926, 14, 25, 55000, 2::smallint, NULL),
    ('민속마을현대모닝사이드아파트', ARRAY['나곡초', '나곡중'], 'https://share.google/eInEGN8yL8SGkZEzl', '0312859864', 1112, 17, 32, 55000, NULL, NULL),
    ('민속마을쌍용스윗닷홈아파트', ARRAY['나곡초', '나곡중'], 'https://share.google/0cFqMTgPP9WOjt8bo', '0313062031', 1596, 20, 40, 55000, 3::smallint, NULL),
    ('한보라마을한양수자인타운하우스1단지', ARRAY['나곡초', '나곡중'], 'https://share.google/q7HennrFoeWJFOmHK', '0312749486', 136, 9, 17, 30000, NULL, NULL),
    ('기흥선비마을삼정아파트', ARRAY['나곡초', '나곡중'], 'https://share.google/8Ud1FF6wWwnXxxkMv', '0312855888', 299, 3, 9, 33000, NULL, NULL),
    ('한보라에듀포레아파트', ARRAY['보라고', '보라중', '나산초'], 'https://share.google/s0rmkgqkZNt4WWK99', '0316937436', 446, 7, 18, 33000, NULL, NULL),
    ('한보라THEHILL아파트', ARRAY['보라고', '보라중', '나산초'], 'https://share.google/KSBNf1xVu6gXvRi1R', '0316937307', 762, 11, 22, 55000, NULL, NULL),
    ('한보라마을휴먼시아4단지아파트', ARRAY['보라고', '보라중', '나산초'], 'https://share.google/f9oWaa4gHhEfRWaDl', '0316935250', NULL, NULL, 10, 33000, NULL, NULL),
    ('한보라마을파크드림아파트', ARRAY['보라고', '보라중', '나산초'], 'https://share.google/vA4208w5KvhyN9cva', '0316936397', 311, 8, 10, 33000, NULL, NULL),
    ('한보라마을경남아너스빌아파트', ARRAY['한일초'], 'https://share.google/7ZcdT7sHnW05pj2JF', '0316935245', 600, 8, 18, 33000, NULL, NULL)
 ) AS v(name, schools, map_url, phone, households, buildings, boards, fee, weekday, note)
 WHERE s.head_branch_id IS NOT NULL;
