-- 셔틀 (21_SHUTTLE.md). 지점별.
-- 셔틀 등록(멤버 상세) → 운행(차량+요일+출발 시간+구분) → 정류장 순서・배정 → 날짜별 운행 기록(탑승・하차)
-- 차량 점검(매일・매주・매월 정비 항목), 정비 일정은 schedule_events(type=vehicle_maintenance, 29)를 그대로 쓰고
-- 완료하면 vehicle_maintenance_records(04)를 만든다.

-- ── 셔틀 등록 (멤버별, 요일마다) ──
-- weekday: ISO 요일(1=월 ~ 7=일). direction: pickup(등원) / drop(귀가)
CREATE TABLE ankle_breaker.shuttle_registrations (
    id               BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    branch_id        BIGINT        NOT NULL REFERENCES admin.branches (id),
    member_id        BIGINT        NOT NULL REFERENCES ankle_breaker.members (id) ON DELETE CASCADE,
    weekday          SMALLINT      NOT NULL CHECK (weekday BETWEEN 1 AND 7),
    direction        VARCHAR(10)   NOT NULL CHECK (direction IN ('pickup', 'drop')),
    ride_time        TIME          NOT NULL,
    location         VARCHAR(255)  NOT NULL,
    location_detail  VARCHAR(255),
    start_date       DATE,
    end_date         DATE,
    memo             VARCHAR(255),
    created_by       BIGINT        REFERENCES ankle_breaker.staff (id) ON DELETE SET NULL,
    created_at       TIMESTAMPTZ   NOT NULL DEFAULT now(),
    updated_at       TIMESTAMPTZ   NOT NULL DEFAULT now(),
    CHECK (end_date IS NULL OR start_date IS NULL OR end_date >= start_date)
);
CREATE INDEX shuttle_registrations_member_idx ON ankle_breaker.shuttle_registrations (member_id);
CREATE INDEX shuttle_registrations_branch_idx ON ankle_breaker.shuttle_registrations (branch_id, weekday, direction);
CREATE TRIGGER shuttle_registrations_updated_at BEFORE UPDATE ON ankle_breaker.shuttle_registrations
    FOR EACH ROW EXECUTE FUNCTION ankle_breaker.set_updated_at();

-- ── 운행(노선): 차량 + 요일 + 출발 시간 + 구분 ──
CREATE TABLE ankle_breaker.shuttle_routes (
    id            BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    branch_id     BIGINT        NOT NULL REFERENCES admin.branches (id),
    vehicle_id    BIGINT        NOT NULL REFERENCES ankle_breaker.vehicles (id),
    weekday       SMALLINT      NOT NULL CHECK (weekday BETWEEN 1 AND 7),
    depart_time   TIME          NOT NULL,
    direction     VARCHAR(10)   NOT NULL CHECK (direction IN ('pickup', 'drop')),
    driver_id     BIGINT        REFERENCES ankle_breaker.staff (id) ON DELETE SET NULL,
    assistant_id  BIGINT        REFERENCES ankle_breaker.staff (id) ON DELETE SET NULL,
    memo          VARCHAR(255),
    is_active     BOOLEAN       NOT NULL DEFAULT true,
    created_by    BIGINT        REFERENCES ankle_breaker.staff (id) ON DELETE SET NULL,
    created_at    TIMESTAMPTZ   NOT NULL DEFAULT now(),
    updated_at    TIMESTAMPTZ   NOT NULL DEFAULT now()
);
CREATE INDEX shuttle_routes_branch_idx ON ankle_breaker.shuttle_routes (branch_id, weekday);
CREATE TRIGGER shuttle_routes_updated_at BEFORE UPDATE ON ankle_breaker.shuttle_routes
    FOR EACH ROW EXECUTE FUNCTION ankle_breaker.set_updated_at();

-- 정류장(순서대로)
CREATE TABLE ankle_breaker.shuttle_route_stops (
    id               BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    route_id         BIGINT        NOT NULL REFERENCES ankle_breaker.shuttle_routes (id) ON DELETE CASCADE,
    seq              SMALLINT      NOT NULL,
    location         VARCHAR(255)  NOT NULL,
    location_detail  VARCHAR(255),
    UNIQUE (route_id, seq)
);

-- 정류장에 배정한 셔틀 등록. 한 등록은 한 운행에만 배정한다.
CREATE TABLE ankle_breaker.shuttle_stop_riders (
    stop_id          BIGINT NOT NULL REFERENCES ankle_breaker.shuttle_route_stops (id) ON DELETE CASCADE,
    registration_id  BIGINT NOT NULL UNIQUE REFERENCES ankle_breaker.shuttle_registrations (id) ON DELETE CASCADE,
    PRIMARY KEY (stop_id, registration_id)
);

