# 메뉴 관리 (/settings/menus)

## 기능 범위

구현된 서비스(페이지)를 메뉴에 배치하고, 스태프별 메뉴 접근 권한을 등록한다.

## 서비스 시나리오 및 요구사항

- 메뉴는 지점별로 다르게 구성할 수 있다(같은 페이지를 지점마다 켜거나 끌 수 있다).
- 각 메뉴는 카테고리로 묶어 표시한다.

```
---------
카테고리1
{아이콘} 메뉴1
{아이콘} 메뉴2
---------
카테고리2
{아이콘} 메뉴3
{아이콘} 메뉴4
---------
```

- 라우팅(서비스 경로)은 메뉴 관리 화면에서 고칠 수 있다(`/`로 시작하는 영문 소문자・숫자・하이픈, 메뉴끼리 중복 불가). 경로는 메뉴 마스터(`menus.path`) 값이라 모든 지점에 함께 적용된다.
- 화면과 권한은 경로가 아니라 메뉴 코드(`menus.code`)로 찾는다. 그래서 경로를 바꿔도 화면・API 권한은 그대로다. 메뉴는 프론트엔드에 구현된 페이지(코드)만 있다(개발자가 SQL로 등록).
- `sort_order`는 같은 카테고리 안에서의 정렬 순서다. 카테고리 자체의 순서는 `category_order`로 따로 정한다.
- 순서는 드래그 앤 드롭(@dnd-kit)으로 바꿀 수 있다.
- 아이콘은 **카테고리**에 둔다(팝업에서 검색해서 고른다). 아이콘 셋은 Lucide(기본, 이름 그대로 `layout-dashboard`)와 Tabler(`tb:` 접두어, 예: `tb:ball-basketball`) 두 가지다. Tabler는 선 모양이 Lucide와 같고 운동 관련 아이콘이 많아 카테고리 아이콘에만 함께 쓴다(화면의 다른 아이콘은 디자인 시스템 규칙대로 Lucide만). 왼쪽 메뉴는 카테고리 줄에 아이콘을 그리고, 그 아래 메뉴 줄은 글만 그린다(디자인 시스템 Sidebar 접는 묶음 규칙). 그래서 메뉴별 아이콘은 고르지 않는다.
- 카테고리마다 **메뉴 추가**로 새 메뉴를 만들 수 있다(메뉴명・서비스 경로・설명). 메뉴는 학원 공통 마스터(`menus`)에 생기고, 지금 지점의 그 카테고리 맨 끝에 놓인다. 다른 지점에는 기본 위치(`default_category`)로 들어간다. 화면이 아직 없는 메뉴는 "화면 준비 중"으로 열린다.
- 설명은 각 페이지 타이틀 아래에 작은 글씨로 표시한다.
- MD 파일은 각 페이지의 상세 스펙이다. `ankle-breaker/docs/specs/` 아래에 있다.
- 로그인 후 첫 화면은 자기가 접근할 수 있는 메뉴 중 맨 위(카테고리 순서 → 메뉴 순서) 메뉴다.

### 메뉴 목록 (기본 구성)

