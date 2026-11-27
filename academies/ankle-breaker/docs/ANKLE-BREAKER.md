# Academy Management Admin — 시스템 명세

> **문서 역할**: 이 시스템이 *무엇을* 하는지 정의한다 (기능 · 데이터 · API · 화면).
> 개발 규칙/명령/디렉터리 구조는 `ANKLE-BREAKER.md`, 디자인 시스템은 `STYLE.md`를 따른다.

---

## 1. 개요

학원 관리 시스템(Academy Management System)에 등록된 ankale-breaker 농구 학원의 학원 관리 서비스를 제공한다.

- ankle-breaker는 학원 관리 시스템의 하나의 학원이고 첫 서비스이다.
- 원장 로그인: 학원 관리 시스템에서 학원을 등록할 때 학원 이메일(`admin.academies.email`)의 원장 비밀번호를 함께 입력한다(`owner_password_hash`). 이 이메일・비밀번호로 ankle-breaker에 로그인하면 별도 등록 없이 원장(`owner`) 스태프가 만들어진다(§3.5).
- 원장은 로그인 후 ankle-breaker의 스태프를 등록하고 로그인 권한을 줄 수 있다.
- ankle-breaker의 사용자는 학원의 스태프들이다.
- 학원별 기능(메뉴)은 아래에서 상세 설명하며 학원마다 각각의 고유한 기능을 가지고 있다.

### 프로젝트 구분

| 디렉터리 | 설명 |
|----------|------|
| `frontend/` | ankle-breaker 학원 관리 웹 페이지 |
| `backend/` | ankle-breaker API 서버 (Flask) |

### 서비스 범위 (Web & Mobile Web)

| 구분 | 기능 |
|------|------|
| 인증 | 로그인(이메일·비밀번호), 로그아웃, 비밀번호 변경(로그인 상태), 비밀번호 재설정(이메일 링크) |
| 메뉴 | 학원의 카테고리별 관리 메뉴들 |
| 설정 | 학원 운영 설정 메뉴들 |


## 2. 시스템 구성

### 기술 스택

| 구분 | 기술 |
|------|------|
| Frontend | React 19 + Vite 8, 순수 CSS, Radix UI (Headless), 모바일 반응형 제공 |
| Backend | Python 3.11+ (서버 설치본 3.14), Flask |
| ORM / DB 드라이버 | Flask-SQLAlchemy + psycopg 3 |
| 인증 | Flask-JWT-Extended 4.7 (academy-management admin 백엔드와 같은 방식). 토큰은 헤더·JSON 본문으로만 받고 쿠키는 쓰지 않는다 |
| WSGI | Gunicorn |
| Web Server | Nginx |
| Database | PostgreSQL (서버 설치본 18), 스키마 이름은 academy-management slug의 `-`를 `_`로 바꾼 값이다: `ankle-breaker` → `ankle_breaker` (admin/docs/ADMIN.md §4.2) |
| 메시지 발송 | 솔라피(Solapi) 발송 API. 키는 academy-management에서 관리하고 `GET /api/service/credentials`(API Key)로 받아 메모리에만 둔다(admin/docs/ADMIN.md §8.8), 주로 카카오 비즈니스 채널을 통한 브랜드 메시지와 알림톡 발송 |
| 이메일 | Gmail SMTP (비밀번호 재설정 메일) |

### 아키텍처 및 포트

- 외부에 여는 포트는 **5010(NGINX) 하나**뿐이다. 5011(Gunicorn)은 `127.0.0.1`에만 바인딩한다.
- 프론트엔드와 API가 **같은 출처(origin)**에서 서비스되므로 CORS 설정이 필요 없다. 개발 환경에서는 Vite proxy로 같은 구조를 만든다.
- ankle-breaker는 `https://ankle-breaker.sports-academy.net/app/`에서 동작한다(2026-11-25 HTTPS 적용). academy-management API는 같은 서버이므로 `http://127.0.0.1:5001`로 **백엔드에서** 호출한다. 다른 서버의 학원 서비스는 `https://api.sports-academy.net`을 쓴다(admin/docs/ADMIN.md §2).


## 3. 인증

### 3.1 방식

