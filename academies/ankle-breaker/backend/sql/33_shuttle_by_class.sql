-- 셔틀을 수업과 연결 (2026-12-01, 21_SHUTTLE.md "수업 연결 셔틀")
-- 앵클브레이커는 전담 기사 없이 코치가 자기 수업 전에 학생을 데리러 간다(등원만).
-- 셔틀 등록 = 멤버 + 그룹 클래스 + 픽업 위치. 운행 = 셔틀 이용 학생이 있는 수업 회차(class_sessions) 하나.
-- 요일・시간・기간은 수강 회차에서 오므로 등록에서 뺀다. 노선・정류장・배정은 없앤다.

-- 1) 셔틀 등록: 클래스 연결. 기존 등록은 그 멤버가 수강 중인 그룹 클래스 하나로 옮기고, 못 옮기면 지운다.
ALTER TABLE ankle_breaker.shuttle_registrations
    ADD COLUMN group_class_id BIGINT REFERENCES ankle_breaker.group_classes (id) ON DELETE CASCADE;

UPDATE ankle_breaker.shuttle_registrations sr
   SET group_class_id = (
       SELECT e.group_class_id FROM ankle_breaker.enrollments e
        WHERE e.member_id = sr.member_id AND e.class_kind = 'group' AND e.status NOT IN ('cancelled', 'refunded')
        ORDER BY e.end_date DESC, e.id DESC LIMIT 1);
DELETE FROM ankle_breaker.shuttle_registrations WHERE group_class_id IS NULL;
DELETE FROM ankle_breaker.shuttle_registrations a
 USING ankle_breaker.shuttle_registrations b
 WHERE a.member_id = b.member_id AND a.group_class_id = b.group_class_id AND a.id > b.id;

ALTER TABLE ankle_breaker.shuttle_run_riders DROP CONSTRAINT IF EXISTS shuttle_run_riders_registration_id_fkey;
DROP TABLE ankle_breaker.shuttle_stop_riders;
DROP TABLE ankle_breaker.shuttle_route_stops;

DROP INDEX IF EXISTS ankle_breaker.shuttle_registrations_branch_idx;
ALTER TABLE ankle_breaker.shuttle_registrations
    DROP COLUMN weekday, DROP COLUMN direction, DROP COLUMN ride_time, DROP COLUMN start_date, DROP COLUMN end_date,
    ALTER COLUMN group_class_id SET NOT NULL,
    ADD CONSTRAINT shuttle_registrations_member_class_key UNIQUE (member_id, group_class_id);
CREATE INDEX shuttle_registrations_class_idx ON ankle_breaker.shuttle_registrations (group_class_id);

ALTER TABLE ankle_breaker.shuttle_run_riders
    ADD CONSTRAINT shuttle_run_riders_registration_id_fkey
        FOREIGN KEY (registration_id) REFERENCES ankle_breaker.shuttle_registrations (id) ON DELETE SET NULL;

-- 2) 운행 기록: 노선 대신 수업 회차. 운전자 = 그 회차 코치(시작할 때 기록), 차량은 시작할 때 고른다.
DELETE FROM ankle_breaker.shuttle_runs;   -- 노선 기준 기록(0건)
ALTER TABLE ankle_breaker.shuttle_runs
    DROP COLUMN route_id,
    ADD COLUMN session_id BIGINT NOT NULL REFERENCES ankle_breaker.class_sessions (id),
    ADD COLUMN vehicle_id BIGINT REFERENCES ankle_breaker.vehicles (id),
    ADD CONSTRAINT shuttle_runs_session_key UNIQUE (session_id);

DROP TABLE ankle_breaker.shuttle_routes;
