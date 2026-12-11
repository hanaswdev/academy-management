# SYSTEM.md — Sports Academy Management

> 스포츠 학원(농구교실 "앵클브레이커") 통합 운영 관리 시스템
>
> 상태: **v0.1 (2026-11-16) — 베이스라인 구축 완료**. 인증·지점·헬스체크 API, 프론트엔드 로그인·레이아웃 구현.

---

## 1. 기술 스택

| 계층 | 기술 | 버전 |
|---|---|---|
| **Frontend** | React + Vite | React 19.3, Vite 8.3 |
| **Backend** | Flask (Python) + Gunicorn | Flask 3.1, Python 3.14, Gunicorn 26.2 |
| **Database** | PostgreSQL | 18.x |
| **Reverse Proxy** | Nginx | 1.28 |
| **OS** | Ubuntu (AWS EC2) | 26.04 LTS |
| **Process Manager** | systemd | — |

### 주요 라이브러리

**Backend (Python)** — `backend/requirements.txt` (버전 고정)
- `psycopg2-binary` 2.9 — PostgreSQL 드라이버
- `Flask-JWT-Extended` 4.7 — JWT 발급·검증 (academy-management admin 백엔드와 같은 방식, 내부에서 PyJWT 사용)
- `Werkzeug` 3.1 `security` — 비밀번호 해시 (`generate_password_hash` / `check_password_hash`, 기본 scrypt)
- `flask-cors` 6.0 — CORS 처리 (같은 출처 운영 시 비활성)
- `solapi` 5.0 — 카카오 알림톡/SMS 발송
- `requests` 2.34 — 외부 API 호출
- `python-dotenv` 1.2 — 환경변수 로드

**Frontend (ankle-breaker)** — `frontend/package.json` (버전 고정)
- `react-router-dom` 7.18 — 라우팅 (basename `/app`)
- `react-icons` 5.7 (Lucide) — 아이콘
- `recharts` 3.10 — 차트/대시보드
- `react-daum-postcode` 4.0 — 카카오 주소 검색
- `@dnd-kit/*` — 드래그 앤 드롭 (메뉴 정렬 등)
- `jspdf` 4.2 + `html2canvas` 1.4 — PDF 생성
- `dompurify` 3.4 — XSS 방지

---

## 2. 아키텍처

### 서비스 포트

| 용도 | 개발 | 운영 |
|------|------|------|
| Frontend (외부 노출) | (개발 모드로 되돌릴 때만) Vite dev server `127.0.0.1:5173` | Nginx `:443` `https://ankle-breaker.sports-academy.net` (dist + `/api`·`/uploads` 프록시). `:80`과 예전 `:5010`은 HTTPS로 301 이동 |
| Backend | `flask run` → `127.0.0.1:5011` | Gunicorn `127.0.0.1:5011` |

- 개발 환경에서는 Vite `server.proxy`가 `/api`와 `/uploads`를 `http://127.0.0.1:5011`로 넘긴다. 프론트엔드와 API가 같은 출처이므로 **CORS를 쓰지 않는다**.
- 5011(Gunicorn)은 `127.0.0.1`에만 바인딩한다. 외부 입구는 **443(도메인)** 하나이고, 어느 서비스로 갈지는 Nginx가 도메인으로 정한다 (2026-11-25):

| 도메인 | 대상 |
|---|---|
| `ankle-breaker.sports-academy.net` | 이 서비스 (`/app/` 화면, `/api/` → 5011) |
| `admin.sports-academy.net` | academy-management 관리자 (`/api/` → 5001) |
| `api.sports-academy.net` | academy-management의 학원 서비스용 API만 (`/api/service/*`, `POST /api/logs/*`). 다른 서버의 학원 서비스용 |

