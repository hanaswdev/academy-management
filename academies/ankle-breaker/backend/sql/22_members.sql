-- 멤버・등록(19_MEMBERS.md), 상담(20_COUNSEL.md). 지점별.
-- 2026-11-27 결정: 결제는 수동 확인(토스 연동은 나중), 개인 수업 시간은 자유 선택 + 충돌 검사(23 이전),
-- 출석은 시간표 수업 창에서 체크, 셔틀 단계는 21에서 더한다.

-- ── 가족(가족 할인 14) ──
CREATE TABLE ankle_breaker.families (
    id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    branch_id   BIGINT       NOT NULL REFERENCES admin.branches (id),
    name        VARCHAR(50)  NOT NULL,
    created_at  TIMESTAMPTZ  NOT NULL DEFAULT now()
);
CREATE INDEX families_branch_idx ON ankle_breaker.families (branch_id);

-- ── 상담 ──
CREATE TABLE ankle_breaker.counsels (
    id                     BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    branch_id              BIGINT        NOT NULL REFERENCES admin.branches (id),
    counseled_at           TIMESTAMPTZ   NOT NULL,
    channel                VARCHAR(10)   NOT NULL DEFAULT 'phone' CHECK (channel IN ('phone', 'visit', 'kakao', 'other')),
    counselor_name         VARCHAR(50)   NOT NULL,
    phone                  VARCHAR(20)   NOT NULL,
    relation               VARCHAR(10)   NOT NULL CHECK (relation IN ('self', 'father', 'mother', 'grandfather', 'grandmother', 'other')),
    student_name           VARCHAR(50)   NOT NULL,
    student_birth_date     DATE,
    student_gender         VARCHAR(10)   CHECK (student_gender IN ('male', 'female')),
    student_phone          VARCHAR(20),
    source                 VARCHAR(20)   NOT NULL CHECK (source IN ('kakao', 'youtube', 'instagram', 'naver', 'web', 'referral', 'brochure', 'banner', 'walk_in', 'other')),
    source_ref_type        VARCHAR(10)   CHECK (source_ref_type IN ('brochure', 'banner')),
    source_ref_id          BIGINT,
    interest               VARCHAR(100),
    content                TEXT,
    staff_id               BIGINT        REFERENCES ankle_breaker.staff (id) ON DELETE SET NULL,
    next_contact_on        DATE,
    status                 VARCHAR(20)   NOT NULL DEFAULT 'consulting' CHECK (status IN ('consulting', 'trial_scheduled', 'registered', 'not_registered')),
    not_registered_reason  VARCHAR(255),
    member_id              BIGINT        REFERENCES ankle_breaker.members (id) ON DELETE SET NULL,
    privacy_agreed_at      TIMESTAMPTZ,
    created_by             BIGINT        REFERENCES ankle_breaker.staff (id) ON DELETE SET NULL,
    created_at             TIMESTAMPTZ   NOT NULL DEFAULT now(),
    updated_at             TIMESTAMPTZ   NOT NULL DEFAULT now()
);
CREATE INDEX counsels_branch_idx ON ankle_breaker.counsels (branch_id, counseled_at DESC);
CREATE INDEX counsels_phone_idx ON ankle_breaker.counsels (phone);
CREATE TRIGGER counsels_updated_at BEFORE UPDATE ON ankle_breaker.counsels
    FOR EACH ROW EXECUTE FUNCTION ankle_breaker.set_updated_at();

CREATE TABLE ankle_breaker.counsel_notes (
    id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    counsel_id  BIGINT       NOT NULL REFERENCES ankle_breaker.counsels (id) ON DELETE CASCADE,
    noted_at    TIMESTAMPTZ  NOT NULL,
    content     TEXT         NOT NULL,
    staff_id    BIGINT       REFERENCES ankle_breaker.staff (id) ON DELETE SET NULL,
    created_at  TIMESTAMPTZ  NOT NULL DEFAULT now()
);
CREATE INDEX counsel_notes_counsel_idx ON ankle_breaker.counsel_notes (counsel_id, noted_at);