- JWT 이중 토큰 방식: Access Token + Refresh Token
- JWT 라이브러리: **Flask-JWT-Extended** (academy-management admin 백엔드와 같다). `JWT_TOKEN_LOCATION = ["headers", "json"]`, 쿠키 위치는 쓰지 않는다.
- 비밀번호 해시: `werkzeug.security`의 `generate_password_hash` / `check_password_hash` (Werkzeug 3 기본값 scrypt, admin 백엔드와 같다). 평문 비밀번호는 저장하거나 로그에 남기지 않는다.

| 항목 | 값 | 전달 / 보관 |
|------|-----|-------------|
| 알고리즘 | HS256 | — |
| Access Token | 900초 (15분) | 응답 JSON으로 받아 **localStorage**에 보관하고, `Authorization: Bearer` 헤더로 보낸다 |
| Refresh Token | 604,800초 (7일) | 응답 JSON으로 받아 **localStorage**에 보관하고, `/api/auth/refresh` 호출 때 본문 `{refresh_token}`으로 보낸다 (`@jwt_required(refresh=True, locations=["json"])`) |

- 401(`TOKEN_EXPIRED`) 응답을 받으면 프론트엔드가 `/api/auth/refresh`를 호출해 Access Token을 갱신하고 원래 요청을 다시 보낸다. 동시에 여러 요청이 401을 받아도 갱신 호출은 한 번만 한다.
- 페이지를 새로 고치면 localStorage의 토큰으로 세션을 이어 가고, 앱이 시작될 때 `/api/auth/me`로 세션을 확인한다.
- localStorage에는 토큰과 선택한 지점 ID만 둔다. 비밀번호 등 다른 민감 정보는 저장하지 않는다. localStorage는 XSS에 노출되므로 사용자 입력 HTML은 반드시 DOMPurify로 정리한다.
- **로그아웃**: Access/Refresh 토큰의 `jti`를 `token_blocklist`에 등록하고, 프론트엔드는 localStorage의 토큰을 지운다.
- **비밀번호 변경·재설정 후**: `password_changed_at` 이전에 발급된(`iat`) 토큰은 모두 거부한다. 다른 기기의 세션도 이때 함께 만료된다.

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

### 3.5 접속자 계정

- **원장 계정은 자동으로 만든다.** 학원 이메일(`admin.academies.email`, 대소문자 무시)과 학원 관리 시스템에서 정한 원장 비밀번호(`admin.academies.owner_password_hash`)로 로그인하면:
  - 그 이메일의 스태프가 없으면 원장 스태프를 만든다(이름 = 대표자 `representative`, 연락처 = 대표 휴대폰 `mobile`, 비밀번호 해시를 복사).
  - 원장 스태프가 이미 있으면, 학원 관리 시스템에서 비밀번호를 바꾼 시각(`owner_password_changed_at`)이 스태프 비밀번호 변경 시각보다 나중일 때만 그 비밀번호로 맞춘다. 학원 서비스에서 원장이 직접 바꾼 더 새 비밀번호가 있으면 그쪽이 이긴다.
  - 같은 이메일을 원장이 아닌 스태프가 쓰고 있으면 자동 처리하지 않는다.
  - 개발자용 `flask create-staff --role owner`도 그대로 쓸 수 있다.
- 그 밖의 계정은 원장(또는 스태프 관리 권한을 받은 스태프)이 추가한다. 설정 > 스태프 관리
- 각 계정은 메뉴 진입 권한을 설정 할 수 있다.

## 4. 프론트엔드
- 모바일 화면을 지원한다
- 앵클브레이커의 진입시 첫 화면은 자신에게 부여된 메뉴중 가장 상단(order)의 메뉴이다
- 프론트는 플로팅 버튼으로 진입할 수 있는 슬라이드 메뉴를 사용한다
- 메인 화면 상단에는 작은 글씨로 메뉴의 경로(카테고리>타이틀)와 화면의 메인 타이틀(메뉴 타이틀)이 큰 글씨로 표시된다. 타이틀 아래에는 작은 글씨로 메뉴의 설명(description)이 표시된다
- 오른쪽 상단에는 작은 글씨로 로그인한 사용자의 이름과 로그아웃 버튼이 표시된다
- 여러지점의 권한을 부여받은 특정 스태프는 오른쪽 상단에 지점 선택 드롭다운이 표시되어 지점을 선택하여 다른 지점의 내용을 확인할 수 있다(지점 메인 메뉴).
- 로그인 시 자기에게 부여된 지점의 첫번째 화면이 출력된다.
- 메뉴는 지점마다 달리 구성될 수 있다.

