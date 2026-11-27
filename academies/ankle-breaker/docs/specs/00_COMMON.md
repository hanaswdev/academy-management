# 공통 규칙 (모든 스펙에 적용)

> 01~30 스펙 문서가 공통으로 따르는 규칙이다. 각 스펙에서 따로 적지 않은 내용은 이 문서를 따른다.
> 시스템 구조·인증·API 응답 형식은 `docs/SYSTEM.md`, 디자인은 `docs/STYLE.md`를 따른다.
>
> **예시 데이터**: 스펙의 표에 들어 있는 이름・금액・날짜 등은 설명용 예시다. 시스템을 만든 뒤 화면에서 수정하거나 새로 등록한다. 표 위에 "실제 데이터"라고 적힌 표(안전수칙, 정비 항목, 시설 점검 항목, 아파트 단지, 커리큘럼 등)만 초기 데이터로 넣는다.

## 0. 시스템 구성

- **admin(academy-management)**: 원격 서버에서 동작한다. 학원과 본점을 등록하고, 지점 정보(`admin.branches`)・로그・설정을 관리한다.
- **학원 서비스**: 학원마다 `academies/{학원이름}`으로 따로 구성한다(예: `academies/ankle-breaker`). 학원 고유 기능은 각 학원 서비스에 만든다.
- DB는 하나(`academy`)이고 스키마로 나눈다(`admin`, `ankle_breaker`). 학원 서비스는 `admin` 스키마를 **읽기만** 하고(예외: 로그아웃 토큰의 `jti`를 `admin.token_blocklist`에 직접 넣는다, admin/docs/ADMIN.md §9.4), 쓰기(지점 등록・수정, 로그)는 admin API를 거친다. 브라우저가 admin을 직접 호출하지 않고 학원 서비스 백엔드가 호출한다.

---

## 1. 스펙 문서 목록

| # | 파일 | 메뉴 | 라우팅 | 지점 구분 |
|---|---|---|---|---|
| 01 | 01_BRANCH.md | 설정 > 지점 관리 | /settings/branches | 학원 공통 |
| 02 | 02_MENUS.md | 설정 > 메뉴 관리 | /settings/menus | 지점별 |
| 03 | 03_STAFF.md | 설정 > 스태프 관리 | /settings/staff | 학원 공통 (지점별 그룹) |
| 04 | 04_VEHICLE.md | 차량 > 차량관리 | /vehicle/management | 혼합 (탭별 상이) |
| 05 | 05_COURTS.md | 시설 > 코트 | /facility/courts | 지점별 |
| 06 | 06_FACILITY_CHECKLIST.md | 시설 > 시설관리 | /facility/checklist | 지점별 |
| 07 | 07_BANNERS.md | 홍보 > 현수막 | /promotion/banners | 지점별 |
| 08 | 08_BROCHURES.md | 홍보 > 전단지 | /promotion/brochures | 지점별 |
| 09 | 09_RENTAL_MANAGEMENT.md | 렌탈 > 가격표・이용수칙 | /rental/management | 지점별 |
| 10 | 10_RENTAL_RESERVATIONS.md | 렌탈 > 예약현황 | /rental/reservations | 지점별 |
| 11 | 11_ROSTERS.md | 대회・시합 > 선수관리 | /competition/rosters | 학원 공통 |
| 12 | 12_COMPETITION_MATCHES.md | 대회・시합 > 대회・시합 | /competition/matches | 학원 공통 |
| 13 | 13_CLASS_CURRICULUM.md | 수업관리 > 커리큘럼 | /class/curriculum | 학원 공통 |
| 14 | 14_CLASS_DISCOUNTS.md | 수업관리 > 할인 | /class/discounts | 지점별 |
| 15 | 15_CLASS_PRICING.md | 수업관리 > 가격 | /class/pricing | 지점별 |
| 16 | 16_CLASS_GROUP.md | 수업관리 > 그룹 수업 | /class/group | 지점별 |
| 17 | 17_CLASS_SCHEDULE.md | 수업관리 > 수업시간표 | /class/schedule | 지점별 |
| 18 | 18_UNIFORM.md | 유니폼 > 유니폼・백넘버 관리 | /uniform | 지점별 |
| 19 | 19_MEMBERS.md | 회원관리 > 멤버・등록 | /member/members | 지점별 |
| 20 | 20_COUNSEL.md | 회원관리 > 상담 | /member/counsel | 지점별 |
| 21 | 21_SHUTTLE.md | 코칭스태프 > 셔틀 | /coach/shuttle | 지점별 |
| 22 | 22_FACILITY_INSPECTION.md | 코칭스태프 > 시설 점검 | /coach/facility-inspection | 지점별 |
| 23 | 23_COACH_SCHEDULE.md | 코칭스태프 > 일정 | /coach/schedule | 코치별 (지점별) |
| 24 | 24_COACH_STUDENTS.md | 코칭스태프 > 수강생 | /coach/students | 코치별 (지점별) |
| 25 | 25_EMERGENCY.md | 코칭스태프 > 긴급연락처 | /coach/emergency-contacts | 지점별 |
| 26 | 26_MESSAGE_HISTORY.md | 메시지 > 발송현황 | /message/history | 지점별 |
| 27 | 27_MESSAGE_TEMPLATES.md | 메시지 > 메시지 관리 | /message/templates | 학원 공통 (발신 프로필 공통) |
| 28 | 28_FINANCE.md | 대시보드 > 수입・지출 | /dashboard/finance | 지점별 (원장은 전체 합산 가능) |
| 29 | 29_SCHEDULE.md | 대시보드 > 학원일정 | /dashboard/schedule | 지점별 |
| 30 | 30_DASHBOARD.md | 대시보드 > 운영현황 | /dashboard/overview | 지점별 (원장은 전체 합산 가능) |