- ankle-breaker 백엔드는 같은 서버이므로 admin API를 **`http://127.0.0.1:5001`** 로 직접 부른다(외부 도메인을 거치지 않는다).
- 접속 로그 연동 (2026-12-11): 로그인·로그아웃은 admin 접속 로그(`POST /api/logs/access`), 화면 이동은 메뉴 접속 로그(`POST /api/logs/menu`)로 보낸다. 사용자 ID는 직원 로그인 이메일, 메뉴 경로는 `/app/...`, 체류 시간은 화면을 떠날 때 잰다. 브라우저 → `POST /api/logs/menu`(이 서비스, Bearer) → 서버가 API Key로 admin에 넘긴다. 보내기는 워커별 뒤 스레드가 맡아 admin이 꺼져도 로그인·화면은 영향이 없다 (`services/activity_log.py`, `hooks/useMenuLog.js`). 조회는 `https://admin.sports-academy.net/logs`.
- 운영 배포 파일: Nginx `frontend/ankle-breaker-nginx`(→ `/etc/nginx/sites-available/ankle-breaker`), systemd `backend/ankle-breaker-api.service`. 인증서는 Let's Encrypt `api.sports-academy.net`(SAN에 `ankle-breaker.` 포함), `certbot.timer`가 자동 갱신한다.

### 시스템 구성

```
[사용자 브라우저]
       │ https://ankle-breaker.sports-academy.net
       ▼
   [Nginx :443]
       ├─ /app/*        → frontend/dist (SPA, history fallback)
       ├─ /uploads/*    → backend/uploads/ (정적 파일)
       └─ /api/*        → proxy → Gunicorn 127.0.0.1:5011 (Flask API)
                                      │
                                      ▼
                                 PostgreSQL 127.0.0.1:5432
                                 DB: academy
                                   ├── admin schema        (공유: 학원, 지점, 로그, 설정 — academy-management 프로젝트)
                                   └── ankle_breaker schema (학원 고유: 스태프, 회원, 수업, 결제, 일정 등)
```

### 테이블 아키텍처

```
DB: academy
├── admin (상위 스키마, 모든 학원 프로젝트에서 공통으로 사용. /srv/academy-management 프로젝트 참고)
│   ├── academies          학원 정보 (ankle-breaker는 ACADEMY_SLUG로 자기 학원을 조회)
│   ├── admin_users        개발자, 슈퍼유저 (academy-management 관리용)
│   ├── branches           지점 목록 (ankle-breaker의 지점도 여기에 등록)
│   ├── settings           시스템 설정
│   ├── token_blocklist    JWT 블랙리스트 (ankle-breaker 로그아웃 토큰도 여기에 등록)
│   ├── password_reset_tokens
│   ├── access_logs        접속 로그
│   ├── menu_logs          메뉴 변경 로그
│   └── schema_migrations  admin 마이그레이션 이력
│
├── ankle_breaker (학원 스키마, table 생성: backend/sql/{NN}_{tableName}.sql)
│   ├── schema_migrations  적용한 SQL 파일 이력 (00_init.sql)
│   ├── staff              스태프(서비스 사용자) — role: owner/manager/coach/staff (01_staff.sql)
│   ├── staff_branches     스태프 소속 지점 (staff ↔ admin.branches, N:M) (02_staff_branches.sql)
│   ├── ...                (기능별 테이블 추가 예정)
```

- **지점 관리**: 본점은 academy-management(원격 서버)의 `admin.academies`로 등록된다. ankle-breaker는 본점 데이터 구분용 `admin.branches` 행을 최초 설치 시 한 번 만들고 `ankle_breaker.academy_settings.head_branch_id`에 기록한다. 그 외 지점은 ankle-breaker에서 등록/관리하고 academy-management API로 `admin.branches`에 업로드한다. `ankle_breaker` 테이블은 `branch_id`로 참조한다 (docs/specs/01_BRANCH.md).
- **코치/스태프**: 여러 지점 소속 가능
- **원장(owner)**: 소속과 관계없이 학원의 모든 활성 지점에 접근한다. 그 외 역할은 소속 지점만 접근한다.
- **학원 식별**: `.env`의 `ACADEMY_SLUG`(`ankle-breaker`)로 `admin.academies`를 조회한다. 학원이 `inactive`면 `403 ACADEMY_INACTIVE`.