| # | 카테고리 | 메뉴명 | 라우팅 | 아이콘(lucide) | order | 설명 | MD 파일 |
|---|---|---|---|---|---|---|---|
| 1 | 대시보드 | 운영현황 | /dashboard/overview | layout-dashboard | 1 | 전반적인 운영 현황 | 30_DASHBOARD.md |
| 2 | 대시보드 | 학원일정 | /dashboard/schedule | calendar-days | 2 | 캘린더 기반 학원 일정 | 29_SCHEDULE.md |
| 3 | 대시보드 | 수입・지출 | /dashboard/finance | wallet | 3 | 입・출금 현황 | 28_FINANCE.md |
| 4 | 메시지 | 메시지 관리 | /message/templates | message-square-text | 1 | 솔라피 API로 보낼 항목별 메시지 템플릿을 만들고 관리한다 | 27_MESSAGE_TEMPLATES.md |
| 5 | 메시지 | 발송현황 | /message/history | send | 2 | 솔라피 API로 발송한 메시지를 조회한다 | 26_MESSAGE_HISTORY.md |
| 6 | 코칭스태프 | 긴급연락처 | /coach/emergency-contacts | siren | 1 | 긴급 연락처 조회 | 25_EMERGENCY.md |
| 7 | 코칭스태프 | 수강생 | /coach/students | user-check | 2 | 수강생 출석을 체크하고 레슨 정보를 작성한다 | 24_COACH_STUDENTS.md |
| 8 | 코칭스태프 | 일정 | /coach/schedule | calendar-clock | 3 | 레슨・대회 일정 조회 및 코치 일정 등록 | 23_COACH_SCHEDULE.md |
| 9 | 코칭스태프 | 시설 점검 | /coach/facility-inspection | clipboard-check | 4 | 체육관 시설 점검 | 22_FACILITY_INSPECTION.md |
| 10 | 코칭스태프 | 셔틀 | /coach/shuttle | bus | 5 | 셔틀 일정・탑승 확인, 안전수칙, 차량 정비 체크・정비 일정, 정비 업체 조회 | 21_SHUTTLE.md |
| 11 | 회원관리 | 상담 | /member/counsel | messages-square | 1 | 상담 정보를 관리한다 | 20_COUNSEL.md |
| 12 | 회원관리 | 멤버・등록 | /member/members | users | 2 | 멤버 정보와 수강 등록을 관리한다 | 19_MEMBERS.md |
| 13 | 유니폼 | 유니폼・백넘버 관리 | /uniform | shirt | 1 | 유니폼・백넘버 판매를 관리한다 | 18_UNIFORM.md |
| 14 | 수업관리 | 수업시간표 | /class/schedule | calendar-range | 1 | 수업 시간표를 관리한다 | 17_CLASS_SCHEDULE.md |
| 15 | 수업관리 | 그룹 수업 | /class/group | users-round | 2 | 그룹 수업을 구성한다 | 16_CLASS_GROUP.md |
| 16 | 수업관리 | 가격 | /class/pricing | badge-dollar-sign | 3 | 수업 가격을 관리한다 | 15_CLASS_PRICING.md |
| 17 | 수업관리 | 할인 | /class/discounts | percent | 4 | 할인 정책을 관리한다 | 14_CLASS_DISCOUNTS.md |
| 18 | 수업관리 | 커리큘럼 | /class/curriculum | book-open | 5 | 커리큘럼을 관리한다 | 13_CLASS_CURRICULUM.md |
| 19 | 대회・시합 | 대회・시합 | /competition/matches | trophy | 1 | 대회 및 시합을 관리한다 | 12_COMPETITION_MATCHES.md |
| 20 | 대회・시합 | 선수관리 | /competition/rosters | id-card | 2 | 선수 정보를 등록, 관리한다 | 11_ROSTERS.md |
| 21 | 렌탈 | 예약현황 | /rental/reservations | calendar-check | 1 | 코트 렌탈 예약 현황을 관리한다 | 10_RENTAL_RESERVATIONS.md |
| 22 | 렌탈 | 가격표・이용수칙 | /rental/management | receipt-text | 2 | 코트 렌탈 가격표와 이용수칙을 관리한다 | 09_RENTAL_MANAGEMENT.md |
| 23 | 홍보 | 전단지 | /promotion/brochures | newspaper | 1 | 전단지 제작・배포・비용을 관리한다 | 08_BROCHURES.md |
| 24 | 홍보 | 현수막 | /promotion/banners | flag | 2 | 현수막 제작・설치・비용을 관리한다 | 07_BANNERS.md |
| 25 | 시설 | 시설관리 | /facility/checklist | list-checks | 1 | 시설 점검 목록을 관리한다 | 06_FACILITY_CHECKLIST.md |
| 26 | 시설 | 코트 | /facility/courts | land-plot | 2 | 코트를 구분하고 관리한다 | 05_COURTS.md |
| 27 | 차량 | 차량관리 | /vehicle/management | car | 1 | 운행 안전 수칙, 학원 차량・보험, 정비 항목, 정비 업체를 관리한다 | 04_VEHICLE.md |
| 28 | 설정 | 스태프 관리 | /settings/staff | user-cog | 1 | 스태프를 관리한다 | 03_STAFF.md |
| 29 | 설정 | 메뉴 관리 | /settings/menus | menu | 2 | 메뉴를 구성하고 권한을 부여한다 | 02_MENUS.md |
| 30 | 설정 | 지점 관리 | /settings/branches | building-2 | 3 | 지점을 관리한다 | 01_BRANCH.md |

- 표의 아이콘 열은 메뉴 마스터의 `icon` 값이다(지금 화면에는 쓰지 않는다). 카테고리 아이콘 기본값: 대시보드 layout-dashboard, 메시지 message-square, 코칭스태프 users, 회원관리 user-round, 유니폼 shirt, 수업관리 book-open, 대회・시합 trophy, 렌탈 calendar-check, 홍보 megaphone, 시설 building-2, 차량 car, 설정 settings.
- 카테고리 기본 순서: 대시보드(1) → 메시지(2) → 코칭스태프(3) → 회원관리(4) → 유니폼(5) → 수업관리(6) → 대회・시합(7) → 렌탈(8) → 홍보(9) → 시설(10) → 차량(11) → 설정(12).
- ANKLE-BREAKER.md에 있던 "픽업게임(/pickup-game)"은 코치 면담 후 스펙을 작성한다(현재 목록에서 제외).
- ANKLE-BREAKER.md의 "출석부(/coach/attendance)"는 "수강생(/coach/students)"에, "등록(/member/enrollment)"·"수강생현황(/member/students)"은 "멤버・등록(/member/members)"에 합쳤다.

