# Academy Management — 개발 가이드 (AGENTS.md)

## 문서 체계

| 문서 | 역할 | 언제 참조하나 |
|------|------|---------------|
| `ADMIN.md` | 시스템 명세: 기능, 데이터 모델, API, 화면, 환경변수, 결정·미결 사항 | 기능이나 API를 구현할 때 (**명세의 기준 문서**) |
| `STYLE.md` | 디자인 시스템: 토큰, 색 원칙, 컴포넌트 CSS 패턴 | CSS나 UI 컴포넌트를 작성할 때 |
| `AGENTS.md` | 개발 가이드: 구조, 명령, 코딩 규칙, 검증 | 항상 |

명세가 바뀌면 `ADMIN.md`를 먼저 고친 뒤 코드를 수정한다. 문서끼리 내용이 다르면 `ADMIN.md`를 따른다.

## 현재 상태

- 1차 구현 완료 (2026-11-09): ADMIN.md §8의 API 전체, §10의 화면 전체.
- 디렉터리 재구성 (2026-11-25): `backend/`, `frontend/`, `docs/`를 `admin/` 아래로 옮겼다. 저장소 루트(`academy-management/`)에는 관리자 시스템(`admin/`)과 학원 서비스(`academies/`)가 나란히 있다.
  - venv는 절대 경로가 박혀 있어 옮기면 실행 스크립트(`venv/bin/flask` 등)가 깨진다. 옮긴 뒤 `admin/backend/venv`를 다시 만들었다.