### 인증 흐름

```
Login → POST /api/auth/login
      → JWT access_token (15분) + refresh_token (7일)
      → 프론트: access_token·refresh_token 모두 localStorage 저장
      → 모든 API: Authorization: Bearer {access_token}
      → X-Branch-Id 헤더로 지점 컨텍스트 전달
      → 401 TOKEN_EXPIRED → POST /api/auth/refresh {refresh_token} 1회 후 재요청 (utils/api.js)
```

- **토큰 보관**: Access·Refresh 토큰 모두 **localStorage**에 둔다 (2026-11-25 결정, ANKLE-BREAKER.md D5). 쿠키·CSRF는 쓰지 않는다. localStorage에는 토큰과 선택 지점 ID만 두고, 사용자 입력 HTML은 DOMPurify로 정리한다.
- **JWT 라이브러리**: Flask-JWT-Extended (academy-management admin 백엔드와 같은 방식, ANKLE-BREAKER.md D13). `JWT_TOKEN_LOCATION = ["headers", "json"]`, `JWT_ALGORITHM = "HS256"`. Refresh 라우트는 `@jwt_required(refresh=True, locations=["json"])`로 본문의 `refresh_token`을 읽는다. 블랙리스트 확인·만료 응답 등은 `token_in_blocklist_loader`, `expired_token_loader` 등의 콜백으로 등록한다.
- **비밀번호 해시**: `werkzeug.security`의 `generate_password_hash` / `check_password_hash` (기본 scrypt, admin과 같다). 정책: 8자 이상, 영문·숫자·특수문자 각 1자 이상.
- **이전 방식에서 교체 (2026-11-25)**: v0.1의 PyJWT 직접 호출 + bcrypt를 위 방식으로 바꿨다. 응답 형식(`{data}` / `{error: {code}}`)과 에러 코드(`TOKEN_EXPIRED` 등)는 그대로다. werkzeug 형식이 아닌 해시(bcrypt)는 로그인할 수 없으므로 `flask --app app reset-staff-password --email <이메일>`로 다시 설정한다.
- **토큰 무효화**: 로그아웃한 토큰의 `jti`는 `admin.token_blocklist`에 등록한다.
- **비밀번호 변경**: `password_changed_at` 이전에 발급된(`iat`) 토큰은 모두 거부한다.
- **비활성 계정**: `is_active=false`인 스태프의 토큰도 거부한다.
- **지점 컨텍스트**: `X-Branch-Id`가 없으면 주 소속 지점(원장은 첫 활성 지점)을 쓰고, 접근할 수 없는 지점이면 `403 FORBIDDEN`.
- **데코레이터**: `@token_required` 또는 `@roles_required(...)`(handler/jwt_handler.py, Flask-JWT-Extended의 `jwt_required` 위에 만든다)를 라우트에 붙이면 `g.current_user`, `g.academy`, `g.branches`, `g.branch_id`가 채워진다.

---

## 3. 디렉터리 구조

