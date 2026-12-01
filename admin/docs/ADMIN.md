# Academy Management Admin — 시스템 명세

> **문서 역할**: 이 시스템이 *무엇을* 하는지 정의한다 (기능 · 데이터 · API · 화면).
> 개발 규칙/명령/디렉터리 구조는 `AGENTS.md`, 디자인 시스템은 `STYLE.md`를 따른다.
>
> 상태: **v0.4 (2026-11-25) — 1차 구현 완료, 코드 검토 반영**. 확정된 결정은 §13, 미결 사항에 대한 답변은 §14, 코드 검토 결과와 보강 항목은 §15.
> 2026-11-25: 관리자 시스템을 저장소 루트의 `admin/` 아래로 옮겼다(`admin/backend`, `admin/frontend`, `admin/docs`).

---

## 1. 개요

학원 관리 시스템(Academy Management System)의 **관리자 페이지**이다.
개발자와 시스템 운영자가 사용하며, 학원을 등록·관리하고 각 학원의 접속 로그를 모니터링한다.

- 학원을 등록하고 관리한다.
- 학원마다 원장 계정이 하나씩 있다. (원장 계정을 어디서 만들지는 §14에서 정한다)
- 학원별 기능(메뉴)은 **별도 프로젝트(학원 서비스)**에서 만든다. 이 시스템은 학원 서비스에 다음을 제공한다.
  - 학원 레지스트리 (slug, DB 스키마)
  - 로그 수집 API
  - 점검 모드 상태 조회
  - 지점 등록·수정 API (학원 서비스가 지점을 직접 관리, §8.7)
  - 메시지 발송 자격증명 제공 (솔라피 키·시크릿, 카카오 발신 프로필 ID, 문자 발신번호, §8.8)
- 관리자 역할은 **슈퍼 관리자** 하나뿐이며, 모든 학원에 대해 전체 권한을 가진다.

### 프로젝트 구분

저장소 루트는 `academy-management/`이며, 관리자 시스템은 `admin/` 아래에 있다 (2026-11-25 재구성).

| 디렉터리 | 이름 | 설명 |
|----------|------|------|
| `admin/frontend/` | academy-management | 관리자 페이지 (React SPA) |
| `admin/backend/` | academy-admin-api | API 서버 (Flask) |
| `admin/docs/` | — | 관리자 시스템 문서 (ADMIN.md · STYLE.md · AGENTS.md) |
| `academies/{학원}/` | 예: ankle-breaker | 학원 서비스. 학원마다 독립 프로젝트로 만들고 이 시스템의 API를 호출한다 |

### 서비스 범위 (Web & Mobile Web)

| 구분 | 기능 |
|------|------|
| 인증 | 로그인(이메일·비밀번호), 로그아웃, 비밀번호 변경(로그인 상태), 비밀번호 재설정(이메일 링크) |
| 학원 | 학원 등록/수정/조회, 상태 관리(활성/비활성), 이미지 업로드, API Key 발급, 지점 관리 |
| 로그 | 학원 서비스에서 접속 로그와 메뉴 접속 로그를 받아 저장하고, 조회·통계를 제공 |
| 설정 | 점검 모드, 학원 등록 기본값 |

> **삭제 기능 없음**: 학원과 지점은 삭제하지 않고 `inactive` 상태로 전환해 관리한다.

---

## 2. 시스템 구성

### 기술 스택

| 구분 | 기술 |
|------|------|
| Frontend | React 19 + Vite 8, 순수 CSS, Radix UI (Headless) |
| Backend | Python 3.11+ (서버 설치본 3.14), Flask |
| ORM / DB 드라이버 | Flask-SQLAlchemy + psycopg 3 |
| 인증 | flask-jwt-extended |
| WSGI | Gunicorn |
| Web Server | Nginx |
| Database | PostgreSQL (서버 설치본 18) |
| 문자 발송 | 솔라피(Solapi). 이 시스템은 학원별 키를 보관해 학원 서비스에 내려주고(§8.8), 실제 발송은 학원 서비스가 한다 |
| 이메일 | Gmail SMTP (비밀번호 재설정 메일) |

### 아키텍처 및 포트

```
[관리자 브라우저]                         [학원 서비스 서버들]
       │ https://admin.sports-academy.net                     │ (서버 간 호출, API Key)
       ▼                                        ▼
   [Nginx :443 admin.sports-academy.net] ── /  → admin/frontend/dist (SPA, history fallback)
       │          ── /uploads/   → admin/backend/uploads/ (정적 이미지)
       │          ── /api/       → proxy
       ▼
   [Gunicorn 127.0.0.1:5001] ── Flask API
       ▼
   [PostgreSQL 127.0.0.1:5432 / DB: academy]
       ├── admin 스키마   — 관리자·학원·지점·로그·설정 테이블
       ├── {schema} 스키마 — 학원별 스키마. 이름은 slug의 `-`를 `_`로 바꾼 값 (§4.2). 학원 등록 시 생성, 내부 테이블은 학원 서비스가 관리
       └── ...
```

- **외부 입구는 443 하나이고, 서비스는 도메인으로 나눈다** (2026-11-25):

| 도메인 | 대상 | 설정 파일 |
|---|---|---|
| `admin.sports-academy.net` | 관리자 화면 + 관리자 API (`/api/` → 5001) | `admin/frontend/academy-admin-nginx` |
| `api.sports-academy.net` | 학원 서비스용 API만 (`/api/service/*`, `POST /api/logs/access·menu`, `/api/health`). 관리자 API(`/api/auth`, `/api/academies` …)는 404 | 같은 파일 |
| `ankle-breaker.sports-academy.net` | ankle-breaker 화면(`/app/`) + API (`/api/` → 5011) | `academies/ankle-breaker/frontend/ankle-breaker-nginx` |

- 같은 서버의 학원 서비스는 admin API를 외부 도메인 대신 `http://127.0.0.1:5001`로 부른다. `api.sports-academy.net`은 다른 서버로 옮긴 학원 서비스용이다.
- 관리자 페이지 주소는 `https://admin.sports-academy.net`(443)이다. 80과 예전 5002는 HTTPS로 이동만 시킨다. 외부에 열 포트는 80·443(·이동용 5002)이고, 5001(Gunicorn)은 `127.0.0.1`에만 바인딩한다.
- 프론트엔드와 API가 **같은 출처(origin)**에서 서비스되므로 CORS 설정이 필요 없다. 개발 환경에서는 Vite proxy로 같은 구조를 만든다.
- 학원 서비스는 각 학원 주소(`https://{slug}.sports-academy.net/app`)에서 동작하며, **자기 서버(백엔드)에서** 이 API를 호출한다 (§6.1). 같은 EC2면 `http://127.0.0.1:5001`, 다른 서버면 `https://api.sports-academy.net`.

---

## 3. 인증

### 3.1 방식

- JWT 이중 토큰 방식: Access Token + Refresh Token
- 비밀번호 해시: `werkzeug.security` (scrypt). 평문 비밀번호는 저장하거나 로그에 남기지 않는다.
- 없는 계정이나 비활성 계정으로 로그인해도 더미 해시로 검증을 한 번 실행한다. 응답 시간으로 계정 존재 여부를 알 수 없게 하기 위해서다.

| 항목 | 값 | 전달 / 보관 |
|------|-----|-------------|
| 알고리즘 | HS256 | — |
| Access Token | 900초 (15분) | 응답 JSON으로 받아 **메모리에만** 보관하고, `Authorization: Bearer` 헤더로 보낸다 |
| Refresh Token | 604,800초 (7일) | **httpOnly 쿠키** (`Path=/api/auth`, `SameSite=Strict`). CSRF 방어로 `X-CSRF-TOKEN` 헤더를 요구한다 |

