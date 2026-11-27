-- 코트 (05_COURTS.md) + 시설관리 (06_FACILITY_CHECKLIST.md)

-- ── 종목・코트 종류 (학원 공통, 코트 화면에서 추가・수정) ─────────────────────
CREATE TABLE ankle_breaker.court_sports (
    id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    code        VARCHAR(30)  UNIQUE,              -- 처음 넣은 종목의 코드(basketball 등). 화면에서 추가한 종목은 NULL
    name        VARCHAR(30)  NOT NULL UNIQUE,
    sort_order  INTEGER      NOT NULL,
    is_active   BOOLEAN      NOT NULL DEFAULT true,
    created_at  TIMESTAMPTZ  NOT NULL DEFAULT now(),
    updated_at  TIMESTAMPTZ  NOT NULL DEFAULT now()
);
CREATE TRIGGER court_sports_updated_at BEFORE UPDATE ON ankle_breaker.court_sports
    FOR EACH ROW EXECUTE FUNCTION ankle_breaker.set_updated_at();

CREATE TABLE ankle_breaker.court_types (
    id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    sport_id    BIGINT       NOT NULL REFERENCES ankle_breaker.court_sports (id),
    name        VARCHAR(30)  NOT NULL,
    sort_order  INTEGER      NOT NULL,
    is_active   BOOLEAN      NOT NULL DEFAULT true,
    created_at  TIMESTAMPTZ  NOT NULL DEFAULT now(),
    updated_at  TIMESTAMPTZ  NOT NULL DEFAULT now(),
    UNIQUE (sport_id, name)
);
CREATE TRIGGER court_types_updated_at BEFORE UPDATE ON ankle_breaker.court_types
    FOR EACH ROW EXECUTE FUNCTION ankle_breaker.set_updated_at();

INSERT INTO ankle_breaker.court_sports (code, name, sort_order) VALUES
    ('basketball', '농구', 1), ('futsal', '풋살', 2), ('badminton', '배드민턴', 3),
    ('volleyball', '배구', 4), ('etc', '기타', 5);

INSERT INTO ankle_breaker.court_types (sport_id, name, sort_order)
SELECT s.id, t.name, t.ord
  FROM ankle_breaker.court_sports s
  JOIN (VALUES ('basketball', '메인 코트', 1), ('basketball', '하프 코트', 2), ('basketball', '골대', 3),
               ('futsal', '코트 1면', 1), ('badminton', '코트 1면', 1), ('volleyball', '코트 1면', 1),
               ('etc', '공간', 1)) AS t(code, name, ord) ON t.code = s.code;

-- ── 코트 (지점별, 2단계: 상위 코트는 최상위 코트만) ─────────────────────────
CREATE TABLE ankle_breaker.courts (
    id              BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    branch_id       BIGINT       NOT NULL REFERENCES admin.branches (id),
    name            VARCHAR(50)  NOT NULL,
    parent_id       BIGINT       REFERENCES ankle_breaker.courts (id),
    sport_id        BIGINT       NOT NULL REFERENCES ankle_breaker.court_sports (id),
    court_type_id   BIGINT       REFERENCES ankle_breaker.court_types (id),
    width_m         NUMERIC(5,1) CHECK (width_m > 0),
    length_m        NUMERIC(5,1) CHECK (length_m > 0),
    description     VARCHAR(255),
    -- 도면 위치: 도면 이미지 크기에 대한 비율(%)
    map_x           NUMERIC(6,3),
    map_y           NUMERIC(6,3),
    map_w           NUMERIC(6,3),
    map_h           NUMERIC(6,3),
    sort_order      INTEGER      NOT NULL DEFAULT 0,
    is_active       BOOLEAN      NOT NULL DEFAULT true,
    created_at      TIMESTAMPTZ  NOT NULL DEFAULT now(),
    updated_at      TIMESTAMPTZ  NOT NULL DEFAULT now(),
    UNIQUE (branch_id, name),
    CHECK (parent_id IS NULL OR parent_id <> id),
    CHECK ((map_x IS NULL) = (map_y IS NULL) AND (map_x IS NULL) = (map_w IS NULL) AND (map_x IS NULL) = (map_h IS NULL))
);
CREATE INDEX courts_branch_idx ON ankle_breaker.courts (branch_id);
CREATE TRIGGER courts_updated_at BEFORE UPDATE ON ankle_breaker.courts
    FOR EACH ROW EXECUTE FUNCTION ankle_breaker.set_updated_at();