---

## 2. 지점 구분 (branch scope)

- **지점별** 데이터: 테이블에 `branch_id BIGINT NOT NULL REFERENCES admin.branches(id)` 컬럼을 둔다. API는 `X-Branch-Id` 헤더(`g.branch_id`)로 조회 범위를 제한한다.
- **학원 공통** 데이터: 모든 지점에서 같은 데이터를 쓴다. `branch_id`를 두지 않는다(학원은 `ACADEMY_SLUG`로 하나뿐이므로 `academy_id`도 필요 없다).
- 본점 정보는 `admin.academies`에 있다. 본점 데이터도 `branch_id`로 구분하기 위해 ankle-breaker가 본점용 `admin.branches` 행을 한 번 만들고, 그 id를 `academy_settings.head_branch_id`로 관리한다(01_BRANCH.md).
- `branch_id`는 `admin.branches.id`를 참조하는 FK다. admin과 학원 서비스는 같은 PostgreSQL DB(`academy`)를 쓴다(DB를 나누지 않는다).
- 다른 지점의 데이터를 수정·조회하는 요청은 `403 FORBIDDEN`으로 거부한다.

## 3. 공통 컬럼과 삭제 정책

| 컬럼 | 타입 | 설명 |
|---|---|---|
| `id` | `BIGINT GENERATED ALWAYS AS IDENTITY` | PK |
| `branch_id` | `BIGINT` | 지점별 테이블만 |
| `is_active` | `BOOLEAN NOT NULL DEFAULT true` | 활성/비활성 (마스터성 데이터) |
| `created_by` / `updated_by` | `BIGINT` → `ankle_breaker.staff(id)` | 작성자/수정자 |
| `created_at` / `updated_at` | `TIMESTAMPTZ NOT NULL DEFAULT now()` | `updated_at`은 `ankle_breaker.set_updated_at()` 트리거로 갱신 |

- **마스터 데이터**(지점, 스태프, 코트, 체크리스트 항목, 수업, 가격표 등)는 물리 삭제하지 않고 `is_active=false`로 비활성화한다. 다른 테이블이 참조하고 있기 때문이다.
- **거래성 데이터**(예약, 주문, 수강 등록)는 삭제하지 않고 상태를 `cancelled`(취소)로 바꾼다.
- 참조가 전혀 없는 잘못 입력한 행만 물리 삭제를 허용한다(API가 참조 여부를 확인).
- `order`는 SQL 예약어이므로 컬럼 이름은 `sort_order`를 쓴다.

## 4. 금액・날짜・전화번호