- 401(`TOKEN_EXPIRED`) 응답을 받으면 프론트엔드가 `/api/auth/refresh`를 호출해 Access Token을 갱신하고 원래 요청을 다시 보낸다. 동시에 여러 요청이 401을 받아도 갱신 호출은 한 번만 한다.
- 페이지를 새로 고치면 메모리의 토큰이 사라지므로, 앱이 시작될 때 `/refresh`를 한 번 호출해 세션을 복구한다.
- **세션을 잃은 것으로 보는 경우는 `/refresh`(또는 보호된 API)가 `401`을 돌려줄 때뿐이다.** 네트워크 오류나 `5xx`는 일시적인 실패로 보고 세션을 유지한다. 요청 중이면 그 요청만 실패로 알리고, 앱 시작 시 세션 확인이 실패하면 "서버에 연결할 수 없습니다" 화면과 다시 시도 버튼을 보여 준다.
- **로그아웃**: Access/Refresh 토큰의 `jti`를 `token_blocklist`에 등록하고 쿠키를 삭제한다. 서버 호출이 실패하면(네트워크·`5xx`) 화면도 로그인 상태를 유지하고 다시 시도하라고 알린다. 화면만 지우면 refresh 쿠키가 남아 새로 고침 때 다시 로그인되기 때문이다. 서버가 `401`이면 이미 끝난 세션이므로 화면을 지운다.
- **비밀번호 변경·재설정 후**: `password_changed_at` 이전에 발급된(`iat`) 토큰은 모두 거부한다. 다른 기기의 세션도 이때 함께 만료된다.
- `JWT_COOKIE_SECURE`는 환경변수로 설정한다. 운영은 HTTPS(`https://admin.sports-academy.net`)이므로 `true`다(2026-11-25 적용). HTTP로 접속하면 refresh 쿠키가 저장되지 않아 로그인 유지가 안 되므로, HTTP 주소는 모두 HTTPS로 이동시킨다.

### 3.2 비밀번호 정책

- 8자 이상이며, 영문·숫자·특수문자를 각각 1자 이상 포함한다.
- 새 비밀번호는 현재 비밀번호와 같을 수 없다.

### 3.3 비밀번호 재설정 흐름 (비로그인)

1. 로그인 화면의 "비밀번호 찾기"에서 이메일을 입력한다 → `POST /api/auth/password/reset-request`
2. 등록된 이메일이면 재설정 링크를 발송한다 (Gmail SMTP). **등록 여부와 관계없이 항상 같은 응답(200)**을 돌려준다 (계정 존재 여부 노출 방지).
3. 링크 형식: `{FRONTEND_URL}/reset-password?token=...`
   - 토큰은 32바이트 랜덤 값이고, DB에는 SHA-256 해시만 저장한다.
   - **30분 후 만료**되며 **한 번만** 사용할 수 있다.
4. 새 비밀번호를 설정한다 → `POST /api/auth/password/reset`

### 3.4 비밀번호 변경 (로그인 상태)

- 계정 화면에서 현재 비밀번호와 새 비밀번호를 입력한다 → `PUT /api/auth/password/change`

### 3.5 관리자 계정

- 관리자 계정은 **CLI로만** 만든다: `flask create-superadmin` (`.env`의 `SUPERADMIN_EMAIL`, `SUPERADMIN_PASSWORD` 사용)
- 관리자 계정을 관리하는 화면은 만들지 않는다.

---

## 4. 학원

### 4.1 학원 속성 (`admin.academies`)

| 필드 | 컬럼 | 타입 | 규칙 |
|------|------|------|------|
| 사업자 등록번호 | `business_no` | `CHAR(10)` | **필수**. 하이픈 없이 숫자 10자리로 저장하고 화면에는 `000-00-00000` 형식으로 표시. 체크섬 검증 |
| 학원명 | `name` | `VARCHAR(100)` | **필수** |
| slug | `slug` | `VARCHAR(63)` | **필수, 고유, 수정 불가** (§4.2) |
| 종목 | `sport` | `VARCHAR(50)` | 자유 입력 |
| 앰블럼 | `emblem_path` | `VARCHAR(255)` | 이미지 업로드 (§4.5) |
| 대표사진 | `photo_path` | `VARCHAR(255)` | 이미지 업로드 (§4.5) |
| 대표자 | `representative` | `VARCHAR(50)` | **필수** |
| 전화번호(유선) | `phone` | `VARCHAR(20)` | |
| 전화번호(휴대폰) | `mobile` | `VARCHAR(20)` | |
| 이메일 | `email` | `VARCHAR(255)` | **필수**, 이메일 형식 |
| 주소 | `address` | `VARCHAR(255)` | |
| 세부 주소 | `address_detail` | `VARCHAR(255)` | 동・호수 등 직접 입력 (`12_address_detail.sql`) |
| 홈페이지 | `homepage` | `VARCHAR(255)` | `http(s)://` URL |
| 카카오 발신 프로필 ID | `kakao_channel_profile_id` | `VARCHAR(100)` | 솔라피 발신 프로필 ID(pfId), 예: `KA01PF…`. 솔라피 콘솔의 카카오 채널(발신 프로필) 목록에서 확인 |
| 문자 발신번호 | `sms_sender_number` | `VARCHAR(20)` | 솔라피에 등록한 발신번호 (2026-11-26) |
| 상태 | `status` | `VARCHAR(10)` | `active` / `inactive`, 기본값은 설정의 `academy_defaults.status` (없으면 `active`) |
| 솔라피 키 | `solapi_api_key_enc` | `TEXT` | 암호화 저장 (§4.6) |
| 솔라피 시크릿 | `solapi_api_secret_enc` | `TEXT` | 암호화 저장 (§4.6) |
| PG사 정보 | `pg_info` | `JSONB` | 예약 컬럼. PG사를 정한 뒤 구조를 정의한다 |
| 노트 | `note` | `TEXT` | 관리 메모 |
| API Key | `api_key_prefix`, `api_key_hash`, `api_key_issued_at` | | 로그 수집용 키 (§4.4) |
| 원장 로그인 비밀번호 | `owner_password_hash`, `owner_password_changed_at` | Y(등록 시) | 학원 이메일(`email`)로 학원 서비스에 원장으로 로그인할 비밀번호. werkzeug 해시만 저장. 등록 때 필수, 수정 때는 보낼 때만 바꾸고 지울 수 없다. 응답에는 `owner_password_set`, `owner_password_changed_at`만 준다. 정책: 8자 이상, 영문·숫자·특수문자 각 1자 이상 (`11_academies_owner_password.sql`) |
| — | `created_at`, `updated_at` | `TIMESTAMPTZ` | |

### 4.2 slug 규칙

- slug는 학원의 **고유 식별자**이다. 다음 두 곳에 쓴다.
  - **DB 스키마 이름**: slug의 하이픈(`-`)을 밑줄(`_`)로 바꾼 값이다 (예: `test` → `test`, `ankle-breaker` → `ankle_breaker`). 따옴표 없이 SQL에 쓸 수 있게 하기 위해서다. slug에는 밑줄을 쓸 수 없으므로 서로 다른 slug가 같은 스키마 이름이 되지 않는다. 코드는 `academy_provisioning.schema_name(slug)` 하나로만 변환하고, 학원 API 응답의 `schema` 필드로도 내려준다 (2026-11-25 결정, §13 D13)
  - 학원 접속 URL: `https://{slug}.sports-academy.net/app`
- 형식: 영문 소문자와 하이픈(`-`)만 사용하고, 길이는 2~63자이다.
  - 정규식: `^[a-z][a-z-]{0,61}[a-z]$`
  - 하이픈을 연속으로 쓸 수 없다 (`--` 금지).
  - 길이 제한 63자는 PostgreSQL 식별자와 DNS 라벨의 최대 길이에 맞춘 것이다.