-- 마스터 도면: 지점마다 1장(이미지). 개인정보가 아니므로 /uploads 정적 경로
CREATE TABLE ankle_breaker.court_floor_plans (
    branch_id           BIGINT       PRIMARY KEY REFERENCES admin.branches (id),
    image_path          VARCHAR(255) NOT NULL,
    original_filename   VARCHAR(255) NOT NULL,
    image_width         INTEGER      NOT NULL CHECK (image_width > 0),
    image_height        INTEGER      NOT NULL CHECK (image_height > 0),
    updated_by          BIGINT       REFERENCES ankle_breaker.staff (id) ON DELETE SET NULL,
    created_at          TIMESTAMPTZ  NOT NULL DEFAULT now(),
    updated_at          TIMESTAMPTZ  NOT NULL DEFAULT now()
);
CREATE TRIGGER court_floor_plans_updated_at BEFORE UPDATE ON ankle_breaker.court_floor_plans
    FOR EACH ROW EXECUTE FUNCTION ankle_breaker.set_updated_at();

-- ── 시설관리 (지점별) ──────────────────────────────────────────────────────
CREATE TABLE ankle_breaker.facility_locations (
    id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    branch_id   BIGINT       NOT NULL REFERENCES admin.branches (id),
    name        VARCHAR(30)  NOT NULL,
    sort_order  INTEGER      NOT NULL,
    is_active   BOOLEAN      NOT NULL DEFAULT true,
    created_at  TIMESTAMPTZ  NOT NULL DEFAULT now(),
    updated_at  TIMESTAMPTZ  NOT NULL DEFAULT now(),
    UNIQUE (branch_id, name)
);
CREATE TRIGGER facility_locations_updated_at BEFORE UPDATE ON ankle_breaker.facility_locations
    FOR EACH ROW EXECUTE FUNCTION ankle_breaker.set_updated_at();

CREATE TABLE ankle_breaker.facility_check_items (
    id              BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    branch_id       BIGINT       NOT NULL REFERENCES admin.branches (id),
    location_id     BIGINT       NOT NULL REFERENCES ankle_breaker.facility_locations (id),
    item_type       VARCHAR(20)  NOT NULL CHECK (item_type IN ('cleaning', 'tidying', 'inspection', 'order')),
    title           VARCHAR(100) NOT NULL,
    frequency       VARCHAR(20)  NOT NULL CHECK (frequency IN ('daily', 'weekly', 'monthly', 'as_needed')),
    base_weekday    SMALLINT     CHECK (base_weekday BETWEEN 1 AND 7),   -- ISO 요일(1 월 ~ 7 일), weekly만
    base_day        SMALLINT     CHECK (base_day BETWEEN 1 AND 31),      -- monthly만
    due_timing      VARCHAR(20)  NOT NULL DEFAULT 'none' CHECK (due_timing IN ('before_open', 'after_close', 'none')),
    photo_required  BOOLEAN      NOT NULL DEFAULT false,
    note            VARCHAR(500),
    sort_order      INTEGER      NOT NULL,   -- 같은 장소 안에서의 순서
    is_active       BOOLEAN      NOT NULL DEFAULT true,
    created_at      TIMESTAMPTZ  NOT NULL DEFAULT now(),
    updated_at      TIMESTAMPTZ  NOT NULL DEFAULT now(),
    CHECK (base_weekday IS NULL OR frequency = 'weekly'),
    CHECK (base_day IS NULL OR frequency = 'monthly')
);
CREATE INDEX facility_check_items_branch_idx ON ankle_breaker.facility_check_items (branch_id, location_id, sort_order);
CREATE TRIGGER facility_check_items_updated_at BEFORE UPDATE ON ankle_breaker.facility_check_items
    FOR EACH ROW EXECUTE FUNCTION ankle_breaker.set_updated_at();

CREATE TABLE ankle_breaker.waste_schedules (
    id              BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    branch_id       BIGINT       NOT NULL REFERENCES admin.branches (id),
    weekday         SMALLINT     NOT NULL CHECK (weekday BETWEEN 1 AND 7),
    waste_type      VARCHAR(20)  NOT NULL CHECK (waste_type IN ('general', 'recycle', 'food')),
    vendor_name     VARCHAR(100),
    vendor_phone    VARCHAR(20),
    note            VARCHAR(255),
    is_active       BOOLEAN      NOT NULL DEFAULT true,
    created_at      TIMESTAMPTZ  NOT NULL DEFAULT now(),
    updated_at      TIMESTAMPTZ  NOT NULL DEFAULT now()
);
CREATE INDEX waste_schedules_branch_idx ON ankle_breaker.waste_schedules (branch_id, weekday);
CREATE TRIGGER waste_schedules_updated_at BEFORE UPDATE ON ankle_breaker.waste_schedules
    FOR EACH ROW EXECUTE FUNCTION ankle_breaker.set_updated_at();

-- 지점별 기본 데이터를 한 번 채웠는지 기록한다(지운 기본값이 다시 생기지 않게). feature: facility
CREATE TABLE ankle_breaker.branch_seeds (
    branch_id   BIGINT      NOT NULL REFERENCES admin.branches (id),
    feature     VARCHAR(30) NOT NULL,
    seeded_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (branch_id, feature)
);