### 4.1 메뉴 구성
다음은 default로 구성할 메뉴이다.

|#|카테고리|메뉴명|라우팅|설명|
|-|------|------|------|------|
|1|대시보드|운영현황|/dashboard/overview|학원의 전반적인 운영 사항을 표시|
|2|대시보드|학원일정|/dashboard/schedule|칼렌더 기반 학원 일정을 관리한다|
|3|대시보드|수입・지출|/dashboard/finance|입・출급 현황을 관리한다|
|4|코칭스태프|출석부|/coach/attendance|수강생 출석 여부를 체크한다|
|5|코칭스태프|일정|/coach/schedule|레슨 일정 조회 및 코치 고유의 일정을 등록한다|
|6|코칭스태프|수강생|/coach/students|수강생의 레슨정보를 관리한다|
|7|코칭스태프|시설 점검|/coach/facility-inspection|체육관의 시설을 점검한다|
|8|코칭스태프|셔틀|/coach/shuttle|차량정보, 셔틀 일정/장소, 안전수칙, 비상연락처, 차량 정비 체크리스트/정비 일정 등록, 정비 업체 정보 조회|
|9|코칭스태프|긴급연락처|/coach/emergency-contacts|긴급 연락처를 관리하고 조회한다|
|10|픽업게임|픽업게임|/pickup-game|픽업게임을 관리한다(코치 면담후 개발 진행)|
|11|회원관리|상담|/member/counsel|상담 정보를 관리한다|
|12|회원관리|등록|/member/enrollment|수강을 등록하고 결재 관리|
|13|회원관리|회원현황|/member/members|회원 전반적인 정보를 관리한다|
|13|회원관리|수강생현황|/member/students|현재 active한 수강생의 정보를 관리한다|
|14|유니폼|유니폼 관리|/uniform|유니폼 판매를 관리한다|
|15|수업관리|수업시간표|/class/schedule|수업 시간표를 관리한다|
|16|수업관리|그룹 수업관리|/class/group|그룹 수업을 구성한다|
|17|수업관리|가격표|/class/pricing|수업 가격을 관리한다|
|18|수업관리|할인관리|/class/discounts|할인 정책을 관리한다|
|19|수업관리|커리큘럼 관리|/class/curriculum|커리큘럼을 관리한다|
|20|대회・시합|대회|/competition/tournaments|대회 정보를 등록하고 로스터를 관리한다|
|21|대회・시합|시합|/competition/matches|시합 정보를 등록하고 로스터를 관리한다|
|22|대회・시합|선수관리|/competition/players|선수 정보를 등록하고 네임셋을 관리한다|
|23|렌탈|예약현황|/rental/reservations|코트 렌탈 예약 현황을 관리한다|
|24|렌탈|가격표 관리|/rental/pricing|코트 렌탈 가격표를 관리한다|
|25|메시지|메시지 관리|/message|솔라피API를 통해 각 항목별 메시지 탬플릿을 제작하고 관리한다|
|26|홍보|전단지|/promotion/brochures|전단지 발행,비용등을 관리한다|
|27|홍보|현수막|/promotion/banners|현수막 설치,비용등을 관리한다|
|28|시설|시설관리|/facility|시설 점검 목록을 관리한다|
|29|시설|코트|/facility/courts|코트를 구분하고 관리한다|
|30|차량|차량관리|/vehicle|운행 안전 수칙과 법인 차량을 관리한다|
|31|설정|스태프 관리|/settings/staff|스태프를 관리한다|
|32|설정|메뉴 관리|/settings/menu|메뉴를 구성한다|



