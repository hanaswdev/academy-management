-- 차량 관리 (04_VEHICLE.md) + 파일 (00_COMMON.md §5)
-- 학원 공통: vehicle_safety_rules, vehicle_maintenance_items
-- 지점별: vehicles(+ 보험・정비 이력은 차량을 따라감), vehicle_shops

-- ── 파일 ─────────────────────────────────────────────────────────────────
-- 개인정보 파일(is_private)은 nginx가 내려주지 않는 private_uploads 폴더에 두고 GET /api/files/{id}로만 준다.
-- menu_code: 이 메뉴 권한이 있어야 파일을 받을 수 있다. branch_id가 NULL이면 학원 공통 파일.
CREATE TABLE ankle_breaker.files (
    id                  BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    branch_id           BIGINT       REFERENCES admin.branches (id),
    feature             VARCHAR(50)  NOT NULL,
    menu_code           VARCHAR(50)  NOT NULL,
    path                VARCHAR(255) NOT NULL,
    original_filename   VARCHAR(255) NOT NULL,
    content_type        VARCHAR(100) NOT NULL,
    size_bytes          INTEGER      NOT NULL,
    is_private          BOOLEAN      NOT NULL DEFAULT true,
    created_by          BIGINT       REFERENCES ankle_breaker.staff (id) ON DELETE SET NULL,
    created_at          TIMESTAMPTZ  NOT NULL DEFAULT now()
);

-- ── 안전수칙 (학원 공통) ───────────────────────────────────────────────────
CREATE TABLE ankle_breaker.vehicle_safety_rules (
    id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    category    VARCHAR(50)  NOT NULL,
    title       VARCHAR(100) NOT NULL,
    content     TEXT         NOT NULL,
    sort_order  INTEGER      NOT NULL,
    is_active   BOOLEAN      NOT NULL DEFAULT true,
    created_at  TIMESTAMPTZ  NOT NULL DEFAULT now(),
    updated_at  TIMESTAMPTZ  NOT NULL DEFAULT now()
);

CREATE TRIGGER vehicle_safety_rules_updated_at BEFORE UPDATE ON ankle_breaker.vehicle_safety_rules
    FOR EACH ROW EXECUTE FUNCTION ankle_breaker.set_updated_at();

INSERT INTO ankle_breaker.vehicle_safety_rules (category, title, content, sort_order) VALUES
    ('운행 전 준비 및 점검', '차량 상태 점검', '출발 전 브레이크, 타이어, 와이퍼 등 차량의 주요 장치와 후방 카메라, 경고음 작동 여부를 꼼꼼히 확인', 1),
    ('운행 전 준비 및 점검', '비상 연락망', '원장, 매니저, 학부모, 관할 경찰서 및 소방서 비상 연락망을 운전석 주변 잘 보이는 곳에 상시 비치', 2),
    ('운행 전 준비 및 점검', '운전자 컨디션 관리', '음주 운전은 절대 금지하며, 피로가 누적되었거나 몸 상태가 좋지 않을 때는 즉시 학원에 알리고 대체 인력을 요청', 3),
    ('승·하차 안전 관리', '안전벨트 착용 확인', '차량 출발 전 모든 아이가 자리에 바르게 앉아 안전벨트를 착용했는지 일일이 확인합니다.', 4),
    ('승·하차 안전 관리', '완전 정차 후 문 개폐', '차량이 정해진 승·하차 구역에 완전히 멈춘 뒤에 출입문을 열고 닫으며, 승·하차 중에는 급출발을 절대 하지 않습니다.', 5),
    ('승·하차 안전 관리', '하차 후 동선 확인', '아이들이 하차한 뒤 차량 앞뒤로 뛰어들지 않는지 살피고, 인도나 학원 입구 등 안전한 곳으로 이동하는 것을 끝까지 확인한 후 출발합니다.', 6),
    ('승·하차 안전 관리', '보호자 인계 원칙', '유치부 및 초등 저학년 원생 하차 시에는 반드시 마중 나온 보호자나 학원 담당자에게 직접 인계합니다.', 7),
    ('주행 중 안전 수칙', '서행 및 방어 운전', '교통 정체 등으로 일정이 늦어지더라도 절대 무리하게 서두르지 않고 서행 및 방어 운전을 실천합니다.', 8),
    ('주행 중 안전 수칙', '교통법규 철저 준수', '어린이 보호구역(스쿨존) 내 제한속도 준수, 신호 지키기, 과속 및 난폭 운전 금지를 철저히 지킵니다.', 9),
    ('주행 중 안전 수칙', '운전 중 딴짓 금지', '주행 중에는 휴대폰 통화, 문자 확인, 내비게이션 조작 등 시선을 분산시키는 행위를 절대 하지 않습니다.', 10),
    ('운행 종료 후 필수 확인', '차량 내부 및 하차 확인', '운행이 끝나면 반드시 운전석에서 내려 차량 맨 뒷좌석까지 직접 걸어가 잠든 아이나 남겨진 아이가 없는지 확인합니다.', 11),
    ('운행 종료 후 필수 확인', '사각지대 확인 후 시동 끄기', '차량 외부와 바퀴 주변 사각지대에 아이들이 없는지 최종 확인한 뒤 주차를 마무리합니다.', 12);