```
ankle-breaker/
├── .gitignore
├── backend/                         Flask API 서버
│   ├── app.py                          Flask 앱 팩토리 + CORS + 미들웨어 (X-Branch-Id 파싱, ProxyFix)
│   ├── wsgi.py                         Gunicorn 엔트리포인트
│   ├── gunicorn.conf.py                Gunicorn 설정 (bind 127.0.0.1:5011)
│   ├── config.py                       .env 로드 + Config 클래스 (ACADEMY_SCHEMA, STAFF_ROLES 상수)
│   ├── cli.py                          flask init-db / create-staff / reset-staff-password CLI 명령
│   ├── .env                            환경변수 (git 제외)
│   ├── .env.example                    환경변수 템플릿
│   ├── requirements.txt                Python 의존성 (버전 고정)
│   ├── handler/
│   │   ├── db_handler.py               DB 연결 (ThreadedConnectionPool, get_db() 컨텍스트 매니저)
│   │   ├── jwt_handler.py              JWTManager(Flask-JWT-Extended) 콜백, 토큰 발급·폐기, @token_required / @roles_required
│   │   └── response_handler.py         통일 응답 포맷 ({data, meta} / {error}), ApiError, 에러 핸들러
│   ├── routes/
│   │   ├── __init__.py                 Blueprint 등록 (register_routes)
│   │   ├── health.py                   GET /api/health
│   │   ├── auth.py                     POST /api/auth/login·refresh·logout, GET /api/auth/me
│   │   └── branches.py                GET /api/branches
│   ├── services/
│   │   ├── academy_service.py          admin.academies 조회 (ACADEMY_SLUG 기반)
│   │   ├── auth_service.py             비밀번호 해시(werkzeug scrypt), 로그인 인증, 스태프 조회/직렬화
│   │   ├── branch_service.py           접근 가능한 지점 목록, X-Branch-Id 검증
│   │   └── migration_service.py        sql/*.sql 적용 (schema_migrations 이력 관리)
│   ├── utils/
│   │   └── validators.py              JSON 본문 파싱, 이메일 검증, 비밀번호 정책
│   ├── sql/
│   │   ├── 00_init.sql                 ankle_breaker 스키마, schema_migrations, set_updated_at 트리거
│   │   ├── 01_staff.sql                스태프 테이블 (role, email unique, password_hash)
│   │   └── 02_staff_branches.sql       스태프 소속 지점 (staff ↔ admin.branches, is_primary)
│   ├── templates/                      HTML 템플릿 (결제 페이지 등, 예정)
│   ├── static/                         정적 파일
│   └── uploads/                        업로드 파일 저장 (git 제외)
│
├── frontend/                        React SPA
│   ├── index.html                      진입 HTML
│   ├── vite.config.js                  port 5010, base /app/, proxy /api·/uploads → 127.0.0.1:5011
│   ├── eslint.config.js                ESLint (flat config)
│   ├── package.json                    의존성 (버전 고정)
│   ├── src/
│   │   ├── main.jsx                    엔트리포인트
│   │   ├── App.jsx                     라우팅 (basename /app, ProtectedLayout 가드)
│   │   ├── App.css                     전역 기본 스타일 + 레이아웃
│   │   ├── styles/
│   │   │   └── colors.css              디자인 토큰 (CSS 변수: 색상, 폰트, 간격, 사이드바)
│   │   ├── context/
│   │   │   ├── authContext.js           AuthContext 생성 (createContext)
│   │   │   └── AuthContext.jsx          AuthProvider (세션 복구, login/logout/switchBranch)
│   │   ├── hooks/
│   │   │   └── useAuth.js              useAuth (AuthContext 소비)
│   │   ├── utils/
│   │   │   └── api.js                  authenticatedFetch / api (JWT+지점 헤더, TOKEN_EXPIRED 자동 갱신)
│   │   ├── components/
│   │   │   ├── Sidebar.jsx             사이드바 (메뉴 + 지점 전환, 1024px 미만은 Drawer)
│   │   │   └── Sidebar.css
│   │   └── pages/
│   │       ├── LoginPage.jsx + .css    로그인 화면
│   │       ├── HomePage.jsx + .css     메인 화면 (학원명, 지점 표시)
│   │       └── NotFoundPage.jsx + .css 404
│   └── dist/                           빌드 산출물 (Nginx에서 서빙, git 제외)
│
└── docs/                            문서
    ├── SYSTEM.md                    ← 이 파일
    ├── ANKLE-BREAKER.md             기능·데이터 모델·화면 명세
    ├── STYLE.md                     디자인 시스템
    └── specs/                       기능별 스펙 문서
```