#### 15.수업관리 > 시간표
수업 시간표를 관리한다. 수업 시간표 구성은 클래스 타입이 "hobby"와 "advenced" 만 해당된다. "회원관리 > 등록"에서 구성된 "private" 클래스인 경우 타임 블럭으로 보여주기만 한다.
시간표는 주 단위 (일요일 ~ 토요일)에 금주 날짜를 기준으로 좌우로 이전 주와 다음 주로 스핀된다
- 시간표 : 수업을 주간 일정에 등록/수정한다. 등록하는 날짜를 기준으로 공휴일 여부와 관계없이 반복등록이 된다. 
시간표는 코트별, 코치별로 구분이 되어야 한다.
- 주간 칼렌더가 프린트 되어야 한다. privete/hobby/advenced/all 등 클래스 타입과 코치별, 코트별로 필터링이 가능해야 한다. 겹치는 시간대에는 타임 블럭을 나누어 표시가 되게 한다.

#### 16.수업관리 > 그룹 수업관리
그룹 수업을 구성한다. 그룹 수업은 정해진 시간에 정해진 인원으로 진행되는 수업이다. 그룹 수업의 type은 hobby과 advenced이다.
- class : 수업 이름, 설명, 타입(hobby/advenced), 세션당 가격, 할인 정책, 수업 시간, 인원, 나이대, 레벨, 코치, 코트, 커리큘럼을 등록한다.
- 가격표 : 수업이 등록이 되면 가격표가 탬플릿에 맞추어 출력된다.(화면/인쇄) 1회당, 4회당, 8회당, 12회당(월 기준)

#### 17.수업관리 > 개인 수업관리
개인 수업을 구성한다. 개인 수업은 코치별 수업료를 다르게 책정할 수 있어야 한다. 인원이 추가될 수록 1인당 납부해야 할 수업료도 달라진다. 개인 수업은 시간을 정해 놓지 않고, 필요할때마다 코치들의 일정을 확인한 관리자가 수업을 예약한다(회원관리>등록). 개인 수업의 type은 private이다.
- class : 수업 이름, 설명, 타입(private), 할인 정책, 수업 시간, 인원, 코치, 코트를 등록한다.
- 가격표 : 수업이 등록이 되면 가격표가 탬플릿에 맞추어 출력된다. 개인 수업 가격표는 코치 기준이다.

#### 19.수업관리 > 커리큘럼
커리큘럼을 관리한다
- STEP : 과목별로 구성되는 단위 등을 관리한다. STEP은 내용과 체크리스트로 구분된다. 체크리스트는 해당 STEP을 완료하기 위한 작업 목록이다.
- 과목 : STEP으로 구성되는 단위 등을 관리한다. 과목 이름, 설명, 순서(스탭 리스트), 난이도(초,중,상급-중복 선택 가능), 대표 이미지 등록을 관리한다.
- 커리큘럼 : 과목들을 선택하여 수업을 구성한다. 커리큘럼 이름, 설명, 순서(과목 리스트) 등을 관리한다. 수업을 등록할때 커리큘럼을 선택한다.

#### 20.대회・시합 > 대회
대회 정보를 관리하고 로스터를 등록한다
대회는 여러 시합을 치뤄야 하는 토너먼트이다
대회 후 선수의 경기 정보에 경기 결과를 등록한다.
- 대회 : 대회 이름, 대회 설명, 대회 일정(일정등록), 대회 장소, 대진표 등록, 상태(준비중, 종료), 로스터, 참가비(입출금 등록)등을 등록한다.

#### 21.대회・시합 > 시합
시합 정보를 관리하고 로스터를 등록한다
시합 후 선수의 경기 정보에 경기 결과를 등록한다.
- 시합 : 시합 이름, 시합 설명, 시합 일정(일정등록), 시합 장소, 상태(준비중, 종료), 로스터, 참가비(입출금 등록), 상대 팀 등을 등록한다.

#### 22.대회・시합 > 선수관리
팀 로스터를 등록하고 네임셋을 관리한다.
- 팀 로스터 : 팀 이름, 팀 설명, 팀 생성일자, 팀 수정일자, 선수들 등을 관리한다.
- 선수 : 회원정보와 레슨정보, 백넘버정보에서 가져온다. (이름, 나이, 성별, 키, 백넘버, 네임셋, 레벨, 포지션)

#### 23.렌탈 > 예약현황
코트 렌탈 예약 현황을 관리한다.
- 예약자, 연락처, 상태(입금전, 예약, 완료), 코트 종류(24 렌탈 > 가격표 관리), 금액(입출금 등록), 입금방법(브랜드 메시지, 계좌이체, 카드, 현금,...), 일시(일정등록), 사용시간, 용도, 노트 등

