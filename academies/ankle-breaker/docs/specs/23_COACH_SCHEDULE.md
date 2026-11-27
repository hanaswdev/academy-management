# 코치 일정 (/coach/schedule)

## 기능 범위

코치의 일정을 보고 관리한다. 코치마다 따로 관리한다(로그인한 코치 본인의 일정). 지점은 현재 선택한 지점 기준이며, "전 지점 보기"로 소속 지점의 일정을 모두 볼 수 있다.

## 서비스 시나리오 및 요구사항

- 월간 캘린더(기본)와 주간 캘린더로 일정을 본다. 모바일에서는 일간 목록 보기를 기본으로 한다.
- 한 캘린더에 아래 일정을 함께 보여주고, 종류별로 켜고 끌 수 있다.

| 종류 | 출처 | 편집 |
|---|---|---|
| 그룹 수업 | 17_CLASS_SCHEDULE.md (담당 수업) | 조회만 |
| 개인 레슨 | 19_MEMBERS.md 수강 등록 (담당 레슨) | 조회만 |
| 대회・시합 | 12_COMPETITION_MATCHES.md (인솔하는 대회) | 조회 + 체크리스트 체크 |
| 셔틀 운행 | 21_SHUTTLE.md (운전/동승 배정) | 조회만 |
| 현장 홍보 | 08_BROCHURES.md (현장 배포 담당) | 조회만 |
| 개인 일정 | 이 화면에서 등록 | 등록・수정・삭제 |

- 원본 문서의 "코치의 일정은 체크항목의 주기 정보를 기준으로 한다"는 시설 점검(22) 문장이 잘못 들어간 것으로 보고 삭제했다.

### 대회・시합 일정

- /competition/matches(12_COMPETITION_MATCHES.md)에서 자기가 인솔자로 지정된 대회・시합을 보여준다.
- 대회 일정을 누르면 대회 상세(일정표, 장소, 로스터, 준비물)와 **인솔자 체크리스트**(출발/경기 전/경기 후)를 보여주고, 여기서 체크한다.
- 경기 일정에서 기록지 작성 화면(12)으로 이동할 수 있다.

### 수업 일정

- /class/schedule(17_CLASS_SCHEDULE.md)의 담당 그룹 수업과, 수강 등록(19)으로 잡힌 담당 개인 레슨을 보여준다.
- 수업을 누르면 수강생 출석 화면(/coach/students, 24_COACH_STUDENTS.md)으로 이동한다.

### 개인 일정 등록

코치가 등록한 개인 일정은 매니저가 개인 레슨을 잡을 때 참고한다(/member/members, 19_MEMBERS.md 수강 등록).

| 유형 | 설명 | 개인 레슨 등록 시 |
|---|---|---|
| `available` | 레슨 가능 시간 | 이 시간대만 선택할 수 있다 |
| `unavailable` | 불가(휴무, 개인 사정) | 선택할 수 없다 |
| `etc` | 기타 메모성 일정 | 영향 없음 |

- 입력: 유형, 날짜, 시작・종료 시각(하루 종일 가능), 반복(매주 요일 반복 + 종료일), 메모.
- "레슨 가능 시간"은 매주 반복으로 등록하는 경우가 많다(예: 매주 화・목 14:00~18:00). 특정 날짜만 예외로 빼려면 그날에 `unavailable`을 추가한다.
- 레슨 가능 시간에서 이미 잡힌 수업・레슨 시간은 빼고 보여준다.
- 매니저 이상은 코치를 골라 다른 코치의 일정을 볼 수 있다(수정은 불가, 원장 제외).
- 휴무(`unavailable`) 일정은 학원일정(29)의 "코치 휴무"로 표시된다. 그 시간에 담당 수업이 있으면 경고하고 매니저에게 알린다(운영현황 30).

## 데이터 모델 (안)

| 테이블 | 주요 컬럼 |
|---|---|
| `coach_schedules` | branch_id(NULL이면 전 지점), coach_id, type, start_date, end_date, start_time, end_time, all_day, repeat_weekdays SMALLINT[], memo |

## 구현 메모 (2026-11-27)

- 테이블 `coach_schedules`(sql/26_coach_schedule.sql): type available/unavailable/etc, title(선택), start_date ~ end_date(반복이면 반복 종료일, NULL = 계속), all_day 또는 start_time ~ end_time, repeat_weekdays(1 월 ~ 7 일, 비면 반복 없음 = 기간의 날마다), branch_id(NULL = 전 지점), memo.
- 서비스 `coach_schedule_service`, API `/api/coach/schedule`(메뉴 coach_schedule):
  - `GET /options?coach_id=` 대상 코치・고를 수 있는 코치(매니저 이상)・코치 소속 지점・종류・can_edit
  - `GET ?from&to&coach_id&all=1&kinds=` 캘린더(최대 62일). 종류: 그룹 수업・개인 레슨(class_sessions.coach_id, 휴강 포함 표시) → `/coach/students?date=&session=`, 대회・시합(competition_staff), 셔틀 운행(`shuttle_service.coach_runs`가 있을 때만) → `/coach/shuttle`, 현장 홍보(brochure_street_staff), 학원 일정(29, 대상이 코치・이 코치를 고른 특정 스태프인 일정과 휴원), 개인 일정.
  - `POST /personal`, `GET|PUT|DELETE /personal/<id>`: 본인 또는 원장만 등록・수정・삭제(매니저는 조회만). 저장 응답에 휴무와 겹치는 담당 수업 경고(warnings, conflicts — 오늘부터 183일).
  - `GET /competitions/<id>`: 대회 상세(일정표・장소・준비물・로스터・동반자・셔틀) + 인솔자 체크리스트, `PUT /competitions/<id>/checks/<item>`: 체크(12의 competition_service.toggle_check를 그대로 부름). 인솔자 본인 또는 매니저 이상.
  - `GET /availability?coach_id&from&to`(coach_schedule 또는 member_members 메뉴): 날짜별 레슨 가능・불가・남은 시간.
- 레슨 가능 시간은 그 코치의 잡힌 수업・레슨(전 지점)과 불가 시간을 빼고 10분 이상 남은 조각으로 보여준다. 반복 일정 수정・삭제는 전체에 적용(특정 날짜는 그날에 불가 일정을 더해 뺀다).
- 개인 레슨 등록(19): `check_slot(branch, coach, day, start, end)` — 불가 시간은 409로 막고, 그 코치가 지금 레슨 가능 시간을 하나라도 등록했는데 그 밖이면 경고만(견적 응답 `slot_blocked`・`slot_warnings`, 등록 응답 `slot_warnings`). 수강 등록 창의 개인 시간 고르기에 그날 불가・남은 가능 시간을 보여준다.
- 학원일정(29): "코치 휴무"(coach_off, 기본 켬) 종류로 휴무를 보여준다. 운영현황(30)은 `coach_schedule_service.off_conflicts(branch, start, end)`로 휴무와 겹치는 수업을 가져가면 된다(매니저 알림은 30에서).
- 화면: 폰은 일간(주 띠 + 하루 목록) 기본, PC는 월간 기본. 일간・주간・월간, 종류 칩・전 지점 보기(브라우저에 기억), 매니저는 코치 선택. 대회는 시트로 상세・체크리스트, 경기 행 "기록지"는 대회・시합 메뉴 권한이 있을 때 12의 기록지 창을 연다.