-- ── 차량 (지점별) ─────────────────────────────────────────────────────────
CREATE TABLE ankle_breaker.vehicles (
    id                      BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    branch_id               BIGINT       NOT NULL REFERENCES admin.branches (id),
    plate_no                VARCHAR(20)  NOT NULL UNIQUE,
    model                   VARCHAR(50)  NOT NULL,
    vin                     VARCHAR(17),
    model_year              SMALLINT,
    fuel_type               VARCHAR(20),
    seats                   SMALLINT,
    usage                   VARCHAR(20)  NOT NULL DEFAULT 'shuttle' CHECK (usage IN ('shuttle', 'business', 'other')),
    current_mileage         INTEGER      NOT NULL DEFAULT 0 CHECK (current_mileage >= 0),
    school_bus_registered   BOOLEAN      NOT NULL DEFAULT false,
    school_bus_file_id      BIGINT       REFERENCES ankle_breaker.files (id),
    is_active               BOOLEAN      NOT NULL DEFAULT true,
    created_at              TIMESTAMPTZ  NOT NULL DEFAULT now(),
    updated_at              TIMESTAMPTZ  NOT NULL DEFAULT now()
);

CREATE INDEX vehicles_branch_idx ON ankle_breaker.vehicles (branch_id);
CREATE TRIGGER vehicles_updated_at BEFORE UPDATE ON ankle_breaker.vehicles
    FOR EACH ROW EXECUTE FUNCTION ankle_breaker.set_updated_at();

-- 보험: 차량 1대에 여러 건(갱신 이력)
CREATE TABLE ankle_breaker.vehicle_insurances (
    id              BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    vehicle_id      BIGINT       NOT NULL REFERENCES ankle_breaker.vehicles (id) ON DELETE CASCADE,
    insurer         VARCHAR(50)  NOT NULL,
    contract_no     VARCHAR(50),
    start_date      DATE         NOT NULL,
    end_date        DATE         NOT NULL,
    premium         INTEGER      CHECK (premium >= 0),
    paid_at         DATE,
    contact_phone   VARCHAR(20),
    file_id         BIGINT       REFERENCES ankle_breaker.files (id),
    created_at      TIMESTAMPTZ  NOT NULL DEFAULT now(),
    updated_at      TIMESTAMPTZ  NOT NULL DEFAULT now(),
    CHECK (end_date >= start_date)
);

CREATE INDEX vehicle_insurances_vehicle_idx ON ankle_breaker.vehicle_insurances (vehicle_id, end_date DESC);
CREATE TRIGGER vehicle_insurances_updated_at BEFORE UPDATE ON ankle_breaker.vehicle_insurances
    FOR EACH ROW EXECUTE FUNCTION ankle_breaker.set_updated_at();

-- ── 정비 항목 (학원 공통) ─────────────────────────────────────────────────
CREATE TABLE ankle_breaker.vehicle_maintenance_items (
    id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name        VARCHAR(100) NOT NULL,
    frequency   VARCHAR(20)  NOT NULL CHECK (frequency IN ('daily', 'weekly', 'monthly', 'yearly', '2y', '3y', '5y', 'as_needed')),
    interval_km INTEGER      CHECK (interval_km > 0),
    note        TEXT,
    sort_order  INTEGER      NOT NULL,
    is_active   BOOLEAN      NOT NULL DEFAULT true,
    created_at  TIMESTAMPTZ  NOT NULL DEFAULT now(),
    updated_at  TIMESTAMPTZ  NOT NULL DEFAULT now()
);

CREATE TRIGGER vehicle_maintenance_items_updated_at BEFORE UPDATE ON ankle_breaker.vehicle_maintenance_items
    FOR EACH ROW EXECUTE FUNCTION ankle_breaker.set_updated_at();