- 코드 검토 결과와 보강할 항목은 ADMIN.md §15에 정리했다.
- git 저장소는 초기화했고, 아직 커밋은 없다.
- 운영 배포 (2026-11-25): Nginx 사이트 `academy-admin`(= `admin/frontend/academy-admin-nginx`), systemd `academy-admin-api`, `academy-admin-purge-logs.timer`가 설치되어 실행 중이다. `https://admin.sports-academy.net`에서 화면과 `/api/health`가 응답한다(Let's Encrypt 인증서, 만료 2027-02-23, `certbot.timer`가 자동 갱신 후 nginx reload). `http://admin.…`과 `http://13.124.79.112:5002`는 HTTPS로 301 이동한다. 저장소 파일을 고치면 `/etc`의 사본에도 다시 복사해야 한다 (ADMIN.md §12).
- 서버(AWS EC2 `13.124.79.112`) 환경:
  - Python 3.14.4, Node 22.22.1 / npm 9.2.0
  - PostgreSQL 18.6 (`127.0.0.1:5432`, 실행 중)
  - Nginx 1.28 활성 사이트 (외부 입구는 443, 도메인으로 구분): `academy-admin`(= `admin/frontend/academy-admin-nginx`: `admin.` 관리자 화면·API, `api.` 학원 서비스용 API만), `ankle-breaker`(= `academies/ankle-breaker/frontend/ankle-breaker-nginx`: `ankle-breaker.`). 80과 예전 5002·5010은 HTTPS로 301 이동. systemd: `academy-admin-api`(5001), `ankle-breaker-api`(5011), `academy-admin-purge-logs.timer`.
- 네트워크 (2026-11-25 확인):
  - 도메인 `sports-academy.net` (Route 53). A 레코드 → `13.124.79.112`: `sports-academy.net`, `admin.`, `api.`, `ankle-breaker.`. 와일드카드(`*.`)는 없다.
  - 인증서(Let's Encrypt, nginx authenticator): `admin.sports-academy.net`(이 시스템), 그리고 `api.sports-academy.net`(SAN: `api.`, `ankle-breaker.`, 만료 2027-01-10)을 `api.`·`ankle-breaker.` 사이트가 함께 쓴다.
  - 보안 그룹 `sprots-sg` 인바운드(모두 `0.0.0.0/0`): 22(SSH), 80, 443, 5002(Admin Front), 5010(ankle-breaker), 5001(API), 5011(AB API).
  - 5001·5011(Gunicorn)은 `127.0.0.1`에만 바인딩되어 외부에서 연결되지 않는다(확인함). 보안 그룹에서 5001·5011은 삭제, 5002·5010은 예전 주소 이동이 필요 없어지면 삭제, 22는 관리자 IP로 좁히는 것을 권장한다. 최종적으로 열 포트는 80·443(·22)이다.
- DB:
  - 운영 DB `academy`: 앱 롤 `academy_admin`, 관리자 스키마 `admin`
  - 테스트 전용 DB `academy_test`: pytest가 매번 `admin` 스키마와 학원 스키마를 **초기화**한다
  - `academy` DB에는 다른 프로젝트의 학원 스키마(`ankle_breaker` 등)가 있다. 건드리지 않는다.
  - 학원 스키마 이름은 slug의 `-`를 `_`로 바꾼 값이다(ADMIN.md §4.2). 예전 규칙으로 만들어진 빈 `"ankle-breaker"` 스키마는 2026-11-25에 삭제했다.

## 서비스 포트

| 용도 | 개발 | 운영 |
|------|------|------|
| Frontend (외부 노출) | Vite dev server `:5002` | Nginx `:5002` (dist + `/api`·`/uploads` 프록시) |
| Backend | `python run.py` → `127.0.0.1:5001` | Gunicorn `127.0.0.1:5001` |

- 개발 환경에서는 Vite `server.proxy`가 `/api`와 `/uploads`를 `http://127.0.0.1:5001`로 넘긴다. 프론트엔드와 API가 같은 출처이므로 **CORS를 쓰지 않는다**.
- 개발 서버와 운영 서버는 같은 포트를 쓰므로 동시에 띄울 수 없다.

## 프로젝트 구조

```
academy-management/                # 저장소 루트
├── .gitignore
├── admin/                         # 관리자 시스템 (이 문서의 대상)
│   ├── docs/                      # ADMIN.md · STYLE.md · AGENTS.md
│   ├── frontend/
│   │   ├── index.html                # 첫 화면을 그리기 전에 테마(data-theme)를 적용하는 스크립트 포함
│   │   ├── vite.config.js            # port 5002, proxy /api /uploads → 5001
│   │   ├── academy-admin-nginx       # 운영 Nginx 사이트 설정 (:5002, ADMIN.md §12)
│   │   └── src/
│   │       ├── main.jsx · App.jsx · App.css
│   │       ├── styles/               # tokens.css, base.css
│   │       ├── components/
│   │       │   ├── ui/               # Button, Input, FormField, Dialog(+Confirm), Sheet, Select, Chip, Switch,
│   │       │   │                     # Checkbox, Table, Tabs, Segmented, Spinner
│   │       │   ├── common/           # Card, StatCard, StatBars, EmptyState(+LoadError), FilterBar, Pagination, SecretField,
│   │       │   │                     # DateRangePicker, KeyRevealDialog, AttentionBanner, Avatar, UnsavedChangesDialog
│   │       │   └── layout/           # AppLayout, Sidebar, Header, MobileNav, PageLayout
│   │       ├── pages/                # 화면별 페이지 (ADMIN.md §10)
│   │       │   ├── academy/          # 학원 등록/상세 하위 컴포넌트 (필드, slug, 이미지, 탭)
│   │       │   └── logs/             # 접속/메뉴/통계 패널 (로그 페이지와 학원 상세에서 함께 사용)
│   │       ├── routes/               # router.jsx (createBrowserRouter), guards.jsx (Protected/Guest)
│   │       ├── services/api.js       # fetch 래퍼: Bearer 헤더, TOKEN_EXPIRED 시 refresh 1회 후 재시도, 에러 정규화, isSessionLost(401만 세션 종료)
│   │       ├── context/              # ThemeContext(테마 단일 상태), AuthContext (세션 상태. Access Token 자체는 services/api.js의 모듈 변수 = 메모리에만)
│   │       ├── hooks/                # useAuth, useApi, useFilters(URL 동기화), useTheme(ThemeContext 소비), useDebounce, useUnsavedChanges
│   │       └── utils/                # constants(상태→톤), format, validators, dateRange, formErrors
│   └── backend/
│       ├── run.py                    # 개발 서버 (127.0.0.1:5001)
│       ├── gunicorn.conf.py          # bind 127.0.0.1:5001
│       ├── academy-admin-api.service # systemd: API 서버 (Gunicorn)
│       ├── academy-admin-purge-logs.{service,timer}  # systemd: 매일 04:00 로그 정리
│       ├── requirements.txt
│       ├── .env.example              # 항목 목록은 ADMIN.md §11
│       ├── database/                 # {NN}_{테이블명}.sql (ADMIN.md §9.3)
│       ├── uploads/                  # gitignore 대상
│       ├── tests/                    # pytest
│       └── app/
│           ├── __init__.py           # create_app()
│           ├── config.py · extensions.py (db, jwt)
│           ├── cli.py                # flask init-db, create-superadmin, purge-logs
│           ├── models/               # 이미 있는 테이블을 매핑만 한다 (create_all 금지)
│           ├── api/                  # Blueprint: auth, academies, branches, logs, settings, service(/service/status, /service/credentials, /health), service_branches(/service/branches, API Key)
│           ├── services/             # 비즈니스 로직: academy_provisioning, api_keys, mailer, crypto, uploads
│           └── utils/                # responses(data/meta/error), pagination, validators
└── academies/                     # 학원 서비스 (학원마다 독립 프로젝트, 예: ankle-breaker/)
```

## 명령

### Frontend
```bash
cd admin/frontend
npm install
npm run dev        # http://<host>:5002
npm run lint
npm run build      # → dist/
npm run preview
```

### Backend
```bash
cd admin/backend
python3 -m venv venv && source venv/bin/activate
pip install -r requirements.txt
cp .env.example .env              # 값 채우기 (ADMIN.md §11)

flask --app run init-db           # database/*.sql 중 아직 적용하지 않은 파일 실행
flask --app run create-superadmin # .env의 SUPERADMIN_EMAIL/PASSWORD로 관리자 생성 (--reset-password로 재설정)
flask --app run purge-logs        # 보관 기간(LOG_RETENTION_DAYS) 지난 로그·만료 토큰 삭제
python run.py                     # 개발 서버 127.0.0.1:5001
pytest                            # 테스트 (TEST_DB_NAME=academy_test 사용, 운영 DB 접근 시 중단)
gunicorn -c gunicorn.conf.py run:app   # 운영
```

- SMTP가 설정되지 않은 개발 환경에서는 재설정 메일을 보내지 않는다. 대신 서버 로그에 `[dev] password reset link`를 남긴다 (`FLASK_ENV=development`일 때만).

## 기술 스택 / 의존성

- **Frontend**: React 19, Vite 8, react-router-dom, Radix UI(Headless), clsx, react-icons(`hi2`), sonner. CSS는 순수 CSS만 쓴다 (Tailwind, CSS Modules 사용 안 함).
- **Backend**: Flask, Flask-SQLAlchemy, psycopg[binary] 3, flask-jwt-extended, python-dotenv, cryptography(Fernet), gunicorn, pytest.
  - **사용하지 않는 패키지**: flask-migrate, flask-cors
- 새 의존성을 추가하려면 먼저 목적을 확인하고, 배포된 지 7일 이상 지난 버전을 고정해서 쓴다.
  - `requirements.txt`와 `package.json`은 모두 정확한 버전으로 고정되어 있다.

## 코딩 규칙

### 공통
- 민감 정보(비밀번호, 키, 토큰)는 코드·문서·로그·커밋에 남기지 않는다. 값은 `admin/backend/.env`에만 둔다.
- 일시는 DB에 `TIMESTAMPTZ`로 저장하고, API에서는 ISO 8601(오프셋 포함)로 주고받는다. 화면에는 `Asia/Seoul` 기준으로 표시한다.
- JSON 필드는 `snake_case`를 쓴다.

### Backend
- 응답은 항상 `utils/responses`의 헬퍼로 만든다. 형식은 `{data, meta}` 또는 `{error: {code, message, fields}}`이다 (ADMIN.md §8.1).
- DB 스키마 변경은 **SQL 파일로만** 한다. 새 `{NN}_*.sql` 파일을 추가하고, 이미 적용한 파일은 고치지 않는다.
- 학원 스키마 이름은 `academy_provisioning.schema_name(slug)`로만 만들고, 반드시 `psycopg.sql.Identifier`로 넣는다. 문자열로 이어 붙이지 않는다.
- 학원 등록(학원 INSERT + `CREATE SCHEMA` + API Key 발급)은 하나의 트랜잭션으로 처리한다.
- 관리자 API에는 `@jwt_required()`, 학원 서비스 API에는 API Key 데코레이터를 붙인다.
- 비밀번호, 토큰, API Key는 해시만 저장한다. 솔라피 키는 Fernet으로 암호화해서 저장한다.

### Frontend
- 디자인 관련 사항은 STYLE.md를 따른다.
  - 컴포넌트 `.jsx`마다 같은 이름의 `.css` 파일을 둔다 (1:1).
  - 색·크기·간격 값은 `tokens.css` 변수만 쓴다.
  - 클래스 이름은 BEM 방식으로 짓는다.
- 파란색(`--color-action-primary`)은 **화면당 주요 동작 1개**에만 쓴다. 선택 상태와 hover는 무채색으로 표시한다.
- API 호출은 반드시 `services/api.js`를 거친다. Access Token은 메모리(AuthContext)에만 두고 localStorage에 저장하지 않는다.
- 사용자에게 보여 주는 문구는 한국어로 쓴다. 성공·실패 피드백은 `sonner` 토스트로 표시한다.
- `useApi`로 불러오는 화면은 `error`가 있으면 `LoadError`(다시 시도 버튼)를 보여 준다. 실패를 "데이터 없음"으로 표시하지 않는다.

## 검증

변경한 범위에 맞춰 다음을 실행한다.
- Frontend: `npm run lint && npm run build`
- Backend: `venv/bin/python -m pytest -q`, `curl -s http://127.0.0.1:5001/api/health`
- DB 변경: 빈 DB에서 `flask init-db`를 끝까지 실행했을 때 오류가 없어야 한다.

## 관리자 계정

- 최초 관리자는 `admin/backend/.env`의 `SUPERADMIN_EMAIL`과 `SUPERADMIN_PASSWORD`로 `flask create-superadmin`을 실행해 만든다.
- 자격증명은 이 문서에 적지 않는다.
