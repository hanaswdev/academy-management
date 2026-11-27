# academy-management

스포츠 학원 통합 운영 관리 시스템(학원관리 v2). 관리자 시스템 하나와 학원별 서비스로 이루어진다.

| 디렉터리 | 내용 | 도메인 |
|---|---|---|
| [`admin/`](admin/) | **관리자 시스템**. 학원・지점 등록, 원장 계정, 접속 로그, 점검 모드, 메시지 발송 자격증명(솔라피)을 관리하고 학원 서비스에 API를 제공한다 | `admin.sports-academy.net` |
| [`academies/ankle-breaker/`](academies/ankle-breaker/) | **학원 서비스: 앵클브레이커**(농구교실). 회원・수업・코칭스태프・셔틀・렌탈・대회・유니폼・수입지출 등 학원 운영 전반 | `ankle-breaker.sports-academy.net` |

학원 서비스는 학원마다 `academies/{학원}/` 아래에 독립 프로젝트로 만들고, 관리자 시스템의 API를 호출한다.

## 기술 스택

| 계층 | 기술 |
|---|---|
| Frontend | React 19 + Vite (자체 디자인 시스템, `react-icons/lu`, Recharts) |
| Backend | Flask 3 (Python) + Gunicorn, psycopg2 |
| Database | PostgreSQL 18 (학원마다 스키마, 관리자는 `admin` 스키마) |
| Infra | Nginx, systemd, Ubuntu (AWS EC2) |
| 외부 연동 | 솔라피(알림톡・문자), 토스페이먼츠(예정), 카카오 주소 검색, 공휴일 API |

## 서비스 구성

| 서비스 | Backend (127.0.0.1) | Frontend | systemd |
|---|---|---|---|
| 관리자 | `:5001` | Nginx가 `admin/frontend/dist` 제공 | `academy-admin-api`, `academy-admin-purge-logs.timer` |
| 앵클브레이커 | `:5011` | `/app/` (Vite `:5173`) | `ankle-breaker-api`, `ankle-breaker-messages.timer`, `ankle-breaker-classes.timer` |

- 외부 입구는 Nginx `443` 하나이고 도메인으로 서비스를 나눈다. 백엔드는 `127.0.0.1`에만 바인딩한다.
- Nginx 설정: [`admin/frontend/academy-admin-nginx`](admin/frontend/academy-admin-nginx), [`academies/ankle-breaker/frontend/ankle-breaker-nginx`](academies/ankle-breaker/frontend/ankle-breaker-nginx)
- `api.sports-academy.net`은 다른 서버의 학원 서비스가 쓰는 관리자 API(`/api/service/*`, 로그 수집)만 연다.

## 설치・실행

비밀값은 각 백엔드의 `.env`에 두고 저장소에 올리지 않는다. `.env.example`을 복사해 채운다.

### 관리자 (`admin/`)

```bash
cd admin/backend
python3 -m venv venv && source venv/bin/activate
pip install -r requirements.txt
cp .env.example .env              # 값 채우기 (admin/docs/ADMIN.md §11)
flask --app run init-db           # database/*.sql 중 아직 적용하지 않은 파일 실행
flask --app run create-superadmin # .env의 SUPERADMIN_EMAIL/PASSWORD로 최초 관리자 생성
python run.py                     # 개발 서버 127.0.0.1:5001
```

```bash
cd admin/frontend
npm install
npm run dev     # 개발 서버 :5002
npm run build   # → dist/ (운영은 Nginx가 제공)
```

### 앵클브레이커 (`academies/ankle-breaker/`)

```bash
cd academies/ankle-breaker/backend
python3 -m venv venv && source venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
flask --app app init-db           # sql/*.sql 중 아직 적용하지 않은 파일 실행
flask --app app init-head-branch  # 본점(admin.branches) 등록
# 원장 계정은 학원 이메일로 처음 로그인할 때 자동으로 만들어진다.
# 개발자 등 다른 계정: flask --app app create-staff --email ... --name ... --role developer
sudo systemctl restart ankle-breaker-api
```

```bash
cd academies/ankle-breaker/frontend
npm install
npm run dev     # Vite :5173 (/api, /uploads는 127.0.0.1:5011로 프록시)
npm run lint
npm run build
```

정기 작업(systemd timer): `messages-tick`(매분, 예약 발송・발송 결과 받기), `classes-extend`(매일, 날짜별 수업을 6개월 앞까지 만들고 기한 지난 이월 소멸).

## 문서

| 문서 | 내용 |
|---|---|
| [`admin/docs/ADMIN.md`](admin/docs/ADMIN.md) | 관리자 시스템 명세 (기능・데이터・API・화면) |
| [`admin/docs/AGENTS.md`](admin/docs/AGENTS.md) | 관리자 개발 규칙・명령・디렉터리 구조 |
| [`academies/ankle-breaker/docs/SYSTEM.md`](academies/ankle-breaker/docs/SYSTEM.md) | 앵클브레이커 시스템 구성(스택・포트・배포) |
| [`academies/ankle-breaker/docs/ANKLE-BREAKER.md`](academies/ankle-breaker/docs/ANKLE-BREAKER.md) | 앵클브레이커 서비스 개요 |
| [`academies/ankle-breaker/docs/specs/`](academies/ankle-breaker/docs/specs/) | 메뉴별 기능 명세 `00_COMMON` ~ `30_DASHBOARD` |
| [`academies/ankle-breaker/docs/DECISIONS_OPEN.md`](academies/ankle-breaker/docs/DECISIONS_OPEN.md) | 의사결정 목록과 결과 |
| `*/docs/STYLE.md` | 디자인 시스템 규칙 (UI 작업 전 필독) |

## 진행 상황 (2026-11-27)

- 관리자 시스템: 1차 구현 완료.
- 앵클브레이커: 메뉴 30개 모두 화면 구현. 의사결정 1~16 반영 완료.
- 남은 일: **토스페이먼츠**(온라인 결제・결제 링크)와 **솔라피 실발송**은 계약 후 연동한다. 지금 메시지는 기록만 남긴다.
