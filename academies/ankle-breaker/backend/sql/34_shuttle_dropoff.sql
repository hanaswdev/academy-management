-- 셔틀 하원(드랍) 운행 추가 (2026-12-10, 21_SHUTTLE.md "등원・하원")
-- 셔틀 등록마다 이용(픽업・드랍)을 고르고, 장소는 주소 검색 없이 명칭만 받는다.
-- 운행 = 수업 회차 하나 × 방향(등원 pickup = 수업 시작 전, 하원 dropoff = 수업 끝난 뒤).

-- 1) 셔틀 등록: 픽업・드랍 여부 + 드랍 장소. location = 픽업 장소(명칭). 세부 주소는 명칭에 합친다.
ALTER TABLE ankle_breaker.shuttle_registrations
    ADD COLUMN pickup BOOLEAN NOT NULL DEFAULT TRUE,
    ADD COLUMN dropoff BOOLEAN NOT NULL DEFAULT FALSE,
    ADD COLUMN dropoff_location VARCHAR(255),
    ALTER COLUMN location DROP NOT NULL;

UPDATE ankle_breaker.shuttle_registrations
   SET location = left(concat_ws(' ', location, location_detail), 255), location_detail = NULL
 WHERE coalesce(location_detail, '') <> '';

ALTER TABLE ankle_breaker.shuttle_registrations
    ADD CONSTRAINT shuttle_registrations_use_check CHECK (pickup OR dropoff),
    ADD CONSTRAINT shuttle_registrations_pickup_place_check CHECK (NOT pickup OR location IS NOT NULL),
    ADD CONSTRAINT shuttle_registrations_dropoff_place_check CHECK (NOT dropoff OR dropoff_location IS NOT NULL);

-- 2) 운행 기록: 회차마다 등원・하원 하나씩
ALTER TABLE ankle_breaker.shuttle_runs
    ADD COLUMN direction VARCHAR(10) NOT NULL DEFAULT 'pickup'
        CONSTRAINT shuttle_runs_direction_check CHECK (direction IN ('pickup', 'dropoff')),
    DROP CONSTRAINT shuttle_runs_session_key,
    ADD CONSTRAINT shuttle_runs_session_direction_key UNIQUE (session_id, direction);