---

## 4. 외부 연동

| 서비스 | 용도 | 상태 |
|---|---|---|
| **솔라피 (Solapi)** | 카카오 알림톡 / SMS 발송 | API 키 발급 완료, 브랜드 메시지 적용 예정 |
| **토스페이먼츠** | 온라인 수강료 결제 (PG) | 연동 예정 |
| **카카오 주소 API** | 주소 검색 (react-daum-postcode) | 연동 예정 |
| **Gmail SMTP** | 이메일 발송 (비밀번호 재설정 등) | 연동 예정 |

---

## 5. 환경변수 (`backend/.env`)

`backend/.env.example`을 복사해 `backend/.env`를 만들고 값을 채운다.
**민감 정보는 소스 코드나 문서에 직접 적지 않는다.** `.env`는 `.gitignore`에 반드시 포함한다.

| 변수명 | 설명 | 기본값 / 예시 |
|---|---|---|
| `FLASK_APP` | Flask 엔트리포인트 | `app.py` |
| `FLASK_ENV` | 실행 환경 | `development` / `production` |
| `JWT_SECRET_KEY` | JWT 서명 키 (**필수**) | `python -c "import secrets;print(secrets.token_urlsafe(64))"` |
| `JWT_ALGORITHM` | JWT 알고리즘 | `HS256` |
| `JWT_ACCESS_TOKEN_EXPIRES` | Access 토큰 만료 (초) | `900` (15분) |
| `JWT_REFRESH_TOKEN_EXPIRES` | Refresh 토큰 만료 (초) | `604800` (7일) |
| `DB_HOST` | DB 호스트 | `127.0.0.1` |
| `DB_PORT` | DB 포트 | `5432` |
| `DB_USER` | DB 사용자 (**필수**) | |
| `DB_PASSWORD` | DB 비밀번호 (**필수**) | |
| `DB_ACADEMY_NAME` | 학원 DB 이름 | `academy` |
| `DB_ADMIN_SCHEMA` | 관리자 스키마 | `admin` |
| `ACADEMY_SLUG` | admin.academies의 학원 slug | `ankle-breaker` |
| `BASE_URL` | 서비스 공인 URL | `https://ankle-breaker.sports-academy.net` |
| `FRONTEND_URL_PATTERN` | 프론트 URL 패턴 | `https://{slug}.sports-academy.net/app` |
| `CORS_ORIGINS` | 허용 Origin (쉼표 구분). 비우면 CORS 비활성 | |
| `SMTP_HOST` | SMTP 서버 | `smtp.gmail.com` |
| `SMTP_PORT` | SMTP 포트 | `465` |
| `SMTP_USER` | SMTP 계정 | |
| `SMTP_PASSWORD` | SMTP 비밀번호 | |
| `ADMIN_API_URL` | academy-management API 주소 (지점·로그·자격증명 API). 지점 API 연동에서 사용 (`services/admin_api.py`) | `http://127.0.0.1:5001` |
| `ADMIN_API_KEY` | 이 학원의 admin API Key (`X-Api-Key`, 학원 등록·재발급 때 한 번만 표시됨). 응답·로그에 남기지 않는다 | |

- 솔라피 키·시크릿은 `.env`에 두지 않는다. admin의 `GET /api/service/credentials`로 받아 메모리에만 둔다 (admin/docs/ADMIN.md §8.8, D14). 현재 `config.py`에 남아 있는 `SOLAPI_API_KEY`/`SOLAPI_API_SECRET`은 메시지 기능을 만들 때 제거한다.

---

## 6. 실행·빌드·배포 명령

### 최초 설정