- 예약어로 사용할 수 없다: `admin`, `public`, `api`, `app`, `www`, `mail`, `static`, `assets`, `uploads`
- 등록한 뒤에는 **변경할 수 없다** (수정 API는 `slug` 필드를 무시한다).
- 스키마 이름은 문자열로 이어 붙이지 않고 항상 `psycopg.sql.Identifier`로 넣는다.
- 중복 검사: `GET /api/academies/check-slug?slug=` 로 확인한다. 이미 등록된 학원뿐 아니라 **변환한 스키마 이름이 DB에 이미 있는 경우**도 사용 불가로 처리한다.

### 4.3 학원 등록 처리 (한 트랜잭션)

1. 입력값을 검증한다 (slug 규칙, 예약어, 중복, 스키마 존재 여부).
2. `INSERT INTO admin.academies ...`
3. `CREATE SCHEMA {schema}` — `schema_name(slug)` (PostgreSQL은 DDL도 트랜잭션 안에서 처리되므로 실패하면 함께 롤백된다).
4. API Key를 발급한다. 해시만 저장하고, 평문은 **응답에 한 번만** 담아 보낸다.
5. 커밋한다.

> 스키마 안의 테이블과 원장 계정은 **학원 서비스가** 만든다. 관리자 시스템은 빈 스키마와 원장 로그인 비밀번호(`owner_password_hash`)만 둔다. 학원 서비스는 학원 이메일과 이 비밀번호로 처음 로그인할 때 원장 계정을 만든다 (§14 Q1).

### 4.4 학원 API Key (로그 수집 및 서비스 연동용)

- 형식: `ak_` + 랜덤 32바이트(base64url). 앞 8자를 `api_key_prefix`에 저장해 화면에 표시하고, 전체 키는 SHA-256 해시만 저장한다.
- 학원 등록 시 자동으로 발급한다. 재발급(`POST /api/academies/:id/api-key`)하면 **기존 키는 즉시 무효**가 된다.
- 평문 키는 발급·재발급 응답에서 **한 번만** 보여 준다. 이후에는 다시 조회할 수 없다.
- 학원 서비스는 요청 헤더에 `X-Academy-Slug`와 `X-Api-Key`를 함께 보낸다.
- 학원이 `inactive` 상태이면 로그 수집 요청에 `403`을 반환한다.

### 4.5 이미지 업로드 (앰블럼 / 대표사진)

- 허용 형식: `jpg`, `png`, `webp` (SVG는 XSS 위험 때문에 허용하지 않는다). 파일 크기는 최대 5MB.
- 확장자뿐 아니라 실제 파일 내용(매직 바이트)도 검증한다.
- 저장 경로: `{UPLOAD_DIR}/academies/{academy_id}/{emblem|photo}-{uuid}.{ext}`
- DB에는 상대 경로를 저장하고, 화면에서는 `/uploads/...` URL로 표시한다.
- 새 파일을 업로드하면 이전 파일은 삭제한다.

### 4.6 민감 정보 (솔라피 키/시크릿)

- `ENCRYPTION_KEY`(Fernet)로 **암호화해서 저장**한다.
- 관리자 API 조회 응답에는 평문을 보내지 않고 마스킹한 값만 보낸다 (예: `****abcd`).
- 평문은 학원 서비스용 `GET /api/service/credentials`(API Key 인증, §8.8)에서만 내려준다. 관리자 화면에서 키를 바꾸면 학원 서비스는 다음 조회부터 새 값을 쓴다.
- 수정 요청에서 필드를 빼거나 `null`로 보내면 기존 값을 유지하고, 빈 문자열(`""`)을 보내면 삭제한다.

---

## 5. 지점 (`admin.branches`)

학원 아래에 지점(branch)을 여러 개 등록해 관리한다.
지점은 관리자 화면(§8.4)과 학원 서비스(§8.7, API Key) 양쪽에서 등록·수정할 수 있고, 같은 `admin.branches` 행을 다룬다. 삭제는 없고 `inactive`로 전환한다.

| 필드 | 컬럼 | 타입 | 규칙 |
|------|------|------|------|
| 학원 | `academy_id` | `BIGINT` FK | |
| 지점명 | `name` | `VARCHAR(100)` | **필수**, 같은 학원 안에서 고유 |
| 주소 | `address` | `VARCHAR(255)` | **필수** |
| 세부 주소 | `address_detail` | `VARCHAR(255)` | 동・호수 등 직접 입력 (`12_address_detail.sql`) |
| 전화번호 | `phone` | `VARCHAR(20)` | |
| 담당자 | `manager` | `VARCHAR(50)` | |
| 담당자 이메일 | `manager_email` | `VARCHAR(255)` | 이메일 형식 (2026-11-25 추가) |
| 담당자 휴대폰 | `manager_phone` | `VARCHAR(20)` | 전화번호 형식 (2026-11-25 추가) |
| 운영시간 | `business_hours` | `VARCHAR(255)` | 자유 입력 (예: `평일 10:00-22:00 / 토 10:00-18:00`) |
| 상태 | `status` | `VARCHAR(10)` | `active` / `inactive`, 기본값 `active` |
| — | `created_at`, `updated_at` | `TIMESTAMPTZ` | |

---

## 6. 로그

학원별 접속 활동을 기록하고 조회한다. 로그는 각 학원 서비스가 API로 보내 준다.

### 6.1 수집 원칙

- 학원 서비스는 **자기 서버(백엔드)에서** 로그 API를 호출한다. 브라우저에서 직접 호출하면 API Key가 노출되므로 금지한다.
- 사용자의 실제 IP와 User-Agent는 학원 서비스가 확인해서 요청 본문에 담아 보낸다.
- 요청 하나에 로그 1건(객체)이나 여러 건(배열, 최대 100건)을 보낼 수 있다. 배열 안에 형식이 틀린 항목이 하나라도 있으면 전체를 거부한다 (`400`).
- 어느 학원의 로그인지는 API Key로 인증된 학원으로 정한다. 요청 본문의 slug는 사용하지 않는다.

### 6.2 접속 로그 (`admin.access_logs`)

사용자의 로그인/로그아웃 활동을 기록한다.

| 수집 항목 | 컬럼 | 타입 | 비고 |
|-----------|------|------|------|
| 학원 | `academy_id` | `BIGINT` FK | API Key로 확인한 학원 |
| 사용자 ID | `user_id` | `VARCHAR(100)` | 학원 서비스에서 쓰는 사용자 식별자 |
| 접속 일시 | `occurred_at` | `TIMESTAMPTZ` | ISO 8601 |
| 접속 유형 | `event_type` | `VARCHAR(10)` | `login` / `logout` |
| IP 주소 | `ip` | `INET` | |
| User-Agent | `user_agent` | `TEXT` | 최대 512자에서 자른다 |
| — | `created_at` | `TIMESTAMPTZ` | 수신 시각 |

### 6.3 메뉴 접속 로그 (`admin.menu_logs`)

사용자가 접근한 메뉴(페이지)를 기록한다.

| 수집 항목 | 컬럼 | 타입 | 비고 |
|-----------|------|------|------|
| 학원 | `academy_id` | `BIGINT` FK | |
| 사용자 ID | `user_id` | `VARCHAR(100)` | |
| 메뉴 경로 | `menu_path` | `VARCHAR(255)` | 예: `/app/students` |
| 접근 일시 | `accessed_at` | `TIMESTAMPTZ` | |
| 체류 시간 | `duration_sec` | `INTEGER` | 해당 메뉴에 머문 시간(초). 모르면 `null` |
| — | `created_at` | `TIMESTAMPTZ` | 수신 시각 |

### 6.4 조회 / 통계

