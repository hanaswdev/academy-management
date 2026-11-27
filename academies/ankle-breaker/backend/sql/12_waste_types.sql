-- 쓰레기 배출 품목 추가 (06_FACILITY_CHECKLIST.md): 대형(bulky), 비닐류(vinyl), 불연성(nonflammable)
ALTER TABLE ankle_breaker.waste_schedules DROP CONSTRAINT waste_schedules_waste_type_check;
ALTER TABLE ankle_breaker.waste_schedules ADD CONSTRAINT waste_schedules_waste_type_check
    CHECK (waste_type IN ('general', 'recycle', 'food', 'bulky', 'vinyl', 'nonflammable'));
