# 수강생 (/coach/students)

## 기능 범위

코치가 담당 수업의 수강생 출석을 체크하고 레슨 정보(신체 기록, 과목・step 평가, 메모)를 작성한다. 코치마다 자기 수업만 보며, 지점별로 관리한다. **모바일 우선**으로 만든다.

- ANKLE-BREAKER.md의 "출석부(/coach/attendance)"와 "수강생(/coach/students)"을 이 메뉴 하나로 합쳤다.

## 서비스 시나리오 및 요구사항

### 화면 구성

1. **상단 공지**: 클래스 체크리스트(13_CLASS_CURRICULUM.md)를 접을 수 있는 공지 카드로 보여준다. 하루에 한 번 "확인" 버튼을 누르면 접힌다.
2. **날짜 선택**: 기본은 오늘. 좌우로 하루씩 이동, 달력으로 날짜 선택.
3. **수업 카드 목록**: 그날 내가 담당하는 수업(그룹 수업 + 개인 레슨)을 시간순으로 보여준다.
   - 카드: 시간, 수업 이름, 코트, 현재/정원, 출석 체크 진행(예: 6/8), 그날 과목.
4. 수업 카드를 누르면 **출석부**가 열린다.

### 출석부

| 이름 | 나이 | 회차 | 구분 | 출석 | 메모 |
|---|---|---|---|---|---|
| 이용현 | 15 | 3/4 | 보강 | 출석 | |
| 김철수 | 14 | 2/8 | | 지각 | 10분 지각 |
| 홍길동 | 14 | 5/12 | | 결석 | |

- 수강생은 그 날짜 수업에 잡힌 회차(19_MEMBERS.md의 수강 회차)로 정해진다. 보강・이월로 들어온 학생은 "보강"/"이월" 배지를 붙인다.
- 보강・이월로 빠진 학생(결석(보강), 결석(이월))은 목록 아래에 흐리게 보여주고 체크하지 않는다.
- 체험 학생은 "체험" 배지를 붙인다.
- 출석 값: `present`(출석), `late`(지각), `absent`(결석), 미체크(NULL).
  - "전체 출석" 버튼으로 모두 출석 처리한 뒤 예외만 바꿀 수 있다.
  - 지각은 출석으로 센다(출석률 계산).
- 출석 체크는 수업 시작 30분 전부터 할 수 있고, 수업 당일이 지나면 코치는 수정할 수 없다(매니저 이상은 가능, 사유 기록).
- 수업이 끝나고 2시간이 지나도록 미체크 학생이 있으면 코치에게 알림을 보여주고 운영현황(30)에 "출석 미체크"로 표시한다.
- (선택) 결석으로 체크하면 보호자에게 결석 알림 메시지(`ATTENDANCE_ABSENT`, 27)를 보낼지 묻는다.
- 학생 이름 옆 전화 버튼으로 보호자에게 바로 전화할 수 있다.

### 출석률 계산

- 출석률 = (출석 + 지각) ÷ (진행한 회차 − 보강・이월로 옮긴 회차) × 100, 소수점 버림.
- 보강・이월로 옮긴 회차는 옮겨 간 날짜의 출석으로 계산한다.
- 이 값을 멤버 리스트(19)와 멤버 상세에서 쓴다.

### 레슨 기록

출석부에서 학생을 누르면 레슨 기록 화면이 열린다. 수업 종료 후 작성한다.

| 항목 | 설명 |
|---|---|
| 신장(cm), 체중(kg) | 선택. 매달 1회 측정 권장 — 마지막 측정일이 30일 지나면 입력 칸을 강조 |
| 과목 | 그날 수업 과목(17에서 정한 과목)이 기본값. 개인 레슨은 자유 선택 |
| step | 과목의 step 선택(13). 학생의 현재 step이 기본값 |
| score | 0~100 점수 |
| note | 코치 메모 (예: "왼손 동작이 어색함") |

- 한 번에 과목 여러 개를 기록할 수 있다.
- 기록은 멤버 상세의 "레슨 상세 정보"에 표시된다(19_MEMBERS.md).

| 신장 | 체중 | 과목이름 | step | score | note |
|---|---|---|---|---|---|
| 170 | 65 | 패스 | step 1 | 80 | 왼손 동작이 어색함... |

