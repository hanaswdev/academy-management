-- 개발자 역할 (03_STAFF.md). 원장은 학원 관리 시스템에서 정한 단 한 명(학원 이메일 admin.academies.email)이다.
-- 개발자(developer)는 원장처럼 모든 지점・모든 메뉴에 접근하지만 원장은 아니다(대표 역할, 지점 역할 아님).

ALTER TABLE ankle_breaker.staff DROP CONSTRAINT staff_role_ck;
ALTER TABLE ankle_breaker.staff ADD CONSTRAINT staff_role_ck
    CHECK (role IN ('owner', 'developer', 'branch_manager', 'manager', 'coach', 'staff'));

-- 학원 이메일이 아닌 원장 계정은 개발자로 바꾼다 (원장은 한 명)
UPDATE ankle_breaker.staff
   SET role = 'developer'
 WHERE role = 'owner'
   AND lower(email) NOT IN (SELECT lower(email) FROM admin.academies);
