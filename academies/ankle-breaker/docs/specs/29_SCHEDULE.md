# 학원일정 (/dashboard/schedule)

## 기능 범위

학원의 모든 일정을 한 캘린더에서 본다. 지점별로 관리한다.

- 다른 기능의 일정은 원천 데이터에서 **조회 시점에 모아서** 보여주고(복사하지 않음), 원천이 없는 일정만 이 화면에서 등록한다(00_COMMON.md §6.2).

## 서비스 시나리오 및 요구사항

- 월간(기본) / 주간 / 일간(목록) 보기. 모바일은 월간 + 선택한 날짜의 목록.
- 좌우 이동, "오늘" 버튼.
- 공휴일 표시(17_CLASS_SCHEDULE.md와 같은 특일 정보 API).
- 일정 종류별 색과 아이콘을 다르게 하고, 종류별로 켜고 끌 수 있다(필터 상태는 사용자별로 기억).

### 일정 종류

| 종류 | 출처 | 표시 내용 | 기본 표시 | 편집 |
|---|---|---|---|---|
| 그룹 수업 | 17_CLASS_SCHEDULE.md | 수업 수 요약(월간), 수업 블록(주간) | 끔 (양이 많음) | 원천 화면 |
| 개인 레슨 | 19_MEMBERS.md | 코치, 학생 | 끔 | 원천 화면 |
| 휴강 | 17_CLASS_SCHEDULE.md | 휴강 수업, 사유 | 켬 | 원천 화면 |
| 대회・시합 | 12_COMPETITION_MATCHES.md | 대회명, 장소, 인솔자 | 켬 | 원천 화면 |
| 대관 예약 | 10_RENTAL_RESERVATIONS.md | 예약자, 코트, 시간(예약대기는 흐리게) | 켬 | 원천 화면 |
| 현수막 설치 기간 | 07_BANNERS.md | 장소, 설치~철거 예정일(기간 막대) | 켬 | 원천 화면 |
| 전단지 게시・현장 배포 | 08_BROCHURES.md | 단지, 게시 기간 / 현장 배포 담당 | 켬 | 원천 화면 |
| 차량 보험 만기 | 04_VEHICLE.md | 차량, 보험사 | 켬 | 원천 화면 |
| 쓰레기 배출 | 06_FACILITY_CHECKLIST.md | 배출 품목 | 끔 | 원천 화면 |
| 코치 휴무 | 23_COACH_SCHEDULE.md | 코치 이름 | 켬 | 원천 화면 |
| 차량 정비 일정 | 이 화면 / 21_SHUTTLE.md | 차량, 정비 항목, 업체 | 켬 | 여기서 |
| 학원 일정 | 이 화면 | 휴원, 행사, 회의, 공지 등 | 켬 | 여기서 |

- 원천이 있는 일정을 누르면 요약 팝업을 보여주고, "자세히" 버튼으로 원천 화면(예: 대관 예약 상세)으로 이동한다.

### 학원 일정 등록

| 항목 | 필수 | 설명 |
|---|---|---|
| 유형 | Y | 휴원 / 행사 / 회의 / 공지 / 차량 정비 / 기타 |
| 제목 | Y | |
| 기간 | Y | 시작~종료 일시, 하루 종일 여부 |
| 반복 | | 없음 / 매주 / 매월 (종료일) |
| 대상 | | 전 직원 / 코치 / 특정 스태프 |
| 내용 | | |
| 차량・정비 항목・업체 | | 유형이 차량 정비일 때 (21_SHUTTLE.md) |

- **휴원** 일정을 등록하면 그 기간의 그룹 수업이 휴강 대상이 된다. 저장할 때 "해당 기간 수업 n개를 휴강 처리할까요?"를 묻고, 확인하면 17의 휴강 처리를 한다.
- 대상이 코치인 일정은 코치 일정(23)에도 표시된다.

### 오늘 / 다가오는 일정

- 캘린더 옆(모바일은 아래)에 오늘 일정과 앞으로 7일 일정을 목록으로 보여준다.
- 운영현황(30)의 "오늘 일정" 위젯도 같은 데이터를 쓴다.

## 데이터 모델 (안)

| 테이블 | 주요 컬럼 |
|---|---|
| `schedule_events` | branch_id, type(closure/event/meeting/notice/vehicle_maintenance/etc), title, content, start_at, end_at, all_day, repeat_rule(none/weekly/monthly), repeat_until, audience(all/coach/staff), audience_staff_ids BIGINT[], vehicle_id, maintenance_item_ids BIGINT[], shop_id, created_by |

