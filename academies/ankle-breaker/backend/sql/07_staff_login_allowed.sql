-- 스태프 로그인 허용 (03_STAFF.md 입력 항목 "로그인 허용").
-- password_hash만으로는 "로그인 허용 + 비밀번호 설정 대기"와 "로그인 없음"을 구분할 수 없어 따로 둔다.
-- 끄면 password_hash를 NULL로 만들고, 비밀번호 재설정 요청도 받지 않는다.

ALTER TABLE ankle_breaker.staff ADD COLUMN login_allowed BOOLEAN NOT NULL DEFAULT true;

UPDATE ankle_breaker.staff SET login_allowed = (password_hash IS NOT NULL OR role = 'owner');
