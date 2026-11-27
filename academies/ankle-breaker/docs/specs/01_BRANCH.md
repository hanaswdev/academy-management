# 지점 관리 (/settings/branches)

## 기능 범위

학원의 본점과 지점을 보여주고, 지점을 등록・수정・비활성화한다. 학원 공통 메뉴다(지점 선택과 관계없이 모든 지점을 보여준다).

- **본점**은 admin(academy-management)에서 학원을 등록할 때 함께 등록한다. 이 화면에서는 본점을 조회만 한다.
- **지점**(2호점 등)은 이 화면(학원 서비스)에서 등록한다. 등록・수정하면 admin의 지점 등록/수정 API를 호출해서 `admin.branches`에 반영한다(학원 → admin 방향).
- ankle-breaker는 `admin.*` 테이블에 직접 INSERT/UPDATE하지 않는다(SYSTEM.md §8). 반드시 admin API를 거친다. 조회는 같은 DB(`academy`)의 `admin` 스키마를 직접 읽어도 된다.

## 서비스 시나리오 및 요구사항

- 목록, 등록, 수정, 비활성화를 한 페이지에서 처리한다(목록에서 인라인 편집).
- 지점 삭제는 비활성화(`status='inactive'`)로 처리한다. 지점 데이터(수강생, 매출 등)는 남는다.
- 학원의 모든 지점별 테이블은 레코드가 어느 지점에 속하는지 구분하는 `branch_id` 컬럼을 가진다(00_COMMON.md §2).

### 현재 admin 테이블 구조

`admin.academies` (본점 정보의 출처)

| 컬럼 | 이 화면에서 쓰는 곳 |
|---|---|
| id, business_no, name, slug, sport | name → 본점 이름 |
| emblem_path, photo_path | (사용 안 함) |
| representative | 본점 관리자 |
| phone | 본점 대표번호 |
| mobile | 본점 관리자 전화번호 |
| email | 본점 관리자 이메일 |
| address | 본점 주소 |
| homepage, note | (사용 안 함) |
| status | 본점 활성화 |
| solapi_api_key_enc, solapi_api_secret_enc, kakao_channel_profile_id | 메시지 발송(27)에서 사용 |
| pg_info | 결제(00_COMMON.md §6.4)에서 사용 |
| api_key_prefix, api_key_hash, api_key_issued_at | admin API 호출 인증 |
| created_at, updated_at | created_at → 등록일 |

`admin.branches` (지점)

| 컬럼 | 설명 | 변경 요청 |
|---|---|---|
| id | PK. 학원 서비스의 `branch_id`가 이 값을 참조(FK) | |
| academy_id | 학원 | |
| name | 지점명 | 같은 학원 안에서 고유 |
| address | 주소 | |
| address_detail | 세부 주소 | 선택 |
| phone | 대표번호 | |
| manager | 관리자 이름 | |
| business_hours | 운영시간 | **삭제 요청** (사용하지 않음) |
| status | `active` / `inactive` | |
| created_at, updated_at | | |
| manager_email | 관리자 이메일 | **추가 요청** |
| manager_phone | 관리자 전화번호 | **추가 요청** |

- 컬럼 추가・삭제는 academy-management 프로젝트의 마이그레이션으로 처리한다(이 프로젝트에서 ALTER하지 않는다).
- 원본 문서의 `is_active`는 `status`와 의미가 겹치므로 두지 않는다. 화면의 "활성화"는 `status`로 판단한다.

### 본점 처리

- 본점 정보(주소, 대표번호, 관리자, 관리자 이메일・전화번호)는 `admin.academies`의 값을 보여주며 이 화면에서 수정할 수 없다.
- 본점의 이름은 늘 **"본점"**이다(학원 이름이 아니다). 지점 선택・지점 목록 등 모든 곳에 "본점"으로 보이고, admin.branches의 본점 행 이름도 "본점"으로 맞춘다. 다른 지점은 admin.branches에 등록된 이름 그대로다. 학원 이름은 왼쪽 메뉴 맨 위에 보인다.
- 본점은 비활성화할 수 없다.
- admin은 본점을 `admin.branches`에 행으로 만들지 않는다(본점 = `admin.academies`). 그런데 본점 데이터에도 `branch_id`가 필요하고, 로그인・지점 선택(`X-Branch-Id`)도 `admin.branches` 기준이다.
- 그래서 **ankle-breaker가 본점용 `admin.branches` 행을 한 번 만든다.**
  - 시점: 최초 설치 시 `flask --app app init-head-branch` 명령(또는 원장 첫 로그인 시 본점 행이 없으면 자동 실행).
  - 방법: 지점 등록과 같은 admin 지점 등록 API를 호출한다. 값은 `admin.academies`에서 복사한다(name, address, phone, representative → manager).
  - 만든 행의 id를 `ankle_breaker.academy_settings.head_branch_id`에 저장한다. 어느 행이 본점인지는 이 값으로만 판단한다(이름으로 판단하지 않는다). admin 스키마는 바꾸지 않는다.
  - 이미 `head_branch_id`가 있으면 다시 만들지 않는다.