- 필터: 학원(`academy_id`), 기간(`from`, `to`), 사용자(`user_id`). 접속 로그는 `event_type`, 메뉴 로그는 `menu_path`(부분 일치) 필터를 추가로 지원한다.
- 기간을 지정하지 않으면 최근 7일을 조회한다. 한 번에 조회할 수 있는 기간은 최대 1년이다.
- 통계(`GET /api/logs/stats`): `period=day|week|month` 단위로 묶어서 집계한다. 기준 시간대는 `Asia/Seoul`이다.
  - 접속: 기간별 로그인 수, 순 사용자 수
  - 메뉴: 메뉴별 접근 수, 평균 체류 시간 (상위 N개)

### 6.5 보관 및 파기

- 접속 로그와 메뉴 접속 로그는 **2년간 보관**한다 (`LOG_RETENTION_DAYS=730`).
- `flask purge-logs` 명령이 기준일보다 오래된 로그를 삭제한다. 매일 1회 cron(또는 systemd timer)으로 실행한다.
- 만료된 `token_blocklist`와 `password_reset_tokens` 행도 같은 명령에서 함께 정리한다.

---

## 7. 설정 (`admin.settings`)

키-값(JSONB) 구조로 저장한다. 현재 정의된 키는 다음과 같다.

| key | value 예시 | 설명 |
|-----|-----------|------|
| `maintenance` | `{"enabled": false, "message": "", "starts_at": null, "ends_at": null}` | 전체 학원 대상 점검 모드와 공지 |
| `academy_defaults` | `{"status": "active", "sport": ""}` | 학원 등록 화면의 초기값 |

- 학원 서비스는 `GET /api/service/status`(API Key 인증)를 1분 간격으로 호출해 점검 상태를 확인한다.
- **점검 중 판정**: `enabled=true`이고 현재 시각이 `[starts_at, ends_at)` 안일 때다. 비어 있는 경계는 제한이 없다(둘 다 비면 켜는 즉시 점검). 그래서 `enabled=true`에 미래 `starts_at`을 넣으면 "예정된 점검"이 된다.
- `/api/service/status`는 저장된 값에 판정 결과 `active`를 더해 돌려준다. 학원 서비스는 `active`만 보고 점검 화면을 띄우고, `active=false`이지만 `enabled=true`이면 예정 공지로 쓸 수 있다.
- 저장 시 `starts_at`과 `ends_at`이 둘 다 있으면 시작이 종료보다 빨라야 한다 (`400`, `maintenance.ends_at`).
- 관리자 화면 상단 배너는 현재 `enabled`만 보고 표시한다(예정 상태도 "켜져 있음"으로 보인다).
- 점검 모드가 켜져 있으면 관리자 화면 상단에 주의 배너를 표시한다.

---

## 8. API 명세

### 8.1 공통 규약

- Base: `/api`. 요청과 응답은 모두 `application/json`이다 (파일 업로드만 `multipart/form-data`).
- 인증 방식:
  - 관리자 API: `Authorization: Bearer <access_token>`
  - 학원 서비스 API: `X-Academy-Slug` + `X-Api-Key` 헤더
- 일시는 ISO 8601 형식이며 시간대 오프셋을 포함한다. DB는 `TIMESTAMPTZ`로 저장하고, 화면에는 `Asia/Seoul` 기준으로 표시한다.
- JSON 필드 이름은 `snake_case`를 쓴다.

**성공 응답**
```json
{ "data": { ... } }
{ "data": [ ... ], "meta": { "page": 1, "size": 20, "total": 134 } }
```

**에러 응답**
```json
{ "error": { "code": "VALIDATION_ERROR", "message": "입력값을 확인하세요.", "fields": { "slug": "이미 사용 중입니다." } } }
```

| HTTP | code | 상황 |
|------|------|------|
| 400 | `VALIDATION_ERROR` | 입력값이 잘못됨 (`fields`에 필드별 메시지) |
| 401 | `UNAUTHORIZED` / `TOKEN_EXPIRED` / `INVALID_CREDENTIALS` | 인증 실패, 토큰 만료, 로그인 실패 |
| 403 | `FORBIDDEN` / `ACADEMY_INACTIVE` | 권한 없음, 비활성 학원 |
| 404 | `NOT_FOUND` | 대상 없음 |
| 409 | `CONFLICT` | 중복 (slug, 사업자번호, 지점명) |
| 413 | `FILE_TOO_LARGE` | 업로드 파일 크기 초과 |
| 503 | `SERVICE_UNAVAILABLE` | DB 연결 실패 (`/api/health`) |
| 500 | `INTERNAL_ERROR` | 서버 오류 (상세 내용은 서버 로그에만 남긴다) |

**목록 조회 공통 파라미터**: `page`(1부터 시작), `size`(기본 20, 최대 100), `sort`(예: `-created_at`).

### 8.2 인증 API

| Method | Endpoint | 인증 | 설명 |
|--------|----------|------|------|
| POST | `/api/auth/login` | — | 로그인. `{email, password}` → `{access_token, user}` + refresh 쿠키 |
| POST | `/api/auth/logout` | Bearer | 로그아웃 (토큰 무효화, 쿠키 삭제) |
| POST | `/api/auth/refresh` | Refresh 쿠키 + CSRF | Access Token 재발급 → `{access_token, user}` |
| GET | `/api/auth/me` | Bearer | 현재 관리자 정보 *(추가)* |
| POST | `/api/auth/password/reset-request` | — | 비밀번호 재설정 링크 발송 `{email}` |
| POST | `/api/auth/password/reset` | — | 비밀번호 재설정 `{token, new_password}` |
| PUT | `/api/auth/password/change` | Bearer | 비밀번호 변경 `{current_password, new_password}` → 새 `{access_token, user}` + 새 refresh 쿠키 (기존 세션은 모두 만료되므로 현재 기기만 다시 발급) |

### 8.3 학원 API (Bearer)

| Method | Endpoint | 설명 |
|--------|----------|------|
| GET | `/api/academies` | 학원 목록. 필터: `q`(학원명/slug/사업자번호), `status` |
| GET | `/api/academies/options` | 선택 목록용 전체 학원 `[{id, name, slug, status}]` (페이지 없음, 이름순). 로그 화면 학원 필터에서 쓴다 *(추가)* |
| GET | `/api/academies/check-slug?slug=` | slug 사용 가능 여부 `{available, reason}` *(추가)* |
| GET | `/api/academies/:id` | 학원 상세 (지점 수, 스키마 이름 `schema` 포함, 민감 정보는 마스킹) |
| POST | `/api/academies` | 학원 등록 → 응답에 평문 `api_key` 1회 포함 |
| PUT | `/api/academies/:id` | 학원 정보 수정 (slug 변경 불가) |
| PATCH | `/api/academies/:id/status` | 상태 변경 `{status}` |
| POST | `/api/academies/:id/images/:kind` | 이미지 업로드 (`kind` = `emblem` \| `photo`) *(추가)* |
| DELETE | `/api/academies/:id/images/:kind` | 이미지 삭제 *(추가)* |
| POST | `/api/academies/:id/api-key` | API Key 재발급 → 평문 1회 반환 *(추가)* |

### 8.4 지점 API (Bearer)

| Method | Endpoint | 설명 |
|--------|----------|------|
| GET | `/api/academies/:id/branches` | 지점 목록 (필터: `status`) |
| GET | `/api/academies/:id/branches/:branchId` | 지점 상세 |
| POST | `/api/academies/:id/branches` | 지점 등록 |
| PUT | `/api/academies/:id/branches/:branchId` | 지점 정보 수정 |
| PATCH | `/api/academies/:id/branches/:branchId/status` | 지점 상태 변경 |

### 8.5 로그 API

