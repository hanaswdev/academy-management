-- 학원 원장 로그인 비밀번호 (ADMIN.md §4, §5). 학원 등록 때 학원 이메일(academies.email)의 비밀번호를 받는다.
-- 학원 서비스는 이 이메일・비밀번호로 처음 로그인하면 원장(owner) 스태프를 자동으로 만든다(별도 등록 없음).
-- 해시는 werkzeug(scrypt). 평문은 저장하지 않는다.
ALTER TABLE academies
    ADD COLUMN owner_password_hash VARCHAR(255),
    ADD COLUMN owner_password_changed_at TIMESTAMPTZ;