#### 24.렌탈 > 가격표 관리
코트 렌탈 가격표를 관리한다.
- 코트 종류, 시간대별 가격, 할인 정책 등을 관리한다.

#### 25.메시지 > 메시지 관리
솔라피API를 통해 각 항목별 메시지 탬플릿을 제작하고 관리한다.
- 제목, 내용, 상황(예: 수업 전, 수업 후, 결제 완료 등), 브랜드 메시지 탬플릿 ID, 탬플릿 변수, 타게팅 설정(M:마케팅 수신 동의자, N:채널친구+마케팅 수신 동의자, I:채널친구)등.(자세한 내용은 SOLAPI 문서 참조)
- 솔라피에 등록된 탬플릿 형태를 가져올 수 있는지 확인이 필요

#### 26.홍보 > 전단지
전단지 PDF, 제작 업체 , 제작 비용(입출금 등록), 발행일자, 발행 수량, 게시 비용(입출금 등록), 게시 기간(일정등록), 장소 등을 관리한다.

#### 27.홍보 > 현수막
현수막 내용, 제작 업체, 제작 업체, 제작 비용(입출금 등록), 설치 위치, 설치 일자, 설치 기간(일정등록),설치 비용(입출금 등록), 설치 업체, 구청 담당자 등을 관리한다.

#### 28.시설 > 시설관리
시설 점검 목록 등록 : 빈도(매일, 주간, 월간, 수시), 점검 항목, 장소, 메모
쓰레기 배출(일정 등록) : 일요일마다 ~ 토요일마다(일정등록), 내용, 업체 이름, 업체 연락처, 메모

#### 29.시설 > 코트 관리
코트를 구분하고 관리한다.
- 코트 도면 업로드 : img, pdf 파일 
- 코트 등록 : 코트 이름, 코트 설명, 농구대 설정
- 농구대 등록 : 설치 위치, 이름

#### 30.시설 > 차량 관리
학원의 셔틀 버스를 관리한다. 정비 일정, 보험, 정비업체등을 관리한다.
- 자동차보험 가입증명서 업로드 : img, pdf 파일 
- 보험 정보 등록 : 차량사항, 차량번호, 보험사, 계약번호, 피보험자, 계약날짜(일정등록), 만기날짜(일정등록), 보험료(입출금 등록)
- 안전 수칙 등록 : 운행 안전수칙 항목을 등록
- 유지보수 체크 리스트 등록 : 엔진오일, 미션오일, 브레이크 오일, 브레이크 패드등 정비항목을 등록(체크는 코칭스태프 > 셔틀에서 진행)
- 정비 업체 주소, 연락처 등록

#### 31.설정 > 스태프 관리
스태프는 학원을 운영하기 위한 인력으로 이 서비스의 실질 사용자이다.
스태프의 역활은 원장(슈퍼유저, academy-management에서 관리), 운영자, 코치, 일반 스태프로 구분이 되며, 이메일과 비밀번호로 로그인할 수 있다.
각 메뉴의 진입 권한을 줄 수 있다.메뉴는 "32 메뉴 관리"에서 관리한다.
원장과 원장이 선택한 특정 스태프는 지점을 선택하여 다른 지점의 내용을 확인할 수 있다.
- 스태프 : 성명, 닉네임, 이메일, 비밀번호, 역할(원장, 운영자, 코치, 일반 스태프), 지점, 프로필 사진, 연락처 등록

#### 32.설정 > 메뉴 관리
구현된 서비스들을 메뉴로 관리할 수 있다.
메뉴는 "대회・시합", "수업관리"등의 카테고리가 있다. 같은 카테고리라면 같은 묶음으로 보여준다.
각 메뉴는 루시드 아이콘을 사용한다. 관리에서는 루시드 아이콘 중 하나를 고를 수 있다.
메뉴 경로는 각 서비스의 라우트 경로를 입력한다.
메뉴를 활성화/비활성화 할 수 있다.
메뉴 표시 순서를 설정할 수 있다.



