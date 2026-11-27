-- 수업관리: 그룹 수업 (16_CLASS_GROUP.md), 수업시간표 (17_CLASS_SCHEDULE.md). 모두 지점별.

-- 그룹 수업. 이름(title)은 저장하지 않고 {name} {level 한글} {코치 이름}으로 만든다.
CREATE TABLE ankle_breaker.group_classes (
    id             BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    branch_id      BIGINT        NOT NULL REFERENCES admin.branches (id),
    name           VARCHAR(50)   NOT NULL,                       -- class name: 새싹반, 초등반, 초등팀 …
    class_type     VARCHAR(10)   NOT NULL CHECK (class_type IN ('hobby', 'advanced')),
    level          VARCHAR(20)   CHECK (level IN ('lower', 'upper', 'beginner', 'intermediate', 'advanced')),
    duration_min   SMALLINT      NOT NULL CHECK (duration_min BETWEEN 10 AND 300),
    age_min        SMALLINT      NOT NULL CHECK (age_min BETWEEN 0 AND 100),
    age_max        SMALLINT      CHECK (age_max IS NULL OR age_max >= age_min),   -- NULL = 이상
    capacity       SMALLINT      NOT NULL CHECK (capacity > 0),
    coach_id       BIGINT        NOT NULL REFERENCES ankle_breaker.staff (id),
    price_plan_id  BIGINT        NOT NULL REFERENCES ankle_breaker.group_price_plans (id),
    description    VARCHAR(500),
    is_active      BOOLEAN       NOT NULL DEFAULT true,
    created_at     TIMESTAMPTZ   NOT NULL DEFAULT now(),
    updated_at     TIMESTAMPTZ   NOT NULL DEFAULT now(),
    CHECK (class_type = 'hobby' OR level IS NULL)                -- advanced(team)는 level 없음
);
CREATE INDEX group_classes_branch_idx ON ankle_breaker.group_classes (branch_id);
CREATE TRIGGER group_classes_updated_at BEFORE UPDATE ON ankle_breaker.group_classes
    FOR EACH ROW EXECUTE FUNCTION ankle_breaker.set_updated_at();

-- 기본 과목(날짜별 수업의 기본값)
CREATE TABLE ankle_breaker.group_class_subjects (
    group_class_id  BIGINT   NOT NULL REFERENCES ankle_breaker.group_classes (id) ON DELETE CASCADE,
    subject_id      BIGINT   NOT NULL REFERENCES ankle_breaker.curriculum_subjects (id),
    sort_order      INTEGER  NOT NULL DEFAULT 0,
    PRIMARY KEY (group_class_id, subject_id)
);

-- 시간표 표시 범위(지점 설정)
CREATE TABLE ankle_breaker.class_schedule_settings (
    branch_id   BIGINT       PRIMARY KEY REFERENCES admin.branches (id),
    view_start  TIME         NOT NULL DEFAULT '09:00',
    view_end    TIME         NOT NULL DEFAULT '23:00',
    updated_at  TIMESTAMPTZ  NOT NULL DEFAULT now(),
    CHECK (view_end > view_start)
);
CREATE TRIGGER class_schedule_settings_updated_at BEFORE UPDATE ON ankle_breaker.class_schedule_settings
    FOR EACH ROW EXECUTE FUNCTION ankle_breaker.set_updated_at();

