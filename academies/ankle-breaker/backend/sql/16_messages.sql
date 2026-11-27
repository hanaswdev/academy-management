-- 메시지 공통 모듈: 메시지 관리 (27_MESSAGE_TEMPLATES.md), 발송현황 (26_MESSAGE_HISTORY.md), 00_COMMON.md §6.3
-- 템플릿은 학원 공통(카카오 발신 프로필이 하나). 각 기능은 트리거 코드로 발송을 요청한다.

CREATE TABLE ankle_breaker.message_templates (
    id                  BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    trigger_code        VARCHAR(50)  NOT NULL UNIQUE,
    title               VARCHAR(100) NOT NULL,
    channel             VARCHAR(10)  NOT NULL CHECK (channel IN ('ata', 'bms', 'sms')),   -- 알림톡 / 브랜드 메시지 / 문자(SMS・LMS 자동)
    feature             VARCHAR(50),                         -- 사용 기능(표시용, 예: "10 렌탈")
    description         VARCHAR(255),                        -- 언제 발송되는지
    content             TEXT         NOT NULL DEFAULT '',    -- #{변수} 포함. 알림톡은 솔라피 템플릿에서 불러온다
    buttons             JSONB        NOT NULL DEFAULT '[]',  -- [{name, type, url_mobile, url_pc}]
    variables           TEXT[]       NOT NULL DEFAULT '{}',  -- 본문・버튼의 변수 이름(#{} 없이)
    solapi_template_id  VARCHAR(100),
    review_status       VARCHAR(20)  NOT NULL DEFAULT 'none'
        CHECK (review_status IN ('none', 'pending', 'approved', 'rejected')),
    targeting           CHAR(1)      CHECK (targeting IN ('M', 'N', 'I')),               -- 브랜드 메시지
    fallback_enabled    BOOLEAN      NOT NULL DEFAULT true,  -- 알림톡 실패 시 문자로 대체 발송
    fallback_content    TEXT,                                -- 비우면 알림톡 본문을 그대로
    auto_send           BOOLEAN      NOT NULL DEFAULT false,
    is_active           BOOLEAN      NOT NULL DEFAULT true,
    sort_order          INTEGER      NOT NULL DEFAULT 0,
    synced_at           TIMESTAMPTZ,                         -- 솔라피에서 불러온 시각
    created_at          TIMESTAMPTZ  NOT NULL DEFAULT now(),
    updated_at          TIMESTAMPTZ  NOT NULL DEFAULT now()
);
CREATE TRIGGER message_templates_updated_at BEFORE UPDATE ON ankle_breaker.message_templates
    FOR EACH ROW EXECUTE FUNCTION ankle_breaker.set_updated_at();

CREATE TABLE ankle_breaker.message_logs (
    id                  BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    branch_id           BIGINT       REFERENCES admin.branches (id),
    template_id         BIGINT       REFERENCES ankle_breaker.message_templates (id) ON DELETE SET NULL,
    trigger_code        VARCHAR(50),
    template_title      VARCHAR(100),
    channel             VARCHAR(10)  NOT NULL CHECK (channel IN ('ata', 'bms', 'sms', 'lms')),
    member_id           BIGINT,                              -- 멤버(19)를 만들 때 FK
    recipient_name      VARCHAR(50),
    recipient_phone     VARCHAR(20),                         -- 2년 뒤 파기(NULL)
    subject             VARCHAR(100),
    content             TEXT,                                -- 변수를 채운 본문. 2년 뒤 파기
    buttons             JSONB        NOT NULL DEFAULT '[]',
    variables           JSONB,                               -- 채운 변수(재발송용). 2년 뒤 파기
    source_type         VARCHAR(40),
    source_id           BIGINT,
    status              VARCHAR(20)  NOT NULL DEFAULT 'queued'
        CHECK (status IN ('queued', 'sent', 'failed', 'fallback_sent', 'scheduled', 'cancelled')),
    solapi_message_id   VARCHAR(100),
    solapi_group_id     VARCHAR(100),
    fail_code           VARCHAR(50),
    fail_reason         VARCHAR(255),
    fallback_status     VARCHAR(20)  CHECK (fallback_status IN ('sent', 'failed')),
    scheduled_at        TIMESTAMPTZ,
    sent_at             TIMESTAMPTZ,
    result_checked_at   TIMESTAMPTZ,
    resend_of_id        BIGINT       REFERENCES ankle_breaker.message_logs (id) ON DELETE SET NULL,
    is_test             BOOLEAN      NOT NULL DEFAULT false,
    sent_by             BIGINT       REFERENCES ankle_breaker.staff (id) ON DELETE SET NULL,  -- NULL = 시스템
    cost                INTEGER,
    anonymized_at       TIMESTAMPTZ,
    created_at          TIMESTAMPTZ  NOT NULL DEFAULT now(),
    updated_at          TIMESTAMPTZ  NOT NULL DEFAULT now()
);
CREATE INDEX message_logs_branch_idx ON ankle_breaker.message_logs (branch_id, created_at DESC);
CREATE INDEX message_logs_source_idx ON ankle_breaker.message_logs (source_type, source_id);
CREATE INDEX message_logs_pending_idx ON ankle_breaker.message_logs (status) WHERE status IN ('queued', 'scheduled');
CREATE TRIGGER message_logs_updated_at BEFORE UPDATE ON ankle_breaker.message_logs
    FOR EACH ROW EXECUTE FUNCTION ankle_breaker.set_updated_at();

-- 기본 트리거 (27 기본 트리거 목록 초안). 알림톡 본문은 솔라피 검수 후 템플릿 ID를 넣고 불러온다. 자동 발송은 꺼 둔다.
INSERT INTO ankle_breaker.message_templates (trigger_code, title, channel, feature, description, variables, sort_order) VALUES
    ('COUNSEL_CHANNEL_GUIDE', '채널 가입 안내', 'ata', '20 상담', '수동', '{이름,채널링크}', 1),
    ('MEMBER_WELCOME', '멤버 가입 / 수신 동의 안내', 'ata', '19 멤버', '멤버 등록 시(비대면)', '{이름,동의링크}', 2),
    ('TRIAL_CONFIRMED', '체험 수업 안내', 'ata', '19 멤버', '체험 등록 시', '{이름,수업명,일시,준비물}', 3),
    ('ENROLLMENT_PAYMENT_REQUEST', '수강료 결제 안내', 'ata', '19 수강 등록', '온라인 결제 등록 시', '{이름,수업명,기간,회차,금액,결제링크}', 4),
    ('ENROLLMENT_PAID', '수강료 결제 완료', 'ata', '19 수강 등록', '결제 확인 시', '{이름,수업명,금액}', 5),
    ('ENROLLMENT_RENEWAL', '재등록 안내', 'ata', '19, 30', '남은 회차 2회 이하(수동)', '{이름,수업명,남은회차}', 6),
    ('MAKEUP_CONFIRMED', '보강 확정 안내', 'ata', '19 보강', '보강 확정 시', '{이름,원래일시,보강일시}', 7),
    ('CARRYOVER_CONFIRMED', '이월 확정 안내', 'ata', '19 이월', '이월 확정 시', '{이름,원래일시,이월일시}', 8),
    ('REFUND_COMPLETED', '환불 완료 안내', 'ata', '19 환불', '환불 처리 시', '{이름,환불금액}', 9),
    ('CLASS_CANCELLED', '휴강 안내', 'ata', '17 시간표', '휴강 처리 시(선택)', '{수업명,일시,사유}', 10),
    ('ATTENDANCE_ABSENT', '결석 알림', 'ata', '24 출석', '결석 체크 시(선택)', '{이름,수업명,일시}', 11),
    ('SHUTTLE_DROPPED', '셔틀 하차 알림', 'ata', '21 셔틀', '하차 체크 시(선택)', '{이름,하차시각,장소}', 12),
    ('RENTAL_DEPOSIT_REQUEST', '대관 예약금 입금 안내', 'ata', '10 렌탈', '온라인 예약 저장 시', '{예약자,일시,코트,총액,예약금,결제링크,이용규칙,대관절차}', 13),
    ('RENTAL_DEPOSIT_PAID', '대관 예약 확정', 'ata', '10 렌탈', '예약금 확인 시', '{예약자,일시,잔금}', 14),
    ('RENTAL_BALANCE_REQUEST', '대관 잔금 입금 안내', 'ata', '10 렌탈', '이용 1시간 전(예약 발송)', '{예약자,잔금,결제링크}', 15),
    ('RENTAL_BALANCE_PAID', '대관 잔금 입금 확인', 'ata', '10 렌탈', '잔금 확인 시', '{예약자,금액}', 16),
    ('RENTAL_CANCELLED_BY_ACADEMY', '대관 취소・환불 안내(학원 사정)', 'ata', '10 렌탈', '학원 사정 취소 시', '{예약자,일시,환불금액,사유}', 17),
    ('MATCH_NOTICE', '대회 일정 공지', 'ata', '12 대회', '수동', '{대회명,일시,장소,집결시간,준비물,공지사항}', 18),
    ('MATCH_FEE_REQUEST', '대회 참가비 안내', 'ata', '12 대회', '수동', '{대회명,참가비,동반자참가비,결제링크}', 19),
    ('MATCH_FEE_PAID', '대회 참가비 입금 확인', 'ata', '12 대회', '결제 확인 시', '{대회명,금액}', 20),
    ('UNIFORM_PAYMENT_REQUEST', '유니폼 대금 안내', 'ata', '18 유니폼', '수동', '{이름,품목,금액,결제링크}', 21),
    ('UNIFORM_PAID', '유니폼 입금 확인', 'ata', '18 유니폼', '입금 확인 시', '{이름,품목,금액}', 22),
    ('UNIFORM_ARRIVED', '유니폼 입고(수령) 안내', 'ata', '18 유니폼', '입고 완료 시', '{이름,수령방법}', 23),
    ('PRICE_TABLE', '수업 가격표 안내', 'ata', '14, 15', '수동(상담 후)', '{가격표}', 24),
    ('MARKETING_GENERAL', '광고성 안내(이벤트・모집)', 'bms', '대량 발송', '수동', '{}', 25);