- 화면에는 본점 행의 값 대신 항상 `admin.academies`의 최신 값을 보여준다. 학원 정보가 바뀌면 본점 행도 admin 지점 수정 API로 맞춘다(목록 조회 시 값이 다르면 동기화).
- 본점 행은 이 화면에서 수정・비활성화할 수 없다(API에서도 `head_branch_id`이면 거부).

### 지점 목록 화면

- 본점과 지점 목록을 표시한다. 맨 위가 본점이고, 나머지는 등록일 순이다.
- 비활성 지점은 흐리게 표시하고 "비활성 포함" 토글로 보이거나 숨긴다(기본: 숨김).

#### 본점/지점 정보 표시 항목

| 이름 | 주소 | 대표번호 | 관리자 | 관리자 이메일 | 관리자 전화번호 | 활성화 | 등록일 |
|---|---|---|---|---|---|---|---|
| 인천 2호점 | 인천 서구 인천터미널로 123 | 032-123-4567 | 홍길동 | hong@example.com | 010-1234-5678 | Y | 2025-01-01 |

- 지점의 관리자는 스태프 중에서 선택한다. 즉, 먼저 스태프로 등록되어 있어야 한다(03_STAFF.md).
- 관리자를 선택하면 스태프의 이름・이메일・전화번호를 `manager`, `manager_email`, `manager_phone`에 복사해 저장한다(수정 가능).
- 관리자로 지정된 스태프가 그 지점에 소속되어 있지 않으면 소속을 함께 추가할지 확인한다.

#### 입력 검증

- 지점명: 필수, 100자 이내, 같은 학원 안에서 중복 불가.
- 주소: 필수(카카오 주소 검색). 아래 세부 주소는 선택(동・호수 등 직접 입력, 00_COMMON.md §4).
- 전화번호: 숫자/하이픈만 허용.

### admin API 연동

- 등록・수정・비활성화는 admin API 호출이 성공해야 완료된다. 호출이 실패하면 화면에 오류를 보여주고 아무것도 저장하지 않는다.
- 인증은 학원별 API Key(`admin.academies.api_key_*`)를 쓴다. API Key는 `.env`에 두고 백엔드에서만 쓴다.
- 호출하는 admin API (admin/docs/ADMIN.md §8.7, 헤더 `X-Academy-Slug`, `X-Api-Key`):

| 동작 | admin API |
|---|---|
| 지점 목록 확인 | `GET /api/service/branches` |
| 본점 행 생성, 지점 등록 | `POST /api/service/branches` `{name, address, phone, manager, manager_email, manager_phone, business_hours}` |
| 지점 수정, 본점 행 동기화 | `PUT /api/service/branches/{id}` |
| 활성/비활성 | `PATCH /api/service/branches/{id}/status` `{status}` |

- 관리자 이름·이메일·휴대폰은 `admin.branches`의 `manager`, `manager_email`, `manager_phone`에 저장한다(admin/docs/ADMIN.md §5).

### 비활성화 시 처리

- 비활성 지점은 지점 선택 드롭다운과 로그인 지점 목록에서 빠진다.
- 그 지점에만 소속된 스태프는 로그인은 되지만 접근할 지점이 없으므로 "접근 가능한 지점이 없습니다" 화면을 보여준다.
- 진행 중인 수강 등록이나 미래 예약이 있으면 비활성화 전에 경고하고 건수를 보여준다.

## API (안)

| Method | Endpoint | 설명 |
|---|---|---|
| GET | `/api/branches?include_inactive=true` | 본점 + 지점 목록 (현재 구현된 API 확장) |
| POST | `/api/branches` | 지점 등록 → admin 지점 등록 API 호출 |
| PUT | `/api/branches/{id}` | 지점 수정 → admin 지점 수정 API 호출 |
| PATCH | `/api/branches/{id}/status` | `{status}` 활성/비활성 → admin 지점 수정 API 호출 |

## 데이터 모델 (안)

| 테이블 | 주요 컬럼 |
|---|---|
| `academy_settings` | id(1행만), head_branch_id → admin.branches(id), updated_at |