- 금액은 원 단위 정수 `INTEGER`(또는 `BIGINT`)로 저장한다. 화면은 천 단위 콤마(`150,000`)로 표시한다.
- 할인율은 `NUMERIC(5,2)` 퍼센트로 저장한다(예: `16.67`). 할인 금액 계산 결과는 **원 단위 내림(floor)** 한다.
- 날짜는 `DATE`, 일시는 `TIMESTAMPTZ`, 시각은 `TIME`. 화면 표시는 `YYYY-MM-DD`, `HH:mm`. 시간대는 `Asia/Seoul` 기준.
- 전화번호는 숫자만 저장하고(`01012345678`), 화면에서 하이픈을 넣어 표시한다. 모바일에서는 `tel:` 링크로 바로 걸 수 있게 한다.
- 나이는 생년월일 기준 **만 나이**로 계산한다(조회일 기준).
- **주소는 늘 두 칸이다.** 기본 주소(`address`)는 카카오 주소 검색으로만 넣고, 그 아래 세부 주소(`address_detail`, 동・호수 등)는 사용자가 직접 적는다(선택, 255자).
  - 화면은 `frontend/src/components/AddressField.jsx`를 쓴다. 앞으로 만드는 모든 주소 입력란이 같다.
  - 테이블에는 `address VARCHAR(255)`와 `address_detail VARCHAR(255)`를 같이 둔다. 표・목록에는 두 값을 한 줄로 이어 보여준다(`fullAddress`).

## 5. 파일 업로드

- `multipart/form-data`로 받아 `backend/uploads/{branch_id|common}/{기능}/{yyyy}/{mm}/{uuid}.{ext}`에 저장하고, DB에는 상대 경로만 저장한다.
- 허용 확장자: 이미지(`jpg, jpeg, png, webp`), 문서(`pdf`). 최대 10MB(설정값).
- 원본 파일명은 `original_filename` 컬럼에 따로 저장한다.
- 개인정보가 들어간 파일(보험 증명서, 이월 증빙 서류 등)은 `/uploads` 정적 서빙이 아니라 권한 확인 API(`GET /api/files/{id}`)로만 내려준다.
  - 저장 위치는 nginx가 내려주지 않는 `backend/private_uploads/`이고, `ankle_breaker.files` 테이블에 지점・기능(feature)・메뉴 code・원본 파일명을 둔다.
  - 올리기: `POST /api/files` (multipart: `feature`, `file`) → `{ id, original_filename }`. 화면은 이 id를 각 기능의 `*_file_id`로 보낸다.
  - 받기: 파일의 지점에 접근할 수 있고 그 지점에서 파일의 메뉴 권한이 있어야 한다. feature 목록은 `backend/services/file_service.py`의 `FEATURES`.

## 6. 연동 규칙

여러 기능이 같은 방식으로 다른 기능에 데이터를 넘긴다. 각 스펙의 "~에 등록된다"는 아래 규칙을 뜻한다.

### 6.1 수입・지출 등록 (→ 28_FINANCE.md)

- 돈이 오가는 기능(수강료, 대관료, 대회 참가비, 유니폼, 홍보비, 차량 보험・정비 등)은 입금/지출이 **확정되는 시점**에 `finance_transactions`에 한 행을 만든다.
- 원천 기록은 `source_type`(예: `enrollment`, `rental_reservation`, `uniform_order`)과 `source_id`로 연결한다. 원천에서 금액을 고치면 연결된 거래도 같이 고친다.
- 원천을 취소하거나 환불하면 거래를 지우지 않고 **환불(음수) 거래를 새로 만든다**.
- 구현: `finance_service.register_source`(또는 `SOURCES`)로 원천을 등록하고, 원천을 저장할 때 같은 트랜잭션에서 `sync_source`, 지울 때 `remove_source`를 부른다. 카테고리는 기본 카테고리의 `code`로 가리킨다(28_FINANCE.md 구현 메모).

### 6.2 일정 등록 (→ 29_SCHEDULE.md)

- 학원일정은 각 기능의 원천 데이터(수업, 대관, 대회, 현수막 설치 기간 등)를 **조회 시점에 모아서** 보여준다. 원천 데이터를 일정 테이블로 복사하지 않는다(동기화 누락 방지).
- 원천이 없는 일정(휴원, 행사, 차량 정비 예약, 코치 개인 일정 등)만 `schedule_events` 테이블에 저장한다.
- 새 기능이 학원일정에 일정을 보이려면 `schedule_service.register_kind(순서, 종류 키, 이름, 기본 표시, 불러오기 함수)`로 등록하고, 화면 색・아이콘은 `frontend/src/constants/schedule.js`의 `KIND_META`에 더한다. 불러오기 함수는 기간의 원천 행을 같은 모양의 아이템으로 돌려준다.

### 6.3 메시지 발송 (→ 27_MESSAGE_TEMPLATES.md, 26_MESSAGE_HISTORY.md)

