# 셔틀 (/coach/shuttle)

## 기능 범위

코치(운전자・동승자)가 셔틀 운행에 필요한 정보를 보고 기록한다. 지점마다 따로 관리하며 **모바일 우선**으로 만든다.

- 셔틀 이용 학생 조회 (수강 등록의 셔틀 등록, 19_MEMBERS.md)
- 운행 시 탑승・하차 확인
- 안전수칙 조회 (/vehicle/management, 04_VEHICLE.md)
- 차량 점검 체크리스트 체크 (04_VEHICLE.md의 정비 항목)
- 정비 일정 등록・조회 (학원일정 /dashboard/schedule, 29_SCHEDULE.md)
- 정비 업체 정보 조회 (04_VEHICLE.md)

## 서비스 시나리오 및 요구사항

화면은 "운행", "안전수칙", "차량 점검", "정비 일정", "정비업체" 탭으로 나눈다.

### 운행 (셔틀 일정)

- 주간 캘린더로 셔틀 일정을 보여준다. 오늘이 기본이다.
- 셔틀 일정은 수강 등록할 때 입력한 셔틀 등록(요일, 시간, 픽업 위치, 드롭 위치)을 모아서 만든다.
- 운행(노선)은 **차량 + 요일 + 출발 시간** 단위다. 매니저가 운행을 만들고, 셔틀 등록 학생을 운행에 배정하고, 정류장 순서를 정한다.
- 운행을 누르면 탑승 학생 목록이 정류장 순서대로 나온다: 이름, 픽업/드롭 위치, 보호자 연락처(전화 버튼).
- 운행 인원이 차량 승차정원(04)을 넘으면 경고한다.

| 요일 | 출발 | 차량 | 운전자 | 동승자 | 구분 | 정류장 | 학생 |
|---|---|---|---|---|---|---|---|
| 화 | 15:30 | 75로4857 | {코치} | {코치} | 등원(픽업) | 나곡초 정문 → 효성해링톤 후문 | 3명 |

#### 탑승・하차 확인

- 운행 화면에서 학생별로 "탑승", "하차" 버튼을 누른다(누른 시각 기록). 결석으로 안 타는 학생은 "미탑승"으로 표시한다.
- 운행 종료 버튼을 누르면 **차량 내부 잔류 아동 확인**(안전수칙 11번) 체크를 반드시 해야 종료된다.
- 운행 종료 시 탑승했는데 하차 기록이 없는 학생이 있으면 종료할 수 없다.
- 어린이통학버스는 하차 확인 의무가 있으므로(도로교통법 제53조), 이 기록을 보관한다.
- (선택) 하차 시 보호자에게 하차 알림 메시지(`SHUTTLE_DROPPED`, 27)를 보낸다.

### 안전수칙

- 04_VEHICLE.md의 안전수칙을 카테고리별로 보여준다(조회만).
- 운행 시작 전 "안전수칙 확인" 버튼을 누르게 해서 확인 기록을 남긴다(운행별 1회).

### 차량 점검 체크리스트

- 04_VEHICLE.md의 정비 항목 중 `daily`, `weekly`, `monthly` 항목을 차량별로 체크한다.
- 날짜 단위로 체크한다. 매일 항목은 그날, 매주 항목은 그 주, 매월 항목은 그 달 안에 한 번 체크하면 완료다.
- 체크할 때 현재 주행거리를 입력할 수 있다(차량 주행거리 갱신).
- 이상이 있으면 "이상 있음"과 메모・사진을 남기고, 운영현황(30)에 알림으로 표시한다.
- 연/다년 주기 정비 항목은 "정비 필요" 상태(다음 정비 예정일・거리 초과)만 보여준다.

### 정비 일정

- 월간 캘린더에서 정비 일정을 날짜 단위로 등록하고 조회한다(예: 엔진오일 교체 예약).
- 입력: 날짜, 차량, 정비 항목(복수), 정비업체, 메모.
- 정비 일정은 학원일정(29)에 함께 표시된다.
- 정비를 마치면 "완료" 버튼으로 정비 이력(04)을 만든다(주행거리, 비용, 영수증 입력).

### 정비업체

- 04_VEHICLE.md의 정비업체를 보여준다. 연락처는 전화 버튼, 지도 링크는 새 창으로 연다.

## 데이터 모델 (안)

| 테이블 | 주요 컬럼 |
|---|---|
| `shuttle_routes` | branch_id, vehicle_id, weekday, depart_time, direction(pickup/drop), driver_id, assistant_id, is_active |
| `shuttle_route_stops` | route_id, seq, location, shuttle_registration_id |
| `shuttle_runs` | route_id, run_date, safety_checked_at, started_at, ended_at, inside_checked_at, driver_id |
| `shuttle_run_riders` | run_id, member_id, boarded_at, dropped_at, status(boarded/dropped/absent) |
| `vehicle_daily_checks` | vehicle_id, item_id, check_date, period_key, result(ok/issue), mileage, note, photo_file_id, checked_by |
| `schedule_events` | (29) type=`vehicle_maintenance`, vehicle_id, item_ids |

## 구현 메모 (2026-11-27)