-- ── 날짜별 운행 기록 (도로교통법 제53조 하차 확인 보관) ──
CREATE TABLE ankle_breaker.shuttle_runs (
    id                  BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    route_id            BIGINT        NOT NULL REFERENCES ankle_breaker.shuttle_routes (id),
    run_date            DATE          NOT NULL,
    driver_id           BIGINT        REFERENCES ankle_breaker.staff (id) ON DELETE SET NULL,
    assistant_id        BIGINT        REFERENCES ankle_breaker.staff (id) ON DELETE SET NULL,
    safety_checked_at   TIMESTAMPTZ,
    safety_checked_by   BIGINT        REFERENCES ankle_breaker.staff (id) ON DELETE SET NULL,
    started_at          TIMESTAMPTZ,
    started_by          BIGINT        REFERENCES ankle_breaker.staff (id) ON DELETE SET NULL,
    inside_checked_at   TIMESTAMPTZ,
    ended_at            TIMESTAMPTZ,
    ended_by            BIGINT        REFERENCES ankle_breaker.staff (id) ON DELETE SET NULL,
    created_at          TIMESTAMPTZ   NOT NULL DEFAULT now(),
    UNIQUE (route_id, run_date)
);
CREATE INDEX shuttle_runs_date_idx ON ankle_breaker.shuttle_runs (run_date);

-- 학생별 탑승・하차・미탑승. 위치는 그날 기준으로 남긴다.
CREATE TABLE ankle_breaker.shuttle_run_riders (
    id               BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    run_id           BIGINT        NOT NULL REFERENCES ankle_breaker.shuttle_runs (id) ON DELETE CASCADE,
    member_id        BIGINT        NOT NULL REFERENCES ankle_breaker.members (id),
    registration_id  BIGINT        REFERENCES ankle_breaker.shuttle_registrations (id) ON DELETE SET NULL,
    location         VARCHAR(255),
    status           VARCHAR(10)   NOT NULL CHECK (status IN ('boarded', 'dropped', 'absent')),
    boarded_at       TIMESTAMPTZ,
    boarded_by       BIGINT        REFERENCES ankle_breaker.staff (id) ON DELETE SET NULL,
    dropped_at       TIMESTAMPTZ,
    dropped_by       BIGINT        REFERENCES ankle_breaker.staff (id) ON DELETE SET NULL,
    absent_at        TIMESTAMPTZ,
    notified_at      TIMESTAMPTZ,
    UNIQUE (run_id, member_id)
);

-- ── 차량 점검 (매일・매주・매월 정비 항목) ──
-- period_key: 매일 YYYY-MM-DD, 매주 IYYY-Www, 매월 YYYY-MM. 기간마다 한 번이면 완료(다시 체크하면 덮어씀)
-- result=issue는 운영현황(30) 알림. resolved_at이 채워지면 해결
CREATE TABLE ankle_breaker.vehicle_daily_checks (
    id             BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    vehicle_id     BIGINT        NOT NULL REFERENCES ankle_breaker.vehicles (id) ON DELETE CASCADE,
    item_id        BIGINT        NOT NULL REFERENCES ankle_breaker.vehicle_maintenance_items (id),
    check_date     DATE          NOT NULL,
    period_key     VARCHAR(10)   NOT NULL,
    result         VARCHAR(10)   NOT NULL CHECK (result IN ('ok', 'issue')),
    mileage        INTEGER       CHECK (mileage >= 0),
    note           VARCHAR(500),
    photo_file_id  BIGINT        REFERENCES ankle_breaker.files (id),
    checked_by     BIGINT        REFERENCES ankle_breaker.staff (id) ON DELETE SET NULL,
    checked_at     TIMESTAMPTZ   NOT NULL DEFAULT now(),
    resolved_at    TIMESTAMPTZ,
    resolved_by    BIGINT        REFERENCES ankle_breaker.staff (id) ON DELETE SET NULL,
    UNIQUE (vehicle_id, item_id, period_key)
);
CREATE INDEX vehicle_daily_checks_issue_idx ON ankle_breaker.vehicle_daily_checks (vehicle_id) WHERE result = 'issue' AND resolved_at IS NULL;

-- ── 정비 일정 완료 → 정비 이력(04) ──
CREATE TABLE ankle_breaker.shuttle_maintenance_done (
    event_id     BIGINT NOT NULL REFERENCES ankle_breaker.schedule_events (id) ON DELETE CASCADE,
    occur_date   DATE   NOT NULL,
    record_id    BIGINT NOT NULL UNIQUE REFERENCES ankle_breaker.vehicle_maintenance_records (id) ON DELETE CASCADE,
    PRIMARY KEY (event_id, occur_date)
);
