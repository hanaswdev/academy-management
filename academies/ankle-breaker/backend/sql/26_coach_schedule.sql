-- 코치 일정(23_COACH_SCHEDULE.md): 코치가 등록하는 개인 일정.
-- type: available(레슨 가능) / unavailable(불가・휴무) / etc(기타 메모).
-- 반복 없음(repeat_weekdays 비어 있음): start_date ~ end_date의 날마다(하루 종일이거나 그날의 start_time ~ end_time).
-- 매주 반복: start_date ~ end_date(NULL = 계속) 가운데 repeat_weekdays(1 월 ~ 7 일, class_slots와 같음) 요일마다.
-- branch_id NULL = 전 지점. 개인 레슨 등록(19)은 unavailable 시간을 막고, available 밖이면 경고한다.
CREATE TABLE ankle_breaker.coach_schedules (
    id               BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    branch_id        BIGINT        REFERENCES admin.branches (id),
    coach_id         BIGINT        NOT NULL REFERENCES ankle_breaker.staff (id) ON DELETE CASCADE,
    type             VARCHAR(12)   NOT NULL CHECK (type IN ('available', 'unavailable', 'etc')),
    title            VARCHAR(100),
    start_date       DATE          NOT NULL,
    end_date         DATE,
    all_day          BOOLEAN       NOT NULL DEFAULT false,
    start_time       TIME,
    end_time         TIME,
    repeat_weekdays  SMALLINT[]    NOT NULL DEFAULT '{}',
    memo             VARCHAR(500),
    created_by       BIGINT        REFERENCES ankle_breaker.staff (id) ON DELETE SET NULL,
    updated_by       BIGINT        REFERENCES ankle_breaker.staff (id) ON DELETE SET NULL,
    created_at       TIMESTAMPTZ   NOT NULL DEFAULT now(),
    updated_at       TIMESTAMPTZ   NOT NULL DEFAULT now(),
    CHECK (end_date IS NOT NULL OR cardinality(repeat_weekdays) > 0),
    CHECK (end_date IS NULL OR end_date >= start_date),
    CHECK (all_day OR (start_time IS NOT NULL AND end_time IS NOT NULL AND end_time > start_time)),
    CHECK (repeat_weekdays <@ ARRAY[1, 2, 3, 4, 5, 6, 7]::SMALLINT[])
);
CREATE INDEX coach_schedules_coach_idx ON ankle_breaker.coach_schedules (coach_id, start_date);
CREATE INDEX coach_schedules_branch_idx ON ankle_breaker.coach_schedules (branch_id, type);
CREATE TRIGGER coach_schedules_updated_at BEFORE UPDATE ON ankle_breaker.coach_schedules
    FOR EACH ROW EXECUTE FUNCTION ankle_breaker.set_updated_at();
