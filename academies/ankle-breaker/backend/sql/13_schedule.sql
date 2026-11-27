-- 학원일정 공통 모듈 (29_SCHEDULE.md, 00_COMMON.md §6.2)
-- 원천이 없는 일정(휴원・행사・회의・공지・차량 정비・기타)만 저장한다. 다른 기능의 일정은 조회할 때 원천에서 모은다.

CREATE TABLE ankle_breaker.schedule_events (
    id                      BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    branch_id               BIGINT       NOT NULL REFERENCES admin.branches (id),
    type                    VARCHAR(20)  NOT NULL
        CHECK (type IN ('closure', 'event', 'meeting', 'notice', 'vehicle_maintenance', 'etc')),
    title                   VARCHAR(100) NOT NULL,
    content                 TEXT,
    all_day                 BOOLEAN      NOT NULL DEFAULT true,
    start_date              DATE         NOT NULL,
    end_date                DATE         NOT NULL,
    start_time              TIME,                       -- 하루 종일이면 NULL
    end_time                TIME,
    repeat_rule             VARCHAR(10)  NOT NULL DEFAULT 'none' CHECK (repeat_rule IN ('none', 'weekly', 'monthly')),
    repeat_until            DATE,                       -- 반복 종료일(포함). NULL이면 끝없이
    -- "이 일정만" 바꾼 회차는 원래 반복에서 빼고(schedule_event_skips) 따로 한 건으로 만든다
    parent_id               BIGINT       REFERENCES ankle_breaker.schedule_events (id) ON DELETE SET NULL,
    original_date           DATE,
    audience                VARCHAR(10)  NOT NULL DEFAULT 'all' CHECK (audience IN ('all', 'coach', 'staff')),
    audience_staff_ids      BIGINT[]     NOT NULL DEFAULT '{}',
    vehicle_id              BIGINT       REFERENCES ankle_breaker.vehicles (id) ON DELETE SET NULL,
    maintenance_item_ids    BIGINT[]     NOT NULL DEFAULT '{}',
    shop_id                 BIGINT       REFERENCES ankle_breaker.vehicle_shops (id) ON DELETE SET NULL,
    created_by              BIGINT       REFERENCES ankle_breaker.staff (id) ON DELETE SET NULL,
    updated_by              BIGINT       REFERENCES ankle_breaker.staff (id) ON DELETE SET NULL,
    created_at              TIMESTAMPTZ  NOT NULL DEFAULT now(),
    updated_at              TIMESTAMPTZ  NOT NULL DEFAULT now(),
    CHECK (end_date >= start_date),
    CHECK (all_day OR (start_time IS NOT NULL AND end_time IS NOT NULL)),
    CHECK (repeat_until IS NULL OR repeat_until >= start_date)
);

CREATE INDEX schedule_events_branch_idx ON ankle_breaker.schedule_events (branch_id, start_date);
CREATE TRIGGER schedule_events_updated_at BEFORE UPDATE ON ankle_breaker.schedule_events
    FOR EACH ROW EXECUTE FUNCTION ankle_breaker.set_updated_at();

-- 반복 일정에서 뺀 회차(회차 시작일)
CREATE TABLE ankle_breaker.schedule_event_skips (
    event_id    BIGINT NOT NULL REFERENCES ankle_breaker.schedule_events (id) ON DELETE CASCADE,
    occur_date  DATE   NOT NULL,
    PRIMARY KEY (event_id, occur_date)
);

-- 공휴일 연 단위 캐시. source: api(특일 정보) / library(holidays 라이브러리 계산은 저장하지 않음)
CREATE TABLE ankle_breaker.holiday_cache (
    year        SMALLINT     PRIMARY KEY,
    source      VARCHAR(10)  NOT NULL,
    holidays    JSONB        NOT NULL,
    fetched_at  TIMESTAMPTZ  NOT NULL DEFAULT now()
);