| Method | Endpoint | 인증 | 설명 |
|--------|----------|------|------|
| POST | `/api/logs/access` | API Key | 접속 로그 수집 (학원 서비스에서 호출) |
| POST | `/api/logs/menu` | API Key | 메뉴 접속 로그 수집 (학원 서비스에서 호출) |
| GET | `/api/logs/access` | Bearer | 접속 로그 조회 (필터: §6.4) |
| GET | `/api/logs/menu` | Bearer | 메뉴 접속 로그 조회 (필터: §6.4) |
| GET | `/api/logs/stats` | Bearer | 접속 통계. `type=access\|menu`, `period=day\|week\|month`, `academy_id`, `from`, `to` |

### 8.6 설정 API

| Method | Endpoint | 인증 | 설명 |
|--------|----------|------|------|
| GET | `/api/settings` | Bearer | 시스템 설정 전체 조회 |
| PUT | `/api/settings` | Bearer | 시스템 설정 수정 (보낸 키만 갱신) |
| GET | `/api/service/status` | API Key | 학원 서비스용 점검 상태 조회 → `{academy: {slug, status}, maintenance: {enabled, message, starts_at, ends_at, active}}` (`active`: §7 판정). 비활성 학원도 호출할 수 있다 *(추가)* |
| GET | `/api/health` | — | 헬스체크 `{status, db}` (DB 연결 포함). DB 연결이 실패하면 `503 SERVICE_UNAVAILABLE` *(추가)* |

### 8.7 학원 서비스 지점 API (API Key)

학원 서비스 백엔드가 자기 학원의 지점을 등록·수정한다. 대상 학원은 `X-Academy-Slug` + `X-Api-Key`로 인증한 학원이며, 다른 학원의 지점 id를 보내면 `404`다. 학원이 `inactive`이면 `403 ACADEMY_INACTIVE`. 요청 본문의 검증 규칙과 응답 형식은 §8.4와 같다(필드: §5).

| Method | Endpoint | 설명 |
|--------|----------|------|
| GET | `/api/service/branches` | 자기 학원 지점 목록 (필터: `status`), 등록 순 |
| GET | `/api/service/branches/:branchId` | 지점 상세 |
| POST | `/api/service/branches` | 지점 등록 `{name, address, address_detail?, phone?, manager?, manager_email?, manager_phone?, business_hours?, status?}` → `201` |
| PUT | `/api/service/branches/:branchId` | 지점 수정 (보낸 필드만) |
| PATCH | `/api/service/branches/:branchId/status` | 상태 변경 `{status}` |

- 학원 서비스의 "본점" 행도 이 API로 만든다. 어느 행이 본점인지는 학원 서비스가 자기 설정(예: ankle-breaker `academy_settings.head_branch_id`)으로 관리하며, 이 시스템은 구분하지 않는다.
- 브라우저에서 직접 호출하지 않는다 (API Key 노출 방지, §6.1과 같은 원칙).

### 8.8 학원 서비스 자격증명 API (API Key)

| Method | Endpoint | 설명 |
|--------|----------|------|
| GET | `/api/service/credentials` | 자기 학원의 메시지 발송 자격증명 → `{solapi: {api_key, api_secret}, kakao_channel_profile_id, sms_sender_number}`. 설정되지 않은 값은 `null`. `kakao_channel_profile_id`는 솔라피 발신 프로필 ID(pfId, `KA01PF…`), `sms_sender_number`는 솔라피에 등록한 문자 발신번호 (2026-11-26 추가) |

- 솔라피 키를 **평문으로** 돌려주는 유일한 API다. 응답에 `Cache-Control: no-store`를 붙인다. 학원이 `inactive`이면 `403 ACADEMY_INACTIVE`.
- 학원 서비스 규칙: 백엔드에서만 호출하고, 값은 **메모리에만** 둔다(파일·DB·로그에 남기지 않음). 앱 시작 시와 일정 간격(권장 10분)으로 다시 받고, 솔라피가 인증 오류를 돌려주면 즉시 다시 받는다.
- 결정 근거: 키를 학원 서비스 `.env`에 따로 두면 두 곳을 함께 바꿔야 하고 관리자 화면의 값과 어긋난다. 한 곳(이 시스템, Fernet 암호화)에서만 관리한다 (§13 D14).

> *(추가)* 표시는 원래 명세에 없던 엔드포인트로, 검토 과정에서 필요하다고 판단해 넣은 것이다.

---

## 9. 데이터베이스

### 9.1 구조

- DB 이름: `academy` (`DB_NAME`)
- `admin` 스키마: 이 시스템이 소유하는 모든 테이블
- 학원 스키마: 이름은 `schema_name(slug)`(§4.2). 학원을 등록할 때 이 시스템이 빈 스키마를 만들고, 학원 서비스는 `CREATE SCHEMA IF NOT EXISTS`로 같은 스키마에 테이블을 만든다.
- 앱 DB 사용자에게는 `academy` DB에 대한 `CREATE` 권한이 필요하다 (학원 스키마 생성용).

### 9.2 admin 스키마 테이블

| 테이블 | 설명 | 주요 제약 / 인덱스 |
|--------|------|-------------------|
| `schema_migrations` | 적용한 SQL 파일 이력 | PK `filename` |
| `admin_users` | 관리자 계정 (`email`, `password_hash`, `name`, `is_active`, `last_login_at`, `password_changed_at`) | `UNIQUE (lower(email))` |
| `password_reset_tokens` | 비밀번호 재설정 토큰 (`admin_user_id`, `token_hash`, `expires_at`, `used_at`) | `UNIQUE (token_hash)` |
| `token_blocklist` | 로그아웃 등으로 무효화한 JWT (`jti`, `token_type`, `expires_at`) | `UNIQUE (jti)`, 만료된 행은 주기적으로 삭제 |
| `academies` | 학원 (§4.1) | `UNIQUE (slug)`, `UNIQUE (business_no)`, `CHECK (status IN ('active','inactive'))` |
| `branches` | 지점 (§5) | FK `academy_id`, `UNIQUE (academy_id, name)` |
| `access_logs` | 접속 로그 (§6.2) | `INDEX (academy_id, occurred_at DESC)`, `INDEX (occurred_at)` |
| `menu_logs` | 메뉴 접속 로그 (§6.3) | `INDEX (academy_id, accessed_at DESC)`, `INDEX (accessed_at)` |
| `settings` | 시스템 설정 (`key`, `value JSONB`, `updated_at`, `updated_by`) | PK `key` |

- 모든 테이블의 PK는 `BIGINT GENERATED ALWAYS AS IDENTITY`이다 (`settings`, `schema_migrations` 제외).
- `updated_at`은 트리거로 자동 갱신한다.

### 9.3 SQL 파일 규칙

- 스키마는 **순수 SQL 파일로만** 관리한다. flask-migrate/Alembic은 사용하지 않으며, `db.create_all()`도 호출하지 않는다.
- 위치와 이름: `admin/backend/database/{NN}_{테이블명}.sql`. `NN`은 두 자리 실행 순번이다.

```
00_init.sql                 # admin 스키마, updated_at 트리거 함수, schema_migrations
01_admin_users.sql
02_password_reset_tokens.sql
03_token_blocklist.sql
04_academies.sql
05_branches.sql
06_access_logs.sql
07_menu_logs.sql
08_settings.sql             # 기본 설정 행 INSERT 포함
09_academies_kakao_channel.sql
10_branches_manager_contact.sql  # 지점 담당자 이메일·휴대폰
11_academies_owner_password.sql  # 학원 원장 로그인 비밀번호
12_address_detail.sql            # 학원·지점 세부 주소
```