-- 반복 배치: 매주 weekday(1 월 ~ 7 일) start_time에 court에서. start_date ~ end_date(NULL = 계속).
-- 날짜별 수업(class_sessions)은 generated_until까지 미리 만들어 두고 매일 늘린다(6개월 앞까지, 2026-11-26 결정).
CREATE TABLE ankle_breaker.class_slots (
    id               BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    branch_id        BIGINT       NOT NULL REFERENCES admin.branches (id),
    group_class_id   BIGINT       NOT NULL REFERENCES ankle_breaker.group_classes (id),
    weekday          SMALLINT     NOT NULL CHECK (weekday BETWEEN 1 AND 7),
    start_time       TIME         NOT NULL,
    court_id         BIGINT       NOT NULL REFERENCES ankle_breaker.courts (id),
    start_date       DATE         NOT NULL,
    end_date         DATE         CHECK (end_date IS NULL OR end_date >= start_date),
    generated_until  DATE,
    created_by       BIGINT       REFERENCES ankle_breaker.staff (id) ON DELETE SET NULL,
    created_at       TIMESTAMPTZ  NOT NULL DEFAULT now(),
    updated_at       TIMESTAMPTZ  NOT NULL DEFAULT now()
);
CREATE INDEX class_slots_branch_idx ON ankle_breaker.class_slots (branch_id);
CREATE INDEX class_slots_class_idx ON ankle_breaker.class_slots (group_class_id);
CREATE TRIGGER class_slots_updated_at BEFORE UPDATE ON ankle_breaker.class_slots
    FOR EACH ROW EXECUTE FUNCTION ankle_breaker.set_updated_at();

-- 날짜별 실제 수업. 출석(24)・보강・이월(19)은 이 행을 기준으로 한다. 개인 수업(class_kind=private)은 수강 등록(19)이 만든다.
CREATE TABLE ankle_breaker.class_sessions (
    id                BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    branch_id         BIGINT        NOT NULL REFERENCES admin.branches (id),
    class_kind        VARCHAR(10)   NOT NULL CHECK (class_kind IN ('group', 'private')),
    slot_id           BIGINT        REFERENCES ankle_breaker.class_slots (id) ON DELETE CASCADE,
    group_class_id    BIGINT        REFERENCES ankle_breaker.group_classes (id),
    coach_id          BIGINT        NOT NULL REFERENCES ankle_breaker.staff (id),
    court_id          BIGINT        REFERENCES ankle_breaker.courts (id),
    session_date      DATE          NOT NULL,
    start_time        TIME          NOT NULL,
    end_time          TIME          NOT NULL,
    status            VARCHAR(10)   NOT NULL DEFAULT 'scheduled' CHECK (status IN ('scheduled', 'done', 'cancelled')),
    cancel_reason     VARCHAR(255),
    cancelled_at      TIMESTAMPTZ,
    cancelled_by      BIGINT        REFERENCES ankle_breaker.staff (id) ON DELETE SET NULL,
    subjects_set      BOOLEAN       NOT NULL DEFAULT false,   -- false면 그룹 수업의 기본 과목을 쓴다
    created_at        TIMESTAMPTZ   NOT NULL DEFAULT now(),
    updated_at        TIMESTAMPTZ   NOT NULL DEFAULT now(),
    CHECK (end_time > start_time),
    CHECK (class_kind = 'private' OR group_class_id IS NOT NULL),
    UNIQUE (slot_id, session_date)
);
CREATE INDEX class_sessions_branch_date_idx ON ankle_breaker.class_sessions (branch_id, session_date);
CREATE INDEX class_sessions_coach_idx ON ankle_breaker.class_sessions (coach_id, session_date);
CREATE INDEX class_sessions_court_idx ON ankle_breaker.class_sessions (court_id, session_date);
CREATE TRIGGER class_sessions_updated_at BEFORE UPDATE ON ankle_breaker.class_sessions
    FOR EACH ROW EXECUTE FUNCTION ankle_breaker.set_updated_at();

-- 그날 수업할 과목(커리큘럼)
CREATE TABLE ankle_breaker.class_session_subjects (
    session_id  BIGINT   NOT NULL REFERENCES ankle_breaker.class_sessions (id) ON DELETE CASCADE,
    subject_id  BIGINT   NOT NULL REFERENCES ankle_breaker.curriculum_subjects (id),
    step_id     BIGINT   REFERENCES ankle_breaker.curriculum_steps (id) ON DELETE SET NULL,
    sort_order  INTEGER  NOT NULL DEFAULT 0,
    PRIMARY KEY (session_id, subject_id)
);