- 캘린더 API는 기간(`from`, `to`)과 종류 목록을 받아, 각 원천 테이블과 `schedule_events`를 조회해 같은 형식(`{type, title, start, end, all_day, color, source_type, source_id}`)으로 합쳐 돌려준다.

## API (안)

| Method | Endpoint | 설명 |
|---|---|---|
| GET | `/api/schedule?from=&to=&types=` | 기간 내 일정(원천 + 등록 일정 합침) |
| POST | `/api/schedule-events` | 학원 일정 등록 |
| PUT | `/api/schedule-events/{id}` | 수정 |
| DELETE | `/api/schedule-events/{id}` | 삭제 |

## 구현 메모

- 화면: `frontend/src/pages/schedule/`. API: `backend/routes/schedule.py`, 서비스 `backend/services/schedule_service.py`(공통 일정 모듈), 메뉴 권한 `dashboard_schedule`. 학원일정 메뉴 권한이 있으면 누구나 등록하고 다른 사람이 등록한 일정도 고친다(2026-11-26 결정).
- 테이블(`13_schedule.sql`): 위 데이터 모델 대신 날짜와 시각을 나눠 저장한다 — `start_date`, `end_date`, `start_time`, `end_time`(하루 종일이면 NULL). 종료일은 포함.
- 반복: 매주는 시작일의 요일, 매월은 시작일의 날짜(그 날이 없는 달은 건너뜀). 반복 종료일을 비우면 끝없이 반복한다. 7일 이상 일정은 매주, 28일 이상 일정은 매월 반복할 수 없다.
- 반복 일정 수정・삭제는 범위를 고른다(2026-11-26 결정): **이 일정만** / **이 일정과 이후 일정** / **모든 반복 일정**.
  - 이 일정만: 그 회차를 반복에서 빼고(`schedule_event_skips`) 바꾼 값으로 한 건을 따로 만든다(`parent_id`, `original_date`). 삭제는 빼기만.
  - 이후 일정: 원래 반복을 그 전날에 끝내고 그 날부터 새 반복을 만든다. 삭제는 전날에 끝내기만.
  - 모든 반복 일정: 반복 전체를 고친다. 삭제하면 "이 일정만"으로 따로 만든 회차도 함께 지운다.
- 원천 일정은 `schedule_service.KINDS`에 등록한 불러오기 함수가 조회할 때 모은다. 지금 이어진 것: 대회・시합(12, 담당 지점, 취소 제외), 대관 예약(10, 예약대기는 임시), 현수막 설치 기간(07), 전단지 게시・현장 배포(08), 차량 보험 만기(04, 차량마다 가장 최근 보험만), 쓰레기 배출(06, 하루 한 건으로 묶음). 수업・개인 레슨・휴강・코치 휴무는 그 기능을 만들 때 더한다. 다른 서비스는 `schedule_service.register_kind(순서, 키, 이름, 기본 표시, 불러오기)`로 등록하고, 화면 색・아이콘은 `KIND_META`에 더한다.
- `GET /api/schedule?from=&to=&kinds=` → `{items, kinds, holidays}`. 기간은 100일 이내. `kinds`를 빼면 전부. 화면은 전부 받아 종류 필터를 화면에서 거른다. 필터 상태는 사용자별로 브라우저(localStorage)에 기억한다.
- 공휴일(2026-11-26 결정): `HOLIDAY_API_KEY`(공공데이터포털 특일 정보 서비스 키)가 있으면 특일 정보 API를 하루 단위로 캐시(`holiday_cache`)해 쓰고, 키가 없거나 실패하면 지난 캐시, 그것도 없으면 `holidays` 라이브러리로 계산한다. `GET /api/holidays?year=`(로그인 없이)는 디자인 시스템 `useHolidays` 응답 모양이다.
- 일정 아이템을 누르면 요약 창: 등록 일정은 수정・삭제, 원천 일정은 "자세히"로 원천 화면에 간다.
- 아직 하지 않은 것: 휴원 등록 시 그 기간 수업 휴강 처리(17), 대상이 코치인 일정의 코치 일정(23) 표시, 운영현황(30) 오늘 일정 위젯(같은 `/api/schedule`을 쓰면 된다), 주간 보기의 시간 격자.
