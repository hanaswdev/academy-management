-- 지점 담당자 연락처 (ADMIN.md §5, §15 B10). 학원 서비스가 담당자 스태프의 이메일·휴대폰을 복사해 저장한다.
ALTER TABLE branches
    ADD COLUMN manager_email VARCHAR(255),
    ADD COLUMN manager_phone VARCHAR(20);
