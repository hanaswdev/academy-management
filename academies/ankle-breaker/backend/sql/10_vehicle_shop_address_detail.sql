-- 세부 주소 (00_COMMON.md 주소 입력). 주소 검색으로 고른 기본 주소와 사용자가 적는 세부 주소를 나눠 둔다.
ALTER TABLE ankle_breaker.vehicle_shops ADD COLUMN address_detail VARCHAR(255);