- `flask init-db` 명령이 아직 적용하지 않은 파일을 순번대로 실행하고, 실행한 파일을 `schema_migrations`에 기록한다.
- 이미 적용한 파일은 고치지 않는다. 테이블을 바꿔야 하면 `09_alter_academies_xxx.sql`처럼 새 파일을 추가한다.
- SQLAlchemy 모델은 이미 있는 테이블을 매핑하는 용도로만 쓴다. 테이블 구조를 바꿀 때는 SQL 파일과 모델을 함께 수정한다.


### 9.4 학원 서비스가 쓰는 admin 테이블

- 원칙: 학원 서비스는 `admin` 스키마를 **읽기만** 하고, 쓰기는 이 시스템의 API를 거친다(지점 §8.7, 로그 §8.5).
- **허용 예외 — `token_blocklist`**: 학원 서비스는 로그아웃·무효화한 자기 JWT의 `jti`를 직접 INSERT한다(`ON CONFLICT (jti) DO NOTHING`). 넣는 값은 `jti`, `token_type`, `expires_at`뿐이고 `admin_user_id`는 비운다. 매 요청마다 블랙리스트를 조회하므로 API를 거치면 지연이 커서 예외로 둔다. 만료 행은 `purge-logs`가 함께 지운다 (2026-11-25, §15 B4).

---

## 10. 화면 구성 (Frontend Routes)

| 경로 | 페이지 | 설명 |
|------|--------|------|
| `/login` | LoginPage | 로그인 |
| `/forgot-password` | ForgotPasswordPage | 재설정 메일 요청 |
| `/reset-password?token=` | ResetPasswordPage | 새 비밀번호 설정 |
| `/` | — | `/academies`로 리다이렉트 |
| `/academies` | AcademiesPage | 목록 + 검색/상태 필터 + 등록 버튼 |
| `/academies/new` | AcademyFormPage | 학원 등록 → 완료 후 API Key 1회 표시 다이얼로그 |
| `/academies/:id` | AcademyDetailPage | 탭: **기본 정보**(수정) · **지점** · **연동**(API Key, 솔라피 키・시크릿・카카오 발신 프로필 ID・문자 발신번호 — 발신 프로필 ID・발신번호는 2026-12-01 기본 정보에서 옮김) · **로그**(해당 학원으로 필터된 로그) |
| `/logs` | LogsPage | 탭: 접속 로그 · 메뉴 로그 · 통계 |
| `/settings` | SettingsPage | 점검 모드, 학원 기본값 |
| `/account` | AccountPage | 내 정보, 비밀번호 변경 |

- `/login`, `/forgot-password`, `/reset-password`를 제외한 모든 경로는 로그인이 필요하다.
- 사이드바 메뉴: 학원 · 로그 · 설정. 헤더의 사용자 메뉴에서 계정, 테마(라이트/다크/시스템), 로그아웃을 선택한다.
- 모바일(1024px 미만)에서는 사이드바 대신 헤더의 메뉴 버튼으로 여는 Drawer 내비게이션을 사용한다.

---

## 11. 환경변수 (`admin/backend/.env`)

`admin/backend/.env.example`을 복사해 `admin/backend/.env`를 만들고 값을 채운다.
**민감 정보는 소스 코드나 문서에 직접 적지 않는다.** `.env`는 `.gitignore`에 반드시 포함한다.

```env
# Flask
FLASK_ENV=development                     # production 배포 시 변경
FRONTEND_URL=https://admin.sports-academy.net  # 재설정 메일 링크의 기준 URL

# JWT
JWT_SECRET_KEY=                           # 필수. 예: python -c "import secrets;print(secrets.token_urlsafe(64))"
JWT_ACCESS_TOKEN_EXPIRES=900              # 15분 (초)
JWT_REFRESH_TOKEN_EXPIRES=604800          # 7일 (초)
JWT_COOKIE_SECURE=true                    # 운영(HTTPS). 로컬 HTTP 개발 시에만 false

# 암호화 (솔라피 키 등)
ENCRYPTION_KEY=                           # 필수. Fernet 키: python -c "from cryptography.fernet import Fernet;print(Fernet.generate_key().decode())"

# 데이터베이스
DB_HOST=127.0.0.1
DB_PORT=5432
DB_USER=
DB_PASSWORD=
DB_NAME=academy
DB_ADMIN_SCHEMA=admin
TEST_DB_NAME=academy_test                 # pytest 전용 DB (테스트할 때마다 초기화됨)

# SMTP (Gmail)
SMTP_HOST=smtp.gmail.com
SMTP_PORT=465
SMTP_USER=
SMTP_PASSWORD=                            # Gmail 앱 비밀번호
SMTP_FROM=                                # 비우면 SMTP_USER 사용

# 업로드
UPLOAD_DIR=uploads                        # admin/backend/ 기준 상대 경로 또는 절대 경로

# 로그 보관
LOG_RETENTION_DAYS=730                    # 2년

# 최초 관리자 생성 (flask create-superadmin)
SUPERADMIN_EMAIL=
SUPERADMIN_PASSWORD=
```

> 숫자·불리언 항목은 값이 비어 있으면(`KEY=`) 기본값을 쓴다.
>
> 원래 문서와 달라진 점: `.env` 위치를 프로젝트 루트에서 `backend/.env`(현재 `admin/backend/.env`)로 옮겼다. `DB_ACADEMY_NAME`은 `DB_NAME`으로 이름을 바꿨다. `JWT_ALGORITHM`은 HS256 고정이라 설정 항목에서 뺐다.

---

## 12. 배포

1. Python 가상환경을 만들고 `pip install -r requirements.txt`로 의존성을 설치한다.
2. `admin/backend/.env`를 설정한다.
3. PostgreSQL에 `academy` DB와 앱 사용자를 만든다. 앱 사용자에게 `CREATE` 권한을 준다.
4. `flask init-db`로 SQL 파일을 적용한다.
5. `flask create-superadmin`으로 관리자 계정을 만든다.
6. `admin/frontend`에서 `npm ci && npm run build`로 `dist/`를 만든다.
7. Nginx 사이트를 설정한다: `:5002` 포트, `dist` 정적 서빙(SPA fallback), `/api/` → `127.0.0.1:5001` 프록시, `/uploads/` 정적 서빙, `client_max_body_size 6m`. 설정 파일: `admin/frontend/academy-admin-nginx` (`/etc/nginx/sites-available/academy-admin`에 복사하고 `sites-enabled`에 링크한 뒤 `nginx -t && systemctl reload nginx`). 보안 헤더(`nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`), `/assets/` 1년 캐시, `index.html` 캐시 안 함이 들어 있다.
8. systemd 서비스로 `gunicorn -c gunicorn.conf.py run:app`를 실행한다 (`bind 127.0.0.1:5001`). 유닛 파일: `admin/backend/academy-admin-api.service` (`/etc/systemd/system/`에 복사 후 `systemctl enable --now`).
9. AWS 보안 그룹에서 80·443(·이동용 5002)만 연다. (2026-11-25 현재 `sprots-sg`에는 5001·5011(내부 전용 Gunicorn)과 22가 `0.0.0.0/0`으로 열려 있다. Gunicorn은 `127.0.0.1`에만 바인딩되어 실제로는 막혀 있지만 규칙은 삭제하고, 22는 관리자 IP로 좁힌다. AGENTS.md "현재 상태" 참고)
10. 매일 1회 `flask purge-logs`를 실행하도록 systemd timer를 등록한다 (§6.5). 유닛 파일: `admin/backend/academy-admin-purge-logs.service` + `.timer` (매일 04:00 KST).

---

## 13. 결정 사항 (v0.2 검토 결과)