- 각 기능은 템플릿을 직접 고르지 않고 **트리거 코드**(예: `RENTAL_DEPOSIT_REQUEST`)로 발송을 요청한다. 트리거 코드와 템플릿의 연결은 27에서 관리한다.
- 모든 발송 결과는 `message_logs`에 기록되고 26에서 조회한다.
- 발송은 백엔드에서만 한다(솔라피 키 노출 금지). 발송 실패가 원래 작업(예약 저장 등)을 되돌리지 않는다.

### 6.4 온라인 결제 (토스페이먼츠)

1. 결제가 필요한 기록(수강 등록, 대관 예약, 대회 참가, 유니폼 주문)을 만들면 `payments` 행을 `pending` 상태로 만든다(`order_id`는 서버가 생성, 금액은 서버가 계산).
2. 결제 링크(`{FRONTEND_URL}/pay/{order_id}`)를 메시지로 보낸다.
3. 보호자가 결제하면 토스페이먼츠 결제 승인 API로 **서버가 금액을 검증한 뒤** 승인하고, 웹훅으로 상태를 재확인한다.
4. 승인되면 `payments.status=paid`, 원천 기록의 상태를 바꾸고(예: 예약대기 → 예약완료), 28에 수입 거래를 만들고, 입금 확인 메시지를 보낸다.
5. 현장 결제(현금, 카드, 계좌이체)는 관리자가 화면에서 **수동으로 결제 완료 처리**하며, 처리자와 처리 시각을 남긴다.

| payments.status | 의미 |
|---|---|
| `pending` | 결제 대기(링크 발송) |
| `paid` | 결제 완료 |
| `cancelled` | 결제 전 취소 |
| `refunded` / `partial_refunded` | 환불 / 부분 환불 |

| payments.method | 의미 |
|---|---|
| `toss` | 온라인(토스페이먼츠) |
| `transfer` | 계좌이체(현장 확인) |
| `card` | 카드(현장 단말기) |
| `cash` | 현금 |

## 7. 권한

- 메뉴 접근 권한은 각 스펙에 따로 적지 않는다. 원장이나 개발자가 **메뉴 관리 > 권한**(02_MENUS.md)에서 스태프별로 부여한다.
- API도 같은 메뉴 권한을 확인한다(화면만 숨기는 것으로 끝내지 않는다). 권한이 없으면 `403 FORBIDDEN`.
- 원장(`owner`, 학원 관리 시스템이 정한 한 명)과 개발자(`developer`)는 모든 지점, 모든 메뉴에 접근한다.
- 메뉴 권한과 별개로, 아래 **데이터 범위 규칙**은 코드로 적용한다.

| 기능 | 규칙 |
|---|---|
| 코칭스태프 메뉴(21, 23, 24, 25) | 원장・지점장・매니저가 아닌 스태프(코치 등)는 **자기 담당** 수업・학생・운행・일정만 본다 |
| 12 대회・시합 기록지・체크리스트 | 인솔자로 지정된 스태프가 입력한다(원장・지점장・매니저는 모두 가능) |
| 22 시설 점검 체크 취소 | 본인은 당일만, 원장・지점장・매니저는 언제나 |
| 28 수입・지출 비공개 카테고리 | 원장만 본다 |
| 03 스태프 | 원장 계정 수정과 `branch_manager` 역할 부여는 원장만. 자기 자신은 비활성화할 수 없다 |
| 25 보호자 연락처 조회 | 조회 로그를 남긴다(개인정보 열람) |
| 30 운영현황 위젯 | 사용자가 권한을 가진 메뉴의 위젯만 보인다 |

## 8. 개인정보

- 회원(멤버)·보호자의 이름, 연락처, 생년월일은 개인정보다. 목록 API는 필요한 컬럼만 내려준다.
- **만 14세 미만** 아동의 개인정보를 수집할 때는 법정대리인(보호자) 동의가 법적으로 필요하다(개인정보 보호법 제22조의2). 동의 일시와 방법을 저장한다.
- 마케팅(광고성) 메시지 수신 동의는 필수 동의와 분리해 받고, 동의 일시를 저장한다.

## 9. 화면 공통

- 모든 화면은 모바일 웹을 지원한다. 코칭스태프 메뉴(21~25)는 **모바일 우선**으로 설계한다.
- 목록은 기본 20건 페이지네이션(`meta.page/size/total`), 검색・필터 조건은 URL 쿼리에 남겨 새로고침해도 유지한다.
- 등록/수정은 같은 화면의 모달(또는 인라인 편집)로 처리하고, 삭제(비활성화)는 확인 다이얼로그를 거친다.
- 상태 값은 DB에 영문 코드로 저장하고 화면에서 한글 라벨로 표시한다(각 스펙의 상태 표 참고).