-- ── 멤버: 18에서 만든 기본 항목에 더한다 ──
ALTER TABLE ankle_breaker.members
    ADD COLUMN school                    VARCHAR(50),
    ADD COLUMN grade                     VARCHAR(20),
    ADD COLUMN address                   VARCHAR(255),
    ADD COLUMN address_detail            VARCHAR(255),
    ADD COLUMN family_id                 BIGINT REFERENCES ankle_breaker.families (id) ON DELETE SET NULL,
    ADD COLUMN source                    VARCHAR(20),
    ADD COLUMN counsel_id                BIGINT REFERENCES ankle_breaker.counsels (id) ON DELETE SET NULL,
    ADD COLUMN privacy_agreed_at         TIMESTAMPTZ,
    ADD COLUMN privacy_agree_method      VARCHAR(10) CHECK (privacy_agree_method IN ('in_person', 'message')),
    ADD COLUMN guardian_consent_at       TIMESTAMPTZ,
    ADD COLUMN marketing_agreed_at       TIMESTAMPTZ,
    ADD COLUMN kakao_channel_joined      BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN kakao_channel_checked_at  TIMESTAMPTZ;
CREATE INDEX members_phone_idx ON ankle_breaker.members (phone);
CREATE INDEX members_family_idx ON ankle_breaker.members (family_id);

-- ── 수강 등록 ──
-- 개인 수업 2명 이상: 멤버마다 한 행, 대표 결제 행(payer_enrollment_id IS NULL)이 결제・환불을 맡는다.
-- 함께 듣는 행은 payer_enrollment_id로 대표 행을 가리키고 상태는 대표 행을 따른다.
CREATE TABLE ankle_breaker.enrollments (
    id                       BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    branch_id                BIGINT        NOT NULL REFERENCES admin.branches (id),
    member_id                BIGINT        NOT NULL REFERENCES ankle_breaker.members (id),
    payer_enrollment_id      BIGINT        REFERENCES ankle_breaker.enrollments (id) ON DELETE CASCADE,
    class_kind               VARCHAR(10)   NOT NULL CHECK (class_kind IN ('group', 'private')),
    group_class_id           BIGINT        REFERENCES ankle_breaker.group_classes (id),
    coach_id                 BIGINT        REFERENCES ankle_breaker.staff (id),
    students_per_coach       SMALLINT      CHECK (students_per_coach IN (1, 2, 3, 5, 10)),
    is_trial                 BOOLEAN       NOT NULL DEFAULT false,
    session_count            SMALLINT      NOT NULL CHECK (session_count > 0),
    unit_price               INTEGER       NOT NULL DEFAULT 0 CHECK (unit_price >= 0),
    list_amount              INTEGER       NOT NULL DEFAULT 0,
    session_discount_rate    NUMERIC(5,2)  NOT NULL DEFAULT 0,
    session_discount_amount  INTEGER       NOT NULL DEFAULT 0,
    prepay_applied           BOOLEAN       NOT NULL DEFAULT false,
    family_policy_id         BIGINT        REFERENCES ankle_breaker.discount_policies (id) ON DELETE SET NULL,
    family_discount_amount   INTEGER       NOT NULL DEFAULT 0,
    manual_policy_id         BIGINT        REFERENCES ankle_breaker.discount_policies (id) ON DELETE SET NULL,
    manual_discount_amount   INTEGER       NOT NULL DEFAULT 0,
    manual_discount_reason   VARCHAR(255),
    total_amount             INTEGER       NOT NULL DEFAULT 0 CHECK (total_amount >= 0),
    payment_method           VARCHAR(10)   CHECK (payment_method IN ('online', 'transfer', 'card', 'cash')),
    paid_on                  DATE,
    paid_method              VARCHAR(10)   CHECK (paid_method IN ('toss', 'transfer', 'card', 'cash')),
    status                   VARCHAR(20)   NOT NULL DEFAULT 'waiting_payment'
                             CHECK (status IN ('waiting_payment', 'paid', 'completed', 'refunded', 'cancelled')),
    start_date               DATE          NOT NULL,
    end_date                 DATE          NOT NULL,
    memo                     VARCHAR(255),
    created_by               BIGINT        REFERENCES ankle_breaker.staff (id) ON DELETE SET NULL,
    created_at               TIMESTAMPTZ   NOT NULL DEFAULT now(),
    updated_at               TIMESTAMPTZ   NOT NULL DEFAULT now(),
    CHECK (class_kind = 'private' OR group_class_id IS NOT NULL),
    CHECK (class_kind = 'group' OR (coach_id IS NOT NULL AND students_per_coach IS NOT NULL))
);
CREATE INDEX enrollments_member_idx ON ankle_breaker.enrollments (member_id);
CREATE INDEX enrollments_branch_idx ON ankle_breaker.enrollments (branch_id, status);
CREATE INDEX enrollments_payer_idx ON ankle_breaker.enrollments (payer_enrollment_id);
CREATE TRIGGER enrollments_updated_at BEFORE UPDATE ON ankle_breaker.enrollments
    FOR EACH ROW EXECUTE FUNCTION ankle_breaker.set_updated_at();