| # | 항목 | 결정 | 근거 |
|---|------|------|------|
| D1 | DB 스키마 관리 | 순수 SQL 파일 + `schema_migrations`. flask-migrate 제거 | 학원별 스키마를 동적으로 만들어야 하고, SQL을 직접 관리하는 쪽이 명확함 |
| D2 | 관리자 계정 | `.env` + `flask create-superadmin`. 문서에 적혀 있던 자격증명 삭제 | 민감 정보를 문서에 적지 않는다는 원칙 |
| D3 | 로그 수집 인증 | 학원별 API Key (해시 저장, 재발급 가능) | 학원별로 위조를 막고 개별 폐기할 수 있음 |
| D4 | STYLE.md | Workboard 원본을 관리자 페이지 범위로 축약 | 캘린더·업무보드 등 관련 없는 내용 제거 |
| D5 | 토큰 보관 | Access는 메모리, Refresh는 httpOnly 쿠키 + CSRF | localStorage에 두면 XSS로 탈취될 위험 |
| D6 | 포트 | 외부 5002(Nginx), 내부 5001(Gunicorn). 개발 환경도 같은 포트 사용 | 같은 출처로 운영하므로 CORS 불필요 |
| D7 | 솔라피 키 | Fernet 암호화 저장, 응답에서는 마스킹 | 외부 서비스 자격증명 보호 |
| D8 | 이미지 저장 | 로컬 디스크(`UPLOAD_DIR`) + Nginx 정적 서빙 | 단일 서버 구성이므로 S3는 필요해지면 도입 |
| D9 | 삭제 정책 | 학원·지점 삭제 API 없음, 상태 전환만 지원 | 로그와 스키마의 참조 무결성 유지 |
| D10 | UI 라이브러리 | Radix UI Headless 사용 (STYLE.md의 `data-state` 패턴 전제) | 원래 AGENTS.md 기술 스택에서 빠져 있던 부분을 보완 |
| D11 | 통계 표시 | 차트 라이브러리 없이 표 + CSS 막대로 표시 | 의존성 최소화. 필요해지면 추가 |
| D12 | 모바일 내비게이션 | 1024px 미만에서 Drawer 사용 | 원본의 하단 탭 대신 관리자 메뉴 수(3개)에 맞춤 |
| D13 | 학원 스키마 이름 | slug의 `-`를 `_`로 바꾼 값 (2026-11-25). 이전에는 slug 그대로(`"ankle-breaker"`) | 학원 서비스 SQL에서 따옴표 없이 쓸 수 있다. ankle-breaker가 이미 `ankle_breaker`를 쓰고 있었다 |
| D14 | 솔라피 키 전달 | 학원 서비스는 `GET /api/service/credentials`로 받아 메모리에만 둔다. 학원 서비스 `.env`에는 두지 않는다 (2026-11-25) | 키를 한 곳에서만 관리하고, 관리자 화면에서 바꾸면 바로 반영된다 |

---

## 14. 미결 사항 답변 (2026-11-09 확정)