### 메뉴 권한 관리

- 메뉴 권한은 원장(또는 원장이 메뉴 관리 권한을 준 매니저・지점장)이 이 화면의 **권한** 탭에서 스태프에게 부여한다. 각 기능 스펙에는 메뉴 권한을 따로 적지 않는다.
- 권한은 **지점 단위**로 준다. 같은 스태프라도 지점마다 권한이 다를 수 있다.
- 그 지점에 소속된 스태프만 선택할 수 있다.
- 원장은 모든 지점의 모든 메뉴에 항상 접근한다(권한 설정 대상이 아님). 원장 스태프는 학원 이메일로 처음 로그인할 때 자동으로 만들어진다(ANKLE-BREAKER.md §3.5).
- 카테고리 단위로 한꺼번에 부여할 수도 있고, 메뉴 단위로도 부여할 수 있다.
- 메뉴 구성 탭의 메뉴마다 "스태프 권한" 버튼으로 그 메뉴에 접근할 스태프를 고를 수도 있다(`GET/PUT /api/menu-permissions/menus/{menu_id}` `{staff_ids: []}`).
- 역할(03_STAFF.md)에 따라 권한이 자동으로 들어가지 않는다. 처음 등록한 스태프는 권한이 없으며, 원장이 부여해야 메뉴가 보인다. (2026-11-27 다시 확인: 역할별 기본 메뉴는 만들지 않는다.)
- 권한 화면: 가로축 스태프, 세로축 카테고리/메뉴인 체크박스 매트릭스. 카테고리 행을 체크하면 하위 메뉴가 모두 체크된다.
- 메뉴 관리(/settings/menus)는 원장과, 원장이 이 메뉴 권한을 준 스태프가 접근한다. 위임 규칙:
  - 메뉴 관리 권한은 **원장만** 주고 뺄 수 있고, 그 지점에서 역할이 **매니저(`manager`)나 지점장(`branch_manager`)**인 스태프에게만 줄 수 있다.
  - 메뉴 관리 권한을 받은 스태프는 다른 스태프의 메뉴 권한(메뉴 관리 제외)을 주고 뺄 수 있고, 메뉴 구성도 바꿀 수 있다.
  - 원장이 아니면 **자기 자신의 권한은 바꿀 수 없다**(스스로 권한을 늘리거나 실수로 잃지 않게).
  - 메뉴 관리 메뉴는 끌 수 없고 원장은 늘 접근하므로, 아무도 관리할 수 없는 상황은 생기지 않는다.
- API도 같은 권한을 확인한다. 권한이 없는 메뉴의 API는 `403 FORBIDDEN`.
- 권한 변경 이력은 `admin.menu_logs`가 아니라 `menu_permission_logs`에 남긴다(누가, 언제, 누구에게, 무엇을).

## 데이터 모델 (안)

| 테이블 | 주요 컬럼 | 설명 |
|---|---|---|
| `menus` | id, code(UNIQUE), name, path(UNIQUE), icon, description, spec_file, default_category, default_category_order, default_sort_order | 구현된 페이지 마스터(학원 공통, 개발자가 SQL로 등록) |
| `branch_menus` | id, branch_id, menu_id, category, category_order, category_icon, sort_order, name_override, icon, is_active | 지점별 메뉴 배치. UNIQUE(branch_id, menu_id) |
| `menu_permissions` | id, branch_id, staff_id, menu_id, created_by, created_at | 지점별 스태프 메뉴 권한. UNIQUE(branch_id, staff_id, menu_id) |
| `menu_permission_logs` | id, branch_id, staff_id, menu_id, action(grant/revoke), changed_by, changed_at | 권한 변경 이력 |

## API (안)

| Method | Endpoint | 설명 |
|---|---|---|
| GET | `/api/menus/me` | 현재 지점에서 로그인 사용자가 접근할 수 있는 메뉴(사이드바용) |
| GET | `/api/branch-menus` | 현재 지점의 메뉴 구성 |
| PUT | `/api/branch-menus` | 메뉴 구성 일괄 저장(순서・카테고리・카테고리 아이콘・경로・활성) |
| POST | `/api/branch-menus` | `{name, path, description, category}` 카테고리에 새 메뉴 추가 |
| GET | `/api/menu-permissions` | 현재 지점의 권한 매트릭스 |
| PUT | `/api/menu-permissions/{staff_id}` | `{menu_ids: []}` 스태프 권한 일괄 저장 |