-- 회차. 옮긴 회차(보강・이월・휴강 연장)는 원래 행의 status를 바꾸고 새 행(kind)을 같은 seq로 만든다.
--   status: active(수업할/한 회차) · makeup_out(결석-보강) · carryover_out(결석-이월) · carryover_pending(이월 대기)
--           · cancelled_out(휴강 → 연장) · extend_pending(휴강, 연장할 날짜 없음) · expired(이월 기한 지나 소멸) · cancelled(등록 취소・환불)
--   kind: regular · makeup · carryover · extended
CREATE TABLE ankle_breaker.enrollment_sessions (
    id                  BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    enrollment_id       BIGINT        NOT NULL REFERENCES ankle_breaker.enrollments (id) ON DELETE CASCADE,
    session_id          BIGINT        REFERENCES ankle_breaker.class_sessions (id),
    seq                 SMALLINT      NOT NULL,
    kind                VARCHAR(10)   NOT NULL DEFAULT 'regular' CHECK (kind IN ('regular', 'makeup', 'carryover', 'extended')),
    status              VARCHAR(20)   NOT NULL DEFAULT 'active'
                        CHECK (status IN ('active', 'makeup_out', 'carryover_out', 'carryover_pending', 'cancelled_out', 'extend_pending', 'expired', 'cancelled')),
    attendance          VARCHAR(10)   CHECK (attendance IN ('present', 'absent')),
    attendance_at       TIMESTAMPTZ,
    attendance_by       BIGINT        REFERENCES ankle_breaker.staff (id) ON DELETE SET NULL,
    carryover_deadline  DATE,
    moved_from_id       BIGINT        REFERENCES ankle_breaker.enrollment_sessions (id) ON DELETE SET NULL,
    created_at          TIMESTAMPTZ   NOT NULL DEFAULT now(),
    CHECK (session_id IS NOT NULL OR status IN ('carryover_pending', 'extend_pending', 'expired', 'cancelled'))
);
CREATE INDEX enrollment_sessions_enrollment_idx ON ankle_breaker.enrollment_sessions (enrollment_id, seq);
CREATE INDEX enrollment_sessions_session_idx ON ankle_breaker.enrollment_sessions (session_id);
CREATE INDEX enrollment_sessions_deadline_idx ON ankle_breaker.enrollment_sessions (carryover_deadline) WHERE status = 'carryover_pending';

CREATE TABLE ankle_breaker.enrollment_changes (
    id                     BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    enrollment_session_id  BIGINT        NOT NULL REFERENCES ankle_breaker.enrollment_sessions (id) ON DELETE CASCADE,
    change_type            VARCHAR(10)   NOT NULL CHECK (change_type IN ('makeup', 'carryover')),
    reason                 VARCHAR(255),
    proof_file_id          BIGINT        REFERENCES ankle_breaker.files (id) ON DELETE SET NULL,
    is_exception           BOOLEAN       NOT NULL DEFAULT false,
    exception_reason       VARCHAR(255),
    created_by             BIGINT        REFERENCES ankle_breaker.staff (id) ON DELETE SET NULL,
    created_at             TIMESTAMPTZ   NOT NULL DEFAULT now()
);
CREATE INDEX enrollment_changes_session_idx ON ankle_breaker.enrollment_changes (enrollment_session_id);

CREATE TABLE ankle_breaker.refunds (
    id               BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    enrollment_id    BIGINT        NOT NULL UNIQUE REFERENCES ankle_breaker.enrollments (id) ON DELETE CASCADE,
    paid_amount      INTEGER       NOT NULL,
    penalty_amount   INTEGER       NOT NULL,
    used_sessions    SMALLINT      NOT NULL,
    used_amount      INTEGER       NOT NULL,
    calc_amount      INTEGER       NOT NULL,
    refund_amount    INTEGER       NOT NULL CHECK (refund_amount >= 0),
    adjust_reason    VARCHAR(255),
    method           VARCHAR(10)   NOT NULL CHECK (method IN ('toss', 'transfer', 'card', 'cash')),
    refunded_on      DATE          NOT NULL,
    created_by       BIGINT        REFERENCES ankle_breaker.staff (id) ON DELETE SET NULL,
    created_at       TIMESTAMPTZ   NOT NULL DEFAULT now()
);