| 필드 | 컬럼 | 타입 | 규칙 |
|------|------|------|------|
| 메뉴 ID | `id` | `serial` | **필수**. 자동 증가 |
| 학원 ID | `academy_id` | `integer` | **필수**. 학원 ID (외래키, 본점/지점 구분) |
| 카테고리 | `category` | `VARCHAR(50)` | **필수** |
| 메뉴명 | `name` | `VARCHAR(100)` | **필수** |
| 메뉴코드 | `code` | `VARCHAR(50)` | **필수** |
| 메뉴설명 | `description` | `TEXT` | |
| 메뉴경로 | `path` | `VARCHAR(255)` | |
| 메뉴아이콘 | `icon` | `VARCHAR(50)`, 루시드 아이콘 선택 | |
| 메뉴순서 | `order` | `integer` | 카테고리 내에서의 메뉴 순서 |
| 메뉴활성화 | `is_active` | `boolean` | |
| 메뉴생성일 | `created_at` | `TIMESTAMPTZ` | |
| 메뉴수정일 | `updated_at` | `TIMESTAMPTZ` | |

#### 32 권한 관리
권한은 스태프가 메뉴를 사용할 수 있는 권한을 관리합니다.
각 권한은 다음과 같은 레코드 구조를 가지고 있습니다.

| 필드 | 컬럼 | 타입 | 규칙 |
|------|------|------|------|
| 권한 ID | `id` | `serial` | **필수**. 자동 증가 |
| 학원 ID | `academy_id` | `integer` | **필수**. 학원 ID (외래키, 본점/지점 구분) |
| 스태프 ID | `staff_id` | `integer` | **필수**. 스태프 ID (외래키) |
| 메뉴 ID | `menu_id` | `integer` | **필수**. 메뉴 ID (외래키) |
| 권한생성일 | `created_at` | `TIMESTAMPTZ` | |
| 권한수정일 | `updated_at` | `TIMESTAMPTZ` | |



## 5. 지점 (`admin.branches`)

학원 아래에 지점(branch)을 여러 개 등록해 관리한다.

| 필드 | 컬럼 | 타입 | 규칙 |
|------|------|------|------|
| 학원 | `academy_id` | `BIGINT` FK | |
| 지점명 | `name` | `VARCHAR(100)` | **필수**, 같은 학원 안에서 고유 |
| 주소 | `address` | `VARCHAR(255)` | **필수** |
| 전화번호 | `phone` | `VARCHAR(20)` | |
| 담당자 | `manager` | `VARCHAR(50)` | |
| 운영시간 | `business_hours` | `VARCHAR(255)` | 자유 입력 (예: `평일 10:00-22:00 / 토 10:00-18:00`) |
| 상태 | `status` | `VARCHAR(10)` | `active` / `inactive`, 기본값 `active` |
| — | `created_at`, `updated_at` | `TIMESTAMPTZ` | |

---

## 6. 로그

academy-management에서 제공하는 API를 호출하여 학원별 접속 활동을 기록하고 조회한다.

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
| 500 | `INTERNAL_ERROR` | 서버 오류 (상세 내용은 서버 로그에만 남긴다) |

**목록 조회 공통 파라미터**: `page`(1부터 시작), `size`(기본 20, 최대 100), `sort`(예: `-created_at`).

### 8.2 인증 API

| Method | Endpoint | 인증 | 설명 |
|--------|----------|------|------|
| POST | `/api/auth/login` | — | 로그인. `{email, password}` → `{access_token, refresh_token, user, …}` (프론트가 localStorage에 저장) |
| POST | `/api/auth/logout` | Bearer | 로그아웃. 본문 `{refresh_token?}` — access/refresh 토큰 무효화 |
| POST | `/api/auth/refresh` | 본문 `{refresh_token}` | Access Token 재발급 |
| GET | `/api/auth/me` | Bearer | 현재 사용자 정보 *(추가)* |
| POST | `/api/auth/password/reset-request` | — | 비밀번호 재설정 링크 발송 `{email}` |
| POST | `/api/auth/password/reset` | — | 비밀번호 재설정 `{token, new_password}` |
| PUT | `/api/auth/password/change` | Bearer | 비밀번호 변경 `{current_password, new_password}` |

### 8.3 학원 API (Bearer)

