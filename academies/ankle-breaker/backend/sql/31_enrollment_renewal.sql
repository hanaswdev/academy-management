-- 결제로 재등록 (2026-11-30, 19_MEMBERS.md "결제로 재등록")
-- 재등록 안내(브랜드 메시지)의 [재등록] 버튼 → /app/renew/{재등록코드}에서 다음 수강을 확인하고 결제하면
-- 같은 수업・같은 배치의 다음 날짜로 이어서 등록된다. 코드는 평문을 저장하지 않고 SHA-256만 둔다.

CREATE TABLE ankle_breaker.enrollment_renewal_requests (
    id                BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    enrollment_id     BIGINT       NOT NULL REFERENCES ankle_breaker.enrollments (id) ON DELETE CASCADE,
    token_hash        CHAR(64)     NOT NULL UNIQUE,
    expires_at        TIMESTAMPTZ  NOT NULL,          -- 지금 수강의 마지막 수업일이 끝날 때
    used_at           TIMESTAMPTZ,                    -- 재등록을 신청했거나 새 안내로 무효가 된 시각
    new_enrollment_id BIGINT       REFERENCES ankle_breaker.enrollments (id) ON DELETE SET NULL,
    requested_ip      INET,
    requested_ua      VARCHAR(512),
    created_by        BIGINT       REFERENCES ankle_breaker.staff (id) ON DELETE SET NULL,
    created_at        TIMESTAMPTZ  NOT NULL DEFAULT now()
);
CREATE INDEX enrollment_renewal_requests_enrollment_idx ON ankle_breaker.enrollment_renewal_requests (enrollment_id, created_at DESC);

-- 재등록 안내에 [재등록] 버튼(웹 링크)을 단다. 직원이 고친 본문은 안내 문장만 바꾼다.
UPDATE ankle_breaker.message_templates
   SET content = replace(content, '계속 수강하시려면 남은 회차가 끝나기 전에 재등록해 주세요.',
                         E'아래 [재등록] 버튼에서 다음 수강 내용을 확인하고 결제하시면\n같은 수업으로 이어서 등록됩니다.'),
       buttons = '[{"name": "재등록", "type": "WL", "url_mobile": "https://ankle-breaker.sports-academy.net/app/renew/#{재등록코드}", "url_pc": "https://ankle-breaker.sports-academy.net/app/renew/#{재등록코드}"}]',
       variables = '{학원명,지점명,이름,수업명,남은회차,지점연락처,재등록코드}'
 WHERE trigger_code = 'ENROLLMENT_RENEWAL' AND channel = 'bms';