INSERT INTO ankle_breaker.vehicle_maintenance_items (name, frequency, interval_km, note, sort_order) VALUES
    ('내부 청소 및 환기', 'daily', NULL, '바닥 먼지 제거, 쓰레기 수거, 안전벨트 정리 등', 1),
    ('등화장치 점검', 'daily', NULL, '전조등, 브레이크등, 방향지시등 점등 상태 확인', 2),
    ('외부 세차', 'as_needed', NULL, '차량 오염 상태에 따라 필요시 진행', 3),
    ('연료 주유(충전)', 'as_needed', NULL, '잔량 25% 이하 시 주유(충전)', 4),
    ('워셔액 보충', 'as_needed', NULL, '분사량 확인 및 부족 시 보충', 5),
    ('타이어 공기압 및 외관', 'weekly', NULL, '공기압 경고등, 마모 한계선, 찢어짐 확인', 6),
    ('부동액(냉각수) 점검', 'monthly', 40000, '매월 보조탱크 양 확인 / 2년 또는 40,000km마다 교체', 7),
    ('안전장비 비치 확인', 'monthly', NULL, '차량용 소화기 압력, 비상망치, 구급함 확인', 8),
    ('와이퍼 블레이드', 'as_needed', NULL, '6개월~1년 주기 권장, 안 닦이거나 소음 발생 시 교체', 9),
    ('에어컨 필터', 'yearly', 10000, '매년 혹은 10,000km 주행 시 교체', 10),
    ('엔진오일 및 에어클리너', 'yearly', 10000, '매년 혹은 10,000km 주행 시 교체 (오일필터 포함)', 11),
    ('타이어 위치 교환', 'yearly', 10000, '10,000km 주행 시 편마모 방지 위해 교환', 12),
    ('브레이크 오일', '2y', 40000, '2년 혹은 40,000km ~ 50,000km 주행 시 교체', 13),
    ('연료필터', '2y', 40000, '35,000km ~ 40,000km 주행 시 교체 (디젤 차량 필수)', 14),
    ('미션오일', '2y', 70000, '2년 혹은 70,000km 주행 시 교체', 15),
    ('배터리', '3y', 50000, '시동 전압 점검 후 3년 또는 50,000km 주행 시 교체', 16),
    ('브레이크 패드', 'as_needed', 40000, '전륜 40,000~50,000km / 후륜 60,000~80,000km 점검 후 교체', 17),
    ('브레이크 디스크', 'as_needed', 80000, '패드 2회 교체 시 점검 (전륜 80,000~120,000km)', 18),
    ('타이어 교체', '5y', 50000, '5년 혹은 50,000km 주행 시 교체 (마모 한계 도달 시 즉시)', 19),
    ('자동차 정기(종합)검사', 'yearly', NULL, '법정 검사 유효기간 만료 전 수검 (차령에 따라 1~2년 주기)', 20);

-- ── 정비업체 (지점별) ─────────────────────────────────────────────────────
CREATE TABLE ankle_breaker.vehicle_shops (
    id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    branch_id   BIGINT       NOT NULL REFERENCES admin.branches (id),
    name        VARCHAR(100) NOT NULL,
    phone       VARCHAR(20),
    address     VARCHAR(255),
    map_url     VARCHAR(500),
    note        TEXT,
    is_active   BOOLEAN      NOT NULL DEFAULT true,
    created_at  TIMESTAMPTZ  NOT NULL DEFAULT now(),
    updated_at  TIMESTAMPTZ  NOT NULL DEFAULT now()
);

CREATE INDEX vehicle_shops_branch_idx ON ankle_breaker.vehicle_shops (branch_id);
CREATE TRIGGER vehicle_shops_updated_at BEFORE UPDATE ON ankle_breaker.vehicle_shops
    FOR EACH ROW EXECUTE FUNCTION ankle_breaker.set_updated_at();

-- ── 정비 이력 (차량에 속함) ───────────────────────────────────────────────
CREATE TABLE ankle_breaker.vehicle_maintenance_records (
    id              BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    vehicle_id      BIGINT       NOT NULL REFERENCES ankle_breaker.vehicles (id) ON DELETE CASCADE,
    maintained_on   DATE         NOT NULL,
    mileage         INTEGER      CHECK (mileage >= 0),
    shop_id         BIGINT       REFERENCES ankle_breaker.vehicle_shops (id),
    cost            INTEGER      CHECK (cost >= 0),
    note            TEXT,
    file_id         BIGINT       REFERENCES ankle_breaker.files (id),
    created_by      BIGINT       REFERENCES ankle_breaker.staff (id) ON DELETE SET NULL,
    created_at      TIMESTAMPTZ  NOT NULL DEFAULT now(),
    updated_at      TIMESTAMPTZ  NOT NULL DEFAULT now()
);

CREATE INDEX vehicle_maintenance_records_vehicle_idx ON ankle_breaker.vehicle_maintenance_records (vehicle_id, maintained_on DESC);
CREATE TRIGGER vehicle_maintenance_records_updated_at BEFORE UPDATE ON ankle_breaker.vehicle_maintenance_records
    FOR EACH ROW EXECUTE FUNCTION ankle_breaker.set_updated_at();

CREATE TABLE ankle_breaker.vehicle_maintenance_record_items (
    record_id   BIGINT NOT NULL REFERENCES ankle_breaker.vehicle_maintenance_records (id) ON DELETE CASCADE,
    item_id     BIGINT NOT NULL REFERENCES ankle_breaker.vehicle_maintenance_items (id),
    PRIMARY KEY (record_id, item_id)
);
