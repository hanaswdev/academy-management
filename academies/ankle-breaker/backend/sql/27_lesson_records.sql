-- 수강생(24_COACH_STUDENTS.md): 출석(지각・메모・사후 수정 사유), 레슨 기록, 신체 기록, 과목별 진도, 클래스 체크리스트 확인.
-- 2026-11-27 결정: 출석은 시간표 수업 창(17)과 코치 화면(24) 둘 다에서 체크한다. 지각은 출석으로 센다.

-- ── 출석 ── attendance_at / attendance_by 가 체크 일시・체크한 사람(checked_at / checked_by)
ALTER TABLE ankle_breaker.enrollment_sessions DROP CONSTRAINT enrollment_sessions_attendance_check;
ALTER TABLE ankle_breaker.enrollment_sessions
    ADD CONSTRAINT enrollment_sessions_attendance_check CHECK (attendance IN ('present', 'late', 'absent')),
    ADD COLUMN attendance_note    VARCHAR(200),
    ADD COLUMN attendance_reason  VARCHAR(255);   -- 수업 날이 지난 뒤 매니저 이상이 바꾼 사유(마지막 수정)

-- ── 레슨 기록: 회차 × 과목 한 행 ──
CREATE TABLE ankle_breaker.lesson_records (
    id                     BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    branch_id              BIGINT        NOT NULL REFERENCES admin.branches (id),
    enrollment_session_id  BIGINT        NOT NULL REFERENCES ankle_breaker.enrollment_sessions (id) ON DELETE CASCADE,
    member_id              BIGINT        NOT NULL REFERENCES ankle_breaker.members (id) ON DELETE CASCADE,
    coach_id               BIGINT        REFERENCES ankle_breaker.staff (id) ON DELETE SET NULL,
    subject_id             BIGINT        NOT NULL REFERENCES ankle_breaker.curriculum_subjects (id),
    step_id                BIGINT        REFERENCES ankle_breaker.curriculum_steps (id) ON DELETE SET NULL,
    score                  SMALLINT      CHECK (score BETWEEN 0 AND 100),
    note                   VARCHAR(500),
    lesson_date            DATE          NOT NULL,
    created_by             BIGINT        REFERENCES ankle_breaker.staff (id) ON DELETE SET NULL,
    created_at             TIMESTAMPTZ   NOT NULL DEFAULT now(),
    updated_at             TIMESTAMPTZ   NOT NULL DEFAULT now(),
    UNIQUE (enrollment_session_id, subject_id)
);
CREATE INDEX lesson_records_member_idx ON ankle_breaker.lesson_records (member_id, lesson_date);
CREATE TRIGGER lesson_records_updated_at BEFORE UPDATE ON ankle_breaker.lesson_records
    FOR EACH ROW EXECUTE FUNCTION ankle_breaker.set_updated_at();

-- ── 신체 기록: 하루 한 행 ──
CREATE TABLE ankle_breaker.member_body_records (
    id           BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    member_id    BIGINT        NOT NULL REFERENCES ankle_breaker.members (id) ON DELETE CASCADE,
    measured_on  DATE          NOT NULL,
    height_cm    NUMERIC(4,1)  CHECK (height_cm > 0),
    weight_kg    NUMERIC(4,1)  CHECK (weight_kg > 0),
    recorded_by  BIGINT        REFERENCES ankle_breaker.staff (id) ON DELETE SET NULL,
    created_at   TIMESTAMPTZ   NOT NULL DEFAULT now(),
    UNIQUE (member_id, measured_on),
    CHECK (height_cm IS NOT NULL OR weight_kg IS NOT NULL)
);

-- ── 과목별 현재 step ──
CREATE TABLE ankle_breaker.member_subject_progress (
    member_id        BIGINT       NOT NULL REFERENCES ankle_breaker.members (id) ON DELETE CASCADE,
    subject_id       BIGINT       NOT NULL REFERENCES ankle_breaker.curriculum_subjects (id) ON DELETE CASCADE,
    current_step_id  BIGINT       REFERENCES ankle_breaker.curriculum_steps (id) ON DELETE SET NULL,
    updated_by       BIGINT       REFERENCES ankle_breaker.staff (id) ON DELETE SET NULL,
    updated_at       TIMESTAMPTZ  NOT NULL DEFAULT now(),
    PRIMARY KEY (member_id, subject_id)
);

-- ── 클래스 체크리스트 확인(하루 한 번) ──
CREATE TABLE ankle_breaker.class_guideline_reads (
    staff_id  BIGINT       NOT NULL REFERENCES ankle_breaker.staff (id) ON DELETE CASCADE,
    read_on   DATE         NOT NULL,
    read_at   TIMESTAMPTZ  NOT NULL DEFAULT now(),
    PRIMARY KEY (staff_id, read_on)
);
