# 그룹 수업 (/class/group)

## 기능 범위

그룹 수업을 등록하고 관리한다. 지점마다 따로 관리한다.

## 서비스 시나리오 및 요구사항

- 그룹 수업을 등록한다. 그룹 수업은 정해진 시간에 정해진 인원으로 진행하는 수업이다.
- 그룹 수업은 hobby와 advanced(team)로 나뉜다.
- 등록한 그룹 수업은 수업시간표에 요일・시간・코트를 정해 배치한다(/class/schedule, 17_CLASS_SCHEDULE.md). 한 수업을 여러 요일에 배치할 수 있다.
- 수강생이 있는 수업은 비활성화할 수 없다(먼저 시간표 배치를 종료해야 한다).

### 입력 항목

| 항목 | 필수 | 설명 |
|---|---|---|
| class name | Y | 새싹반, 초등반, 중・고등반, 성인반, 초등팀 등 |
| class type | Y | `hobby` / `advanced` |
| level | | 아래 level 규칙 |
| duration | Y | 수업 시간(분) |
| age range | Y | 최소~최대 나이(만 나이). 수강 등록 때 벗어나면 경고 |
| 정원 | Y | 최대 수강 인원. 시간표 블록의 "현재/최대 인원"에 쓴다. **정원이 찬 날짜에는 수강 등록・보강・이월・체험을 받을 수 없다**(서버에서 막음). 실제 값은 시스템 구축 후 입력 |
| coach | Y | 담당 코치(현재 지점 소속 코치) |
| 가격표 정보 | Y | 15_CLASS_PRICING.md의 그룹 가격표 선택 |
| 기본 과목 | | 13_CLASS_CURRICULUM.md의 과목 여러 개 선택. 날짜별 수업에서 기본값으로 쓴다 |
| 설명 | | |

### level 규칙

| 대상 | level | 한글 표시 |
|---|---|---|
| 새싹반 | 없음 | |
| 초등반 | `lower` / `upper` | 저학년 / 고학년 |
| 중・고등반, 성인반 | `beginner` / `intermediate` / `advanced` | 초급 / 중급 / 상급 |
| advanced(team) | 없음 | |

- 원본의 `elementary`(초급) level은 커리큘럼 난이도(13)와 같은 코드 `beginner`로 바꿨다(초등학생 "elementary"와 헷갈림 방지).

### 수업 이름(title) 규칙

- title은 입력값으로 자동 생성한다: `{class name} {level 한글} {코치 이름}` (level이 없으면 생략).
  - 예: "초등반 저학년 전태풍", "성인반 상급 서문세찬", "초등팀 전태풍"
- 같은 class name・level을 여러 코치가 맡으면 시간표에서 이름이 겹치므로 코치 이름으로 구분한다.
- 짧은 이름(목록・멤버 화면용)은 `{class name}-{level 한글}`이다. 예: "중・고등반-중급" (19_MEMBERS.md).

### 그룹 수업 데이터

#### hobby class 수업 구성

| title | class name | class type | level | duration | age range | 정원 | coach | 가격표 정보 |
|---|---|---|---|---|---|---|---|---|
| 새싹반 {코치} | 새싹반 | hobby | | 50 | 0-9 | {정원} | {코치선택} | hobby |
| 초등반 저학년 {코치} | 초등반 | hobby | lower | 80 | 7-14 | {정원} | {코치선택} | hobby |
| 초등반 고학년 {코치} | 초등반 | hobby | upper | 80 | 10-15 | {정원} | {코치선택} | hobby |
| 중・고등반 초급 {코치} | 중・고등반 | hobby | beginner | 80 | 13-19 | {정원} | {코치선택} | hobby |
| 중・고등반 중급 {코치} | 중・고등반 | hobby | intermediate | 80 | 13-19 | {정원} | {코치선택} | hobby |
| 성인반 초급 {코치} | 성인반 | hobby | beginner | 50 | 18+ | {정원} | {코치선택} | hobby |
| 성인반 중급 {코치} | 성인반 | hobby | intermediate | 50 | 18+ | {정원} | {코치선택} | hobby |
| 성인반 상급 {코치} | 성인반 | hobby | advanced | 50 | 18+ | {정원} | {코치선택} | hobby |

#### advanced class 수업 구성

- advanced class는 level이 없고, 팀 단위로 레슨한다.

| title | class name | class type | level | duration | age range | 정원 | coach | 가격표 정보 |
|---|---|---|---|---|---|---|---|---|
| 초등팀 {코치} | 초등팀 | advanced | | 80 | 7-15 | {정원} | {코치선택} | elementary team |
| 중등팀 {코치} | 중등팀 | advanced | | 80 | 13-18 | {정원} | {코치선택} | middle school team |
| 고등팀 {코치} | 고등팀 | advanced | | 80 | 15-20 | {정원} | {코치선택} | high school team |

- 수업 시간(duration)이 80분인 수업과 50분인 수업이 있다. 시간표(17)는 30분 단위 칸이므로 80분 수업은 3칸(90분) 중 80분을 차지하게 그린다.

## 데이터 모델 (안)

| 테이블 | 주요 컬럼 |
|---|---|
| `group_classes` | branch_id, name, class_type, level, duration_min, age_min, age_max, capacity, coach_id, price_plan_id, description, is_active |
| `group_class_subjects` | group_class_id, subject_id, sort_order (기본 과목) |


## 구현 메모

- 2026-11-27 구현. 마이그레이션 `backend/sql/20_class_schedule.sql`(16・17 함께), 서비스 `services/group_class_service.py`, API `/api/class/groups*`・`/api/class/group-options`(`routes/classes.py`), 화면 `frontend/src/pages/class/GroupClassesPage.jsx`・`GroupClassFormModal.jsx`. 메뉴 권한 `class_group`.
- 기본 구성(2026-11-26 결정): 위 표 11개를 데이터로 넣지 않고, 등록 창의 "기본 구성 불러오기"에서 고르면 class name・type・level・duration・age range・가격표가 채워진다. 코치와 정원은 직접 고른다.
- title・짧은 이름은 저장하지 않고 조회할 때 만든다(코치 이름이 바뀌면 따라 바뀐다). 최대 나이를 비우면 "N세 이상".
- 코치 목록은 가격(15)과 같다: 현재 지점에서 역할이 코치인 활성 스태프와 원장. 가격표는 같은 수업 종류(hobby/advanced)의 사용 중인 그룹 가격표만 고른다.
- team 훈련 과목(13)은 advanced(team) 수업의 기본 과목으로만 고를 수 있다. advanced(team)는 level을 저장하지 않는다.
- 코치나 수업 시간을 바꾸면 오늘 이후 날짜별 수업(17)의 코치・끝 시각도 바꾼다. 다른 일정과 겹치면 저장하지 않는다.
- 비활성화: 끝나지 않은 시간표 배치가 있으면 막는다("배치를 먼저 종료"). 삭제는 배치가 하나도 없을 때만 된다. 수강생(19)이 생기면 수강생이 있는 수업도 막는다.