- 테이블(`sql/24_shuttle.sql`): `shuttle_registrations`(멤버별 요일・등원/귀가・시간・위치+세부 주소・기간・메모), `shuttle_routes`(차량+요일+출발 시간+구분+운전자・동승자), `shuttle_route_stops`(순서・위치+세부 주소), `shuttle_stop_riders`(정류장↔셔틀 등록, 한 등록은 한 운행에만), `shuttle_runs`・`shuttle_run_riders`(날짜별 기록: 안전수칙 확인・출발・잔류 아동 확인・종료, 학생별 탑승/하차/미탑승 시각・처리자・위치), `vehicle_daily_checks`(period_key로 기간당 1행, 이상 있음 `result=issue` + `resolved_at` — 운영현황 30이 읽을 값), `shuttle_maintenance_done`(정비 일정 회차 → 정비 이력).
- 셔틀 등록은 멤버 상세(정보 탭) "셔틀"에서 한다(`pages/member/MemberShuttle.jsx`, API는 `/api/coach/shuttle/...registrations`, 메뉴 member_members 또는 coach_shuttle). 새 등록의 위치 기본값은 멤버 주소. 요일・구분을 바꾸면 운행 배정이 풀린다. 멤버 목록・상세의 "셔틀 여부"는 종료일이 지나지 않은 등록이 있으면 Y(수업중일 때만 표시).
- 운행 배정은 수강 중(19 멤버 상태 active・trial)인 멤버만. 그날 운행 학생 = 배정 + 등록 기간 안 + 수강 중. 승차정원 초과는 경고만.
- 운행 관리(추가・수정・삭제)는 원장・매니저만(`is_manager`). 기록이 있는 운행은 삭제 대신 사용 안 함.
- 운행 흐름: 안전수칙 확인(운행별 1회) → 운행 시작(운전자・동승자 기록) → 탑승/하차/미탑승(취소 가능) → 운행 종료(잔류 아동 확인 체크 필수, 탑승 후 하차 없음이면 409). 미래 날짜는 시작 불가. 하차 시 "하차 알림 보내기"를 켜면 SHUTTLE_DROPPED(변수 하차시각・장소, 등원은 장소=학원)를 수동 발송(soft).
- 차량 점검: 매일・매주(ISO 주)・매월 항목을 기간마다 한 번(다시 체크하면 덮어씀), 주행거리 입력 시 차량 주행거리 갱신(올라갈 때만), 이상 있음은 메모 필수・사진(`vehicle_check_photo`). 연・다년 항목은 마지막 정비 이력 기준 예정일・거리를 넘으면 "정비 필요"(이력 없는 항목은 계산하지 않음).
- 정비 일정: `schedule_service.create_event` 등으로 `schedule_events`(vehicle_maintenance) 한 건을 만든다(학원일정 29에 그대로 표시). 항목은 매일・매주・매월이 아닌 정비 항목. "완료"는 `vehicle_maintenance_records` + 항목 + 주행거리 갱신 + `finance_service.sync_source("vehicle_maintenance")`(지출 28)를 만들고, 영수증은 `shuttle_receipt`. 완료한 일정은 수정・삭제 불가, 반복 일정은 학원일정에서 수정.
- 다른 기능용: `shuttle_service.coach_runs(branch_id, coach_id, start, end)`(23), `shuttle_service.riders_on(branch_id, day)`(25).
- 아직: 운영현황(30) 알림 화면, 멤버 캘린더의 셔틀 표시, 휴원일 운행 제외.

## 휴원일 운행 제외 (2026-11-27 결정)

- 학원일정(29)에 "휴원"이 있는 날, 출발 시각이 휴원 시간 안인 운행은 자동으로 뺀다. 하루 종일 휴원이면 그날 운행이 모두 빠지고, 시간이 정해진 휴원은 그 시간에 출발하는 운행만 빠진다. 반복・여러 날 휴원도 같다. 공휴일은 수업할 수 있으므로 빼지 않는다.
- 셔틀 운행 탭에는 "휴원"으로 흐리게 남고(요일 건수에서는 제외), 운행 상세는 안내만 보이며 안전수칙 확인・운행 시작을 막는다(409).
- 코치 일정(23)의 셔틀 운행, 긴급연락처(25)・운영현황(30)의 오늘 탑승자에서도 빠진다.
- 이미 시작한 운행은 휴원을 나중에 등록해도 그대로 남고 종료할 수 있다.
- 구현: `schedule_service.closures()`・`closed_at()`, `shuttle_service._occurrences(include_closed)`.

## 멤버 캘린더의 셔틀 (2026-11-27 결정)

- 멤버 상세 캘린더(19)에는 셔틀 **실제 운행 기록만** 표시한다(회색 점). 예정은 넣지 않고 멤버 상세의 셔틀 칸에서 본다.
- 날짜를 누르면 "셔틀 등원 15:00 · 차량"과 상태(탑승・하차・미탑승), 탑승・하차 시각, 장소, 운전자를 보여준다.
- 구현: `shuttle_service.member_rides()` → 멤버 상세 응답 `shuttle_rides`.

## 셔틀 정비 영수증 권한 (2026-11-27 결정)

- 셔틀 화면에서 정비 완료로 올린 영수증(파일 feature `shuttle_receipt`)은 셔틀 권한 또는 차량관리(04) 권한 중 하나만 있어도 연다(`file_service.ALSO_READABLE_BY`). 차량 점검 사진 등 다른 셔틀 파일은 셔틀 권한만.
- 차량관리에서 그 정비 기록을 수정해도 영수증이 그대로 유지된다(정비 기록은 `vehicle_receipt`・`shuttle_receipt` 둘 다 받음).
