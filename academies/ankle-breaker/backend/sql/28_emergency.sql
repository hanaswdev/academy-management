-- 긴급연락처(25_EMERGENCY.md). 지점별.
-- 2026-11-27 결정: 공공기관・병원 연락처는 지점 코치가 함께 추가・수정・삭제하고 수정 이력을 남긴다.
-- 스태프・학생・셔틀・대회・차량 연락처는 원천 데이터에서 조회한다. 멤버에 건강 특이사항(health_note)을 더한다.

ALTER TABLE ankle_breaker.members ADD COLUMN health_note TEXT;

CREATE TABLE ankle_breaker.emergency_contacts (
    id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    branch_id   BIGINT        NOT NULL REFERENCES admin.branches (id),
    category    VARCHAR(10)   NOT NULL DEFAULT 'public' CHECK (category IN ('public', 'hospital', 'etc')),
    name        VARCHAR(50)   NOT NULL,
    phone       VARCHAR(20)   NOT NULL,
    memo        VARCHAR(200),
    sort_order  INTEGER       NOT NULL DEFAULT 0,
    created_by  BIGINT        REFERENCES ankle_breaker.staff (id) ON DELETE SET NULL,
    updated_by  BIGINT        REFERENCES ankle_breaker.staff (id) ON DELETE SET NULL,
    created_at  TIMESTAMPTZ   NOT NULL DEFAULT now(),
    updated_at  TIMESTAMPTZ   NOT NULL DEFAULT now()
);
CREATE INDEX emergency_contacts_branch_idx ON ankle_breaker.emergency_contacts (branch_id, sort_order, id);
CREATE TRIGGER emergency_contacts_updated_at BEFORE UPDATE ON ankle_breaker.emergency_contacts
    FOR EACH ROW EXECUTE FUNCTION ankle_breaker.set_updated_at();

-- 수정 이력: 누가・언제・무엇을(추가/수정/삭제, 바뀐 내용 요약). 연락처를 지워도 이력은 남는다.
CREATE TABLE ankle_breaker.emergency_contact_logs (
    id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    branch_id   BIGINT        NOT NULL REFERENCES admin.branches (id),
    contact_id  BIGINT        REFERENCES ankle_breaker.emergency_contacts (id) ON DELETE SET NULL,
    action      VARCHAR(10)   NOT NULL CHECK (action IN ('create', 'update', 'delete')),
    name        VARCHAR(50)   NOT NULL,
    detail      VARCHAR(500),
    staff_id    BIGINT        REFERENCES ankle_breaker.staff (id) ON DELETE SET NULL,
    staff_name  VARCHAR(50),
    created_at  TIMESTAMPTZ   NOT NULL DEFAULT now()
);
CREATE INDEX emergency_contact_logs_branch_idx ON ankle_breaker.emergency_contact_logs (branch_id, created_at DESC);

-- 기본 공공기관 연락처(지점마다). 뒤에 생기는 지점은 처음 열 때 넣는다(emergency_service).
INSERT INTO ankle_breaker.emergency_contacts (branch_id, category, name, phone, sort_order)
SELECT b.id, 'public', d.name, d.phone, d.sort_order
  FROM admin.branches b
 CROSS JOIN (VALUES ('112 경찰', '112', 1), ('119 소방・구급', '119', 2)) AS d (name, phone, sort_order);