| Method | Endpoint | 설명 |
|--------|----------|------|
| GET | `/api/academies` | 학원 목록. 필터: `q`(학원명/slug/사업자번호), `status` |
| GET | `/api/academies/check-slug?slug=` | slug 사용 가능 여부 `{available, reason}` *(추가)* |
| GET | `/api/academies/:id` | 학원 상세 (지점 수 포함, 민감 정보는 마스킹) |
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
| GET | `/api/service/status` | API Key | 학원 서비스용 점검 상태 조회 *(추가)* |
| GET | `/api/health` | — | 헬스체크 (DB 연결 포함) *(추가)* |

> *(추가)* 표시는 원래 명세에 없던 엔드포인트로, 검토 과정에서 필요하다고 판단해 넣은 것이다.

---

## 9. 데이터베이스

### 9.1 구조

- DB 이름: `academy` (`DB_NAME`)
- `admin` 스키마: 이 시스템이 소유하는 모든 테이블
- `{slug}` 스키마: 학원별 스키마. 학원을 등록할 때 이 시스템이 빈 스키마를 만든다.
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
- 위치와 이름: `backend/database/{NN}_{테이블명}.sql`. `NN`은 두 자리 실행 순번이다.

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
```

- `flask init-db` 명령이 아직 적용하지 않은 파일을 순번대로 실행하고, 실행한 파일을 `schema_migrations`에 기록한다.
- 이미 적용한 파일은 고치지 않는다. 테이블을 바꿔야 하면 `09_alter_academies_xxx.sql`처럼 새 파일을 추가한다.
- SQLAlchemy 모델은 이미 있는 테이블을 매핑하는 용도로만 쓴다. 테이블 구조를 바꿀 때는 SQL 파일과 모델을 함께 수정한다.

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
| `/academies/:id` | AcademyDetailPage | 탭: **기본 정보**(수정) · **지점** · **연동**(API Key, 솔라피) · **로그**(해당 학원으로 필터된 로그) |
| `/logs` | LogsPage | 탭: 접속 로그 · 메뉴 로그 · 통계 |
| `/settings` | SettingsPage | 점검 모드, 학원 기본값 |
| `/account` | AccountPage | 내 정보, 비밀번호 변경 |

- `/login`, `/forgot-password`, `/reset-password`를 제외한 모든 경로는 로그인이 필요하다.
- 사이드바 메뉴: 학원 · 로그 · 설정. 헤더의 사용자 메뉴에서 계정, 테마(라이트/다크/시스템), 로그아웃을 선택한다.
- 모바일(1024px 미만)에서는 사이드바 대신 헤더의 메뉴 버튼으로 여는 Drawer 내비게이션을 사용한다.

---

## 11. 환경변수 (`backend/.env`)

`backend/.env.example`을 복사해 `backend/.env`를 만들고 값을 채운다.
**민감 정보는 소스 코드나 문서에 직접 적지 않는다.** `.env`는 `.gitignore`에 반드시 포함한다.

```env
# Flask
FLASK_ENV=development                     # production 배포 시 변경
FRONTEND_URL=http://13.124.79.112:5002    # 재설정 메일 링크의 기준 URL

# JWT
JWT_SECRET_KEY=                           # 필수. 예: python -c "import secrets;print(secrets.token_urlsafe(64))"
JWT_ACCESS_TOKEN_EXPIRES=900              # 15분 (초)
JWT_REFRESH_TOKEN_EXPIRES=604800          # 7일 (초)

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
UPLOAD_DIR=uploads                        # backend/ 기준 상대 경로 또는 절대 경로

# 로그 보관
LOG_RETENTION_DAYS=730                    # 2년

