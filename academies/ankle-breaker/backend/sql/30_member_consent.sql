-- 비대면 동의 (2026-11-30, 19_MEMBERS.md "비대면 동의")
-- 동의 방법이 "메시지"인 멤버에게 동의 링크(/app/agree/{동의코드})를 알림톡으로 보내고,
-- 멤버(보호자)가 링크에서 동의하면 동의 일시를 기록한다. 코드는 평문을 저장하지 않고 SHA-256만 둔다.

CREATE TABLE ankle_breaker.member_consent_requests (
    id           BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    member_id    BIGINT       NOT NULL REFERENCES ankle_breaker.members (id) ON DELETE CASCADE,
    token_hash   CHAR(64)     NOT NULL UNIQUE,
    expires_at   TIMESTAMPTZ  NOT NULL,
    used_at      TIMESTAMPTZ,                 -- 동의했거나 새 요청으로 무효가 된 시각
    agreed       BOOLEAN      NOT NULL DEFAULT false,
    agreed_ip    INET,
    agreed_ua    VARCHAR(512),
    created_by   BIGINT       REFERENCES ankle_breaker.staff (id) ON DELETE SET NULL,
    created_at   TIMESTAMPTZ  NOT NULL DEFAULT now()
);
CREATE INDEX member_consent_requests_member_idx ON ankle_breaker.member_consent_requests (member_id, created_at DESC);

-- 알림톡 버튼 변수: 동의링크(주소 전체) → 동의코드(주소 끝). 솔라피에서 불러오면 다시 맞춰진다.
UPDATE ankle_breaker.message_templates SET variables = '{이름,동의코드}'
 WHERE trigger_code = 'MEMBER_WELCOME' AND solapi_template_id IS NULL;