| # | 질문 | 답변 (확정) | 반영 위치 |
|---|------|-------------|-----------|
| Q1 | 원장 계정과 `{slug}` 스키마 내부 테이블은 누가 만드는가? | 관리자 시스템은 **빈 스키마만** 만든다. 원장 계정과 스키마 내부 테이블은 학원 서비스가 만든다 | §4.3 |
| Q2 | slug에 숫자를 허용하는가? (예: `abc2`) | **허용하지 않는다** (영문 소문자 + 하이픈만) | §4.2 |
| Q3 | 같은 사업자번호로 여러 학원을 등록할 수 있는가? | **등록할 수 없다** (`UNIQUE (business_no)`) | §4.1, §9.2 |
| Q4 | 로그 보관 기간과 파기 정책 | **2년 보관** 후 파기 (`flask purge-logs`, 매일 실행). 데이터가 많아지면 월 단위 파티셔닝 검토 | §6.5 |
| Q5 | 로그인 실패 횟수 제한 / 계정 잠금 | 1차 구현에서 **제외** | — |
| Q6 | PG사 정보 구조 | `pg_info` JSONB **예약 컬럼만** 둔다 (API/화면 미노출) | §4.1 |
| Q7 | 관리자 도메인과 HTTPS 적용 시점 | **2026-11-25 적용**: `https://admin.sports-academy.net`(Let's Encrypt, 자동 갱신). `http://admin.sports-academy.net`과 예전 주소 `http://13.124.79.112:5002`는 HTTPS 도메인으로 301 이동. `JWT_COOKIE_SECURE=true` | §3.1, §11, §12 |
| Q8 | 학원 서비스가 점검 모드를 어떻게 반영하는가 | 학원 서비스가 `GET /api/service/status`를 **1분 간격**으로 호출한다 | §7 |

---

## 15. 코드 검토 결과와 보강 항목 (2026-11-25)

`admin/backend`(API·모델·CLI)와 `admin/frontend`(화면·API 래퍼)를 문서와 맞춰 본 결과다. 검토 시점에 백엔드 테스트 32개, 프론트엔드 `lint`·`build`는 모두 통과했다.
우선순위: **상** = 학원 서비스 연동을 막거나 데이터·보안에 영향, **중** = 사용자에게 보이는 오동작, **하** = 품질·일관성.

### 15.1 백엔드 · 학원 서비스 연동 (B)

| # | 우선 | 항목 | 현재 | 보강 방향 |
|---|---|---|---|---|
| B1 | ✅ 처리 | 학원 서비스용 지점 API 없음 | (이전) 지점 API는 관리자 Bearer 전용이었다 | **2026-11-25 처리**: API Key 인증 `/api/service/branches` 추가(§8.7). 관리자 지점 API와 검증·응답을 공유한다(`branches.py`의 `clean_branch`·`check_branch_name`·`get_branch`). 테스트 5개 추가 |
| B10 | ✅ 처리 | 지점 관리자 연락처 컬럼 없음 | (이전) `admin.branches`에는 `manager`(이름)만 있었다 | **2026-11-25 처리**: `10_branches_manager_contact.sql`로 `manager_email`, `manager_phone` 추가(§5). 관리자·학원 서비스 지점 API 모두에서 검증·응답하고, 관리자 화면 지점 등록/수정 시트에 입력란을 추가했다. 운영 DB `academy`에도 적용했다 |
| B2 | ✅ 처리 | slug와 스키마 이름 불일치 | (이전) 학원 등록은 slug 그대로 `"ankle-breaker"`를 만들었고, ankle-breaker는 `ankle_breaker`를 썼다 | **2026-11-25 처리**: 스키마 이름 = slug의 `-` → `_` (§4.2, D13). `schema_name()` 추가, 등록·중복 검사·응답(`schema`)·화면(slug 미리보기, 연동 탭)에 반영, 테스트 2개 추가. 비어 있던 `"ankle-breaker"` 스키마는 객체가 없는 것을 확인하고 삭제했다 |
| B3 | ✅ 처리 | 솔라피 키를 학원 서비스에 넘기는 경로 없음 | (이전) 키는 이 시스템에만 있고 학원 서비스가 받아 갈 API가 없었다 | **2026-11-25 처리**: (가)안 채택. API Key 인증 `GET /api/service/credentials` 추가(§8.8, D14), `no-store`, 테스트 2개. ankle-breaker 문서의 `SOLAPI_*` 환경변수 설명은 이 API로 바꿨다 |
| B4 | ✅ 처리 | `token_blocklist` 공유 | ankle-breaker는 로그아웃 토큰의 `jti`를 `admin.token_blocklist`에 직접 INSERT한다 | **2026-11-25 처리 (문서화)**: 지금 동작을 유지하고 "admin 스키마 읽기 전용" 원칙의 **허용 예외**로 정했다(§9.4). 학원 서비스는 `jti`, `token_type`, `expires_at`만 넣고 `admin_user_id`는 비운다. 정리는 `purge-logs`가 함께 한다 |
| B5 | ✅ 처리 | 로그인 시간차로 계정 존재 노출 | (이전) 없는 이메일은 해시 검증 없이 바로 401 | **2026-11-25 처리**: 없는·비활성 계정도 더미 해시로 한 번 검증한다(§3.1). 테스트 추가 |
| B6 | ✅ 처리 | 헬스체크 실패 코드 | (이전) DB 실패 시 `500 INTERNAL_ERROR` | **2026-11-25 처리**: `503 SERVICE_UNAVAILABLE`(§8.1, §8.6). 테스트 추가 |
| B7 | ✅ 처리 | 점검 기간 해석 미정 | (이전) 기간을 저장만 하고 서버 검증이 없었다 | **2026-11-25 처리**: 판정 규칙을 정하고(§7) `/api/service/status`에 `active` 추가, 시작 ≥ 종료 저장 거부. 테스트 추가. 관리자 배너가 예정 상태를 구분하지 않는 점은 남아 있다 |
| B8 | ✅ 처리 | 환경변수 빈 값 처리 | (이전) `KEY=`이면 `int("")` 오류로 앱이 뜨지 않았다 | **2026-11-25 처리**: `_int`·`_bool`은 빈 값이면 기본값을 쓴다(§11). 테스트 추가 |
| B9 | ✅ 처리 | 빈 서비스 파일 | (이전) `academy-admin-api.service`가 0바이트 | **2026-11-25 처리**: `admin/backend` 경로 기준 유닛(`academy-admin-api.service`)과 로그 정리 타이머(`academy-admin-purge-logs.service`/`.timer`)를 작성했다(§12). `systemd-analyze verify` 통과, 설치는 하지 않았다. 다른 경로를 가리키는 기존 `sports-academy-api.service`는 그대로 두었다 |

### 15.2 프론트엔드 (F)

| # | 우선 | 항목 | 위치 | 보강 방향 |
|---|---|---|---|---|
| F1 | ✅ 처리 | API Key 복사 실패를 성공으로 처리할 수 있음 | `components/common/KeyRevealDialog.jsx` | **2026-11-25 처리**: 대체 복사를 Dialog 안의 키(`code`)를 선택해 실행하도록 바꿨다(포커스 트랩 안). 복사 성공을 닫기 조건에서 빼고, "보관했습니다" 체크로만 닫을 수 있다. 실패하면 키를 선택해 두고 직접 복사를 안내한다. lint·build 통과, 브라우저 확인은 하지 못했다(서버에 브라우저 없음) |
| F2 | ✅ 처리 | 표 행을 키보드로 열 수 없음 | `components/ui/Table.jsx` | **2026-11-25 처리**: `onRowClick`이 있는 행은 `tabIndex=0`, Enter·Space로 열리고, 포커스 테두리를 표시한다. 학원 목록·지점·접속 로그 상세에 함께 적용된다 |
| F3 | ✅ 처리 | 테마 상태 이중화 | `context/ThemeContext.jsx`, `hooks/useTheme.js` | **2026-11-25 처리**: 테마를 `ThemeProvider` 하나로 옮겨 헤더와 토스트가 같은 상태를 쓴다. OS 테마 변경은 "시스템"을 고른 경우에만 따른다. localStorage가 막혀도 동작한다 |
| F4 | ✅ 처리 | 로그아웃 실패 시 세션이 살아남음 | `context/AuthContext.jsx` `logout` | **2026-11-25 처리**: 서버 로그아웃이 실패하면 화면 상태를 지우지 않고 오류 토스트로 다시 시도를 안내한다. `401`이면 지운다(§3.1) |
| F5 | ✅ 처리 | 일시적 네트워크 오류로 로그아웃 | `services/api.js`, `context/AuthContext.jsx`, `routes/guards.jsx` | **2026-11-25 처리**: `isSessionLost()`(401만 true)를 기준으로, 갱신이 네트워크·5xx로 실패하면 세션을 유지하고 해당 요청만 실패시킨다. 앱 시작 시 세션 확인이 일시적으로 실패하면 `error` 상태로 "다시 시도" 화면을 보여 준다. fetch를 흉내 낸 스크립트로 네트워크 오류·503·401 세 경우를 확인했다 |
| F6 | ✅ 처리 | 불러오기 실패 화면 없음 | `components/common/EmptyState.jsx`의 `LoadError` | **2026-11-25 처리**: 설정, 통계, 학원 목록, 접속·메뉴 로그, 지점 탭, 학원 상세에서 불러오기가 실패하면 빈 목록 대신 오류 메시지와 "다시 시도" 버튼을 보여 준다. 학원 상세는 `404`일 때만 "학원을 찾을 수 없습니다"를 보여 준다 |
| F7 | ✅ 처리 | 학원 등록 폼의 변경 감지 | `pages/AcademyFormPage.jsx` | **2026-11-25 처리**: 설정의 기본 종목까지 넣은 초기값과 비교하고, 솔라피 키·이미지 선택도 변경으로 본다 |
| F8 | ✅ 처리 | 로그인 관련 | `pages/LoginPage.jsx` | **2026-11-25 처리**: 원래 주소로 돌아갈 때 `?query`·`#hash`까지 유지한다. 버튼 비활성 조건을 없애고, 제출 시 폼 값(FormData)을 읽어 자동 완성 값도 받는다. 빈 값이면 안내 문구를 보여 준다 |
| F9 | ✅ 처리 | 렌더 중 부작용·미처리 예외 | `BranchesTab.jsx`, `SecretField.jsx` | **2026-11-25 처리**: 지점 수 콜백을 state updater 밖(이벤트 핸들러)으로 옮겼다. SecretField는 저장 실패를 잡아 편집 상태를 유지한다(오류 토스트는 호출한 쪽이 띄운다) |
| F10 | ✅ 처리 | 기간 선택 제한 | `components/common/DateRangePicker.jsx` | **2026-11-25 처리**: 시작일을 고르면 366일을 넘는 날짜를 비활성화하고 안내 문구에 한도를 표시한다. 열 때마다 달력이 현재 값의 달로 이동한다 |
| F11 | ✅ 처리 | 모바일·접근성 | `MobileNav.jsx`, `FilterBar.css`, `DateRangePicker.jsx`, `Segmented.jsx` | **2026-11-25 처리**: 1024px 이상이 되면 열린 Drawer를 닫고, Drawer에 "메뉴 닫기" 버튼을 넣었다. 필터 입력의 고정 폭을 `.filter-bar__field`(모바일 100%)로 바꿨다. 달력 날짜 버튼이 "2026년 11월 25일, 시작일"처럼 읽히고 `aria-pressed`를 갖는다. `Segmented`는 Tab 한 번으로 들어가 방향키·Home·End로 고른다 |
| F12 | ✅ 처리 | 학원 선택 목록 100개 제한 | `pages/LogsPage.jsx` | **2026-11-25 처리**: 페이지 없는 경량 목록 `GET /api/academies/options`를 추가해 로그 필터가 모든 학원을 보여 준다(§8.3). 테스트 추가 |

- API 계약(필드명·엔드포인트·응답 형태)은 인증·학원·지점·로그·통계·설정 모두 백엔드와 일치한다. refresh 동시 호출은 한 번으로 묶이고, `X-CSRF-TOKEN`도 올바르게 보낸다. XSS로 이어지는 코드(`dangerouslySetInnerHTML` 등)는 없고, API Key·솔라피 값은 로그나 저장소에 남지 않는다.
- STYLE.md와 코드가 다른 부분은 STYLE.md 머리말의 "구현과 다른 점"에 정리했다.

### 15.3 처리 순서 제안

1. 백엔드 항목(B1~B10)은 모두 처리했다.
2. 프론트엔드 항목(F1~F12)도 모두 처리했다.
3. 나머지는 운영 배포(§12) 전에 묶어서 처리한다.