# 최초 관리자 생성 (flask create-superadmin)
SUPERADMIN_EMAIL=
SUPERADMIN_PASSWORD=
```

> 원래 문서와 달라진 점: `.env` 위치를 프로젝트 루트에서 `backend/.env`로 옮겼다. `DB_ACADEMY_NAME`은 `DB_NAME`으로 이름을 바꿨다. `JWT_ALGORITHM`은 HS256 고정이라 설정 항목에서 뺐다.

---

## 12. 배포

1. Python 가상환경을 만들고 `pip install -r requirements.txt`로 의존성을 설치한다.
2. `backend/.env`를 설정한다.
3. PostgreSQL에 `academy` DB와 앱 사용자를 만든다. 앱 사용자에게 `CREATE` 권한을 준다.
4. `flask init-db`로 SQL 파일을 적용한다.
5. `flask create-superadmin`으로 관리자 계정을 만든다.
6. `frontend`에서 `npm ci && npm run build`로 `dist/`를 만든다.
7. Nginx 사이트를 설정한다: `:5002` 포트, `dist` 정적 서빙(SPA fallback), `/api/` → `127.0.0.1:5001` 프록시, `/uploads/` 정적 서빙, `client_max_body_size 6m`.
8. systemd 서비스로 `gunicorn -c gunicorn.conf.py run:app`를 실행한다 (`bind 127.0.0.1:5001`).
9. AWS 보안 그룹에서 5002 포트만 연다.
10. 매일 1회 `flask purge-logs`를 실행하도록 cron(또는 systemd timer)을 등록한다 (§6.5).

---

## 13. 결정 사항 (v0.2 검토 결과)

| # | 항목 | 결정 | 근거 |
|---|------|------|------|
| D1 | DB 스키마 관리 | 순수 SQL 파일 + `schema_migrations`. flask-migrate 제거 | 학원별 스키마를 동적으로 만들어야 하고, SQL을 직접 관리하는 쪽이 명확함 |
| D2 | 관리자 계정 | `.env` + `flask create-superadmin`. 문서에 적혀 있던 자격증명 삭제 | 민감 정보를 문서에 적지 않는다는 원칙 |
| D3 | 로그 수집 인증 | 학원별 API Key (해시 저장, 재발급 가능) | 학원별로 위조를 막고 개별 폐기할 수 있음 |
| D4 | STYLE.md | Workboard 원본을 관리자 페이지 범위로 축약 | 캘린더·업무보드 등 관련 없는 내용 제거 |
| D5 | 토큰 보관 | Access·Refresh 모두 **localStorage** (2026-11-25 변경. 이전: Access 메모리, Refresh httpOnly 쿠키 + CSRF) | 현재 프론트엔드 구현(`utils/api.js`)과 맞춘다. XSS 위험은 DOMPurify로 입력 HTML을 정리하고 localStorage에 토큰 외 민감 정보를 두지 않는 것으로 줄인다 |
| D6 | 포트 | 외부 5002(Nginx), 내부 5001(Gunicorn). 개발 환경도 같은 포트 사용 | 같은 출처로 운영하므로 CORS 불필요 |
| D7 | 솔라피 키 | Fernet 암호화 저장, 응답에서는 마스킹 | 외부 서비스 자격증명 보호 |
| D8 | 이미지 저장 | 로컬 디스크(`UPLOAD_DIR`) + Nginx 정적 서빙 | 단일 서버 구성이므로 S3는 필요해지면 도입 |
| D9 | 삭제 정책 | 학원·지점 삭제 API 없음, 상태 전환만 지원 | 로그와 스키마의 참조 무결성 유지 |
| D10 | UI 라이브러리 | Radix UI Headless 사용 (STYLE.md의 `data-state` 패턴 전제) | 원래 AGENTS.md 기술 스택에서 빠져 있던 부분을 보완 |
| D11 | 통계 표시 | 차트 라이브러리 없이 표 + CSS 막대로 표시 | 의존성 최소화. 필요해지면 추가 |
| D12 | 모바일 내비게이션 | 1024px 미만에서 Drawer 사용 | 원본의 하단 탭 대신 관리자 메뉴 수(3개)에 맞춤 |
| D13 | 인증 라이브러리 · 비밀번호 해시 | Flask-JWT-Extended + `werkzeug.security`(scrypt). academy-management admin 백엔드와 같은 방식 (2026-11-25 결정) | 두 서비스의 인증 코드와 운영 방식을 하나로 맞춘다. PyJWT 직접 사용 + bcrypt 구현은 같은 날 교체했다 |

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
| Q7 | 관리자 도메인과 HTTPS 적용 시점 | 개발 기간에는 `http://13.124.79.112:5002`를 쓰고, 운영 전환 시 HTTPS를 적용한다 (토큰은 localStorage에 두므로 쿠키 보안 설정은 없다) | §3.1, §11 |
| Q8 | 학원 서비스가 점검 모드를 어떻게 반영하는가 | 학원 서비스가 `GET /api/service/status`를 **1분 간격**으로 호출한다 | §7 |