```bash
# Backend
cd /srv/academy-management/academies/ankle-breaker/backend
python3 -m venv venv && source venv/bin/activate
pip install -r requirements.txt
cp .env.example .env              # 값 채우기 (§5)

# DB 마이그레이션 (sql/*.sql 중 미적용 파일 실행 → ankle_breaker.schema_migrations 기록)
flask --app app init-db

# 최초 원장 계정 생성 (비밀번호는 프롬프트로 입력)
flask --app app create-staff --email <원장 이메일> --name <이름> --role owner [--branch-id N ...]

# 스태프 비밀번호 다시 설정 (기존 토큰 모두 무효)
flask --app app reset-staff-password --email <이메일>

# Frontend
cd /srv/academy-management/academies/ankle-breaker/frontend
npm install
```

### 화면 반영 (배포 모드, 2026-12-11부터)

운영 `/app/`은 Nginx가 `frontend/dist` 빌드본을 바로 준다. 고객이 쓰는 중이므로 개발 서버는 띄우지 않고,
화면을 고치면 빌드해서 반영한다. 백엔드를 고치면 API를 재시작한다.

```bash
cd /srv/academy-management/academies/ankle-breaker/frontend
npm run lint && npm run build        # 빌드가 끝나면 바로 반영된다 (index.html은 캐시하지 않는다)
sudo systemctl restart ankle-breaker-api   # 백엔드 변경 시
```

개발 모드(Vite HMR)로 되돌리려면 `frontend/ankle-breaker-nginx`의 `/app/` 두 블록을 주석에 적힌 개발 블록으로 바꾸고
`npm run dev`(127.0.0.1:5173)를 띄운다. 이때 개발 서버가 꺼지면 `/app/` 전체가 502다.

### 운영

```bash
# API 서버 (systemd)
sudo systemctl start ankle-breaker-api
sudo systemctl restart ankle-breaker-api
sudo systemctl status ankle-breaker-api
sudo journalctl -u ankle-breaker-api -f

# Gunicorn 직접 실행 (systemd에서 사용)
cd /srv/academy-management/academies/ankle-breaker/backend
source venv/bin/activate
gunicorn -c gunicorn.conf.py wsgi:app

# Frontend 빌드 (dist/ → Nginx 서빙)
cd /srv/academy-management/academies/ankle-breaker/frontend
npm run lint && npm run build
```

### Nginx

설정 파일은 `frontend/ankle-breaker-nginx`이다. 고친 뒤 `/etc/nginx/sites-available/ankle-breaker`로 복사하고 검증·reload 한다.

```bash
sudo cp /srv/academy-management/academies/ankle-breaker/frontend/ankle-breaker-nginx /etc/nginx/sites-available/ankle-breaker
```

```bash
sudo nginx -t            # 설정 검증
sudo systemctl reload nginx
```

### Database

```bash
# PostgreSQL 접속
psql -h 127.0.0.1 -U <DB_USER> -d academy

# SQL 마이그레이션 (권장: flask --app app init-db — 적용 이력이 schema_migrations에 남는다)
# 이미 적용한 SQL 파일은 고치지 않는다. 변경이 필요하면 새 {NN}_*.sql 파일을 추가한다.

# 스키마 내 테이블 조회
SET search_path TO ankle_breaker;
\dt
```

### 검증

변경한 범위에 맞춰 다음을 실행한다.

```bash
# Frontend
cd /srv/academy-management/academies/ankle-breaker/frontend
npm run lint && npm run build

# Backend 헬스체크
curl -s http://127.0.0.1:5011/api/health

# DB 변경: init-db를 끝까지 실행했을 때 오류가 없어야 한다
cd /srv/academy-management/academies/ankle-breaker/backend
flask --app app init-db
```

---

## 7. API 라우트 구조

Base `/api`. 요청과 응답은 모두 `application/json`이다 (파일 업로드만 `multipart/form-data`).
JSON 필드 이름은 `snake_case`를 쓴다. 일시는 ISO 8601 형식이며 시간대 오프셋을 포함한다.