#### 학생별 진도

- 학생 이름을 길게 누르거나 "진도" 탭을 누르면 과목별 현재 step과 점수 추이를 보여준다.
- 다음 step의 체크리스트(진입 조건, 13)를 보여주고, 코치가 "다음 step으로" 버튼으로 진도를 올린다.

## 데이터 모델 (안)

| 테이블 | 주요 컬럼 |
|---|---|
| `enrollment_sessions` | (19) attendance(present/late/absent), attendance_note, checked_by, checked_at |
| `lesson_records` | enrollment_session_id, member_id, coach_id, subject_id, step_id, score SMALLINT, note |
| `member_body_records` | member_id, measured_on, height_cm NUMERIC(4,1), weight_kg NUMERIC(4,1), recorded_by |
| `member_subject_progress` | member_id, subject_id, current_step_id, updated_by, updated_at |
| `class_guideline_reads` | staff_id, read_on |

## 구현 메모 (2026-11-27)

- 마이그레이션 `backend/sql/27_lesson_records.sql`: `enrollment_sessions.attendance`에 `late` 추가, `attendance_note`(메모 200자), `attendance_reason`(수업 날이 지난 뒤 매니저가 바꾼 사유, 마지막 수정). 체크 일시・체크한 사람은 기존 `attendance_at`・`attendance_by`를 쓴다. 새 테이블 `lesson_records`(회차 × 과목 한 행, lesson_date), `member_body_records`(멤버 × 날짜 한 행), `member_subject_progress`, `class_guideline_reads`.
- 백엔드 `services/coach_students_service.py`, `routes/coach_students.py`(/api/coach/students):
  `GET /day?date=&coach_id=`(수업 카드・체크리스트・미체크 알림, coach_id는 매니저 이상), `POST /guidelines/read`, `GET /sessions/<sid>`(출석부), `PUT /sessions/<sid>/attendance`(items + reason), `POST /sessions/<sid>/absent-notice`(ATTENDANCE_ABSENT, 선택・soft), `GET|PUT /records/<enrollment_session_id>`(레슨 기록), `GET|PUT /members/<mid>/progress`(진도・다음 step).
- 규칙: 코치는 자기 수업(class_sessions.coach_id)만, 매니저 이상(`enrollment_service.is_manager`)은 코치를 고른다. 체크는 시작 30분 전부터, 수업 날이 지나면 코치 403・매니저는 사유 필수. 보강・이월로 빠진 회차(makeup_out・carryover_out・carryover_pending・expired)와 휴강 연장 회차는 흐리게, 체크 불가. 레슨 기록은 수업 시작 후부터 쓸 수 있다. 기본 과목 = 그날 수업 과목, 기본 step = 멤버의 현재 step → 수업에 정한 step → 첫 step. 기록한 step은 진도가 없을 때만 현재 step이 된다(올리는 것은 「다음 step으로」).
- 출석률(enrollment_service `_calc`): (출석 + 지각) ÷ 진행한 회차(끝났거나 체크한 active 회차) × 100, 버림. 옮긴 회차는 active가 아니라 빠지고 옮겨 간 회차에서 센다. 끝났지만 미체크인 회차도 분모에 든다(규칙 그대로).
- 시간표 수업 창(17)의 출석 탭에 지각 추가, `set_attendance`가 late를 받는다.
- `coach_students_service.unchecked(branch_id, until_dt=None, coach_id=None, since=None)`: 끝나고 2시간 지난 미체크 수업(기본 최근 14일). 운영현황(30)에서 쓴다. 코치 화면 상단에도 경고로 보인다.
- 멤버 상세(19) 「수강」 탭 아래 「레슨 상세 정보」 표(`pages/member/MemberLessons.jsx`, `get_member().lessons`).
- 화면 `pages/coach/CoachStudents*.jsx`, `coach-students.css`: 폰에서는 화면 영역에 data-platform="mobile"(터치 44). 수업 카드 → 출석부(주소 `?date=&session=`), 학생 카드마다 출석/지각/결석/미체크, 메모, 레슨 기록, 진도, 보호자 전화(tel:). 「학생 이름 길게 누르기」 대신 「진도」 버튼만 두었다.
