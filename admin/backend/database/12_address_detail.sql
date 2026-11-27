-- 세부 주소 (ADMIN.md). 주소 검색으로 고른 기본 주소 아래에 사용자가 동・호수 등을 따로 적는다.
ALTER TABLE academies ADD COLUMN address_detail VARCHAR(255);
ALTER TABLE branches  ADD COLUMN address_detail VARCHAR(255);