**성공 응답**
```json
{ "data": { ... } }
{ "data": [ ... ], "meta": { "page": 1, "size": 20, "total": 134 } }
```

**에러 응답**
```json
{ "error": { "code": "VALIDATION_ERROR", "message": "입력값을 확인하세요.", "fields": { "email": "..." } } }
```

### 구현 완료

| Method | Endpoint | 인증 | 설명 |
|---|---|---|---|
| GET | `/api/health` | — | 헬스체크 (DB 연결, 마이그레이션 여부) |
| POST | `/api/auth/login` | — | `{email, password}` → `{access_token, refresh_token, token_type, expires_in, user, academy, branches, current_branch_id}` |
| POST | `/api/auth/refresh` | — | `{refresh_token}` → `{access_token, token_type, expires_in}` |
| POST | `/api/auth/logout` | Bearer | `{refresh_token?}` — access/refresh 토큰 무효화 |
| GET | `/api/auth/me` | Bearer | 현재 세션 `{user, academy, branches, current_branch_id}` |
| GET | `/api/branches` | Bearer | 접근 가능한 지점 목록, `meta.current_branch_id` |

### 에러 코드

| HTTP | code | 상황 |
|---|---|---|
| 400 | `VALIDATION_ERROR` | 입력값 오류 (`fields`에 필드별 메시지), 잘못된 `X-Branch-Id` |
| 401 | `UNAUTHORIZED` / `TOKEN_EXPIRED` / `INVALID_CREDENTIALS` | 인증 실패, 토큰 만료, 로그인 실패 |
| 403 | `FORBIDDEN` / `ACADEMY_INACTIVE` | 권한 없음·접근 불가 지점·비활성 계정, 비활성 학원 |
| 404 | `NOT_FOUND` | 대상 없음 |
| 500 | `INTERNAL_ERROR` | 서버 오류 (상세는 서버 로그에만) |
| 503 | `SERVICE_UNAVAILABLE` | DB 연결 실패 (health) |

### 구현 예정

기능별 API는 `docs/specs/` 스펙 확정 후 추가한다.

---

## 8. 금지 사항

### 보안

- `.env` 파일을 Git에 커밋하지 않는다 (`.gitignore`에 포함)
- API 키, 시크릿, 비밀번호를 코드에 하드코딩하지 않는다
- JWT 시크릿 키를 로그에 출력하지 않는다
- SQL 쿼리에 f-string 직접 삽입 금지 → 반드시 `%s` 파라미터 바인딩 사용

### 데이터베이스

- `admin.*` 테이블 스키마를 라우트에서 직접 변경하지 않는다 (읽기/참조만 허용)
- DDL(`DROP`, `ALTER`)을 API 라우트에서 직접 실행하지 않는다 (sql/*.sql 마이그레이션 파일 사용)
- 이미 적용한 SQL 파일은 고치지 않는다. 테이블을 바꿔야 하면 `03_alter_xxx.sql`처럼 새 파일을 추가한다.
- `ankle_breaker` 스키마 내 테이블은 반드시 스키마 이름을 명시한다 (`ankle_breaker.staff` 등)

### 프론트엔드

- `authenticatedFetch` 없이 API를 호출하지 않는다 (JWT + 지점 헤더 누락 방지)
- `localStorage`에 민감 정보(비밀번호 등)를 저장하지 않는다 (토큰만 저장)
- 빌드(`npm run build`) 없이 프로덕션 배포하지 않는다
- 색·크기·간격 값은 `colors.css` 변수만 쓴다
- 컴포넌트 `.jsx`마다 같은 이름의 `.css` 파일을 둔다 (1:1)

### 운영

- `git push --force` 금지
- 서비스 재시작 없이 `.env` 변경사항은 반영되지 않는다
- Gunicorn 워커 수를 CPU 코어 × 2 + 1 이상으로 설정하지 않는다
