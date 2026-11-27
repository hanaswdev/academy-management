# 화면 만들기 — 플랫폼 디자인 시스템

이 문서는 디자인 시스템(이하 DS)으로 서비스 화면을 만드는 규칙의 원본이다. 사람은 규칙으로 읽고, AI 코딩 도구에는 에이전트 스킬(README 2절 「에이전트 스킬 설치」)로 넘긴다 — 스킬이 이 파일을 가리킨다.
1 ~ 13절은 무엇을 · 언제 · 어떤 값으로 쓰는지만 적는다. 같은 설명은 한 곳에만 두고, 다른 절에서는 그 절 번호를 가리킨다. 14절 컴포넌트 참조는 미리보기 스펙과 d.ts 에서 만든다. 설치와 저장소 구조는 README, DS 를 고치는 법은 CONTRIBUTING 을 본다.

## 목차

| 절 | 내용 |
| --- | --- |
| [체크리스트](#체크리스트) · [용어](#용어) | 화면을 다 짠 뒤 볼 것 · 이 문서의 낱말 |
| [1. 쌓는 규칙](#1-쌓는-규칙) | 쌓는 차례 · 간격 · 정렬 · 크기 · 폰과 PC · 넓은 화면 |
| [2. 면 · 색](#2-면--색) | 면 · 얹는 것(상태 층 · 채움 · 선) · 글자색 · 조작 면 · 팔레트 · tone · 대표색 · 색 쓰는 규칙 |
| [3. 상태 · 움직임](#3-상태--움직임) | 상태 · 포커스 · 올림 면 · 움직임 · 손짓 |
| [4. 버튼](#4-버튼) | variant 쓰임 · 행동 줄 · 모양 · 여백 |
| [5. 글](#5-글) | 글자 크기 · 굵기 · 말줄임 · 문구 · NFC |
| [6. 줄 · 목록](#6-줄--목록) | 목록 꼴 · 줄 값 · 앞 칸 · 끝 칸 · 줄 사이 선 |
| [7. 트리](#7-트리) | 줄 · 깊이 · 선 · 줄 면 · 경로 한 줄 |
| [8. 조직도 고르기](#8-조직도-고르기) | 폰 카드 꼴 · PC 세 칸 · 고른 목록 |
| [9. 그 밖의 컴포넌트](#9-그-밖의-컴포넌트) | 양식 칸 · 달력 · 시각 · 표 · 겹쳐 뜨는 것 · 불러오기 · 스크롤 바 · 코드 블록 |
| [10. 화면 틀](#10-화면-틀) | 폭마다 이동 · 상단 바 · 안전 영역 · 뼈대 예 · 회사 권장 기본 꼴 |
| [11. 쓰는 법](#11-쓰는-법) | 불러오기 · 토큰 · 바꿀 수 있는 곳 · 컴포넌트 고르기 · 품은 컴포넌트 · 없는 컴포넌트 · 미리보기 |
| [12. 키보드 · 접근성](#12-키보드--접근성) | 단축키 · 한글 조합 · 컴포넌트별 키 · 접근성 |
| [13. 기존 서비스 적용 시 주의](#13-기존-서비스-적용-시-주의) | 서비스 자체 색 · 창 크기 · 모바일 설정 · 버튼 짝짓기 · 옛 CSS · 선언형 API · 필수 prop |
| [14. 컴포넌트 참조](#14-컴포넌트-참조) | 컴포넌트마다 props 표 · 가장 짧은 예(생성) |
| [참고한 디자인 방식](#참고한-디자인-방식) | 구조와 비율을 참고한 곳 |

## 체크리스트

화면을 다 짠 뒤 차례로 본다. 하나라도 지키지 않았으면 오른쪽 절을 본다.

| # | 본다 | 절 |
| --- | --- | --- |
| 1 | 간격은 1.2 표의 토큰만 쓴다. 가까운 사이일수록 좁고, 구역 사이는 카드 사이의 두 배 이상이다 | 1.2 |
| 2 | 줄 · 칸 안 요소의 끝이 맞추는 선 넷 가운데 하나에 있고, 선에서 벗어난 것은 시각 보정 목록에 있는 것뿐이다 | 1.3 |
| 3 | 한 줄에 놓인 칸 · 버튼은 같은 `size` · 같은 `shape` 이고, 그 줄의 칩은 한 단 위 이름이다(버튼 · 칸 sm 옆 칩 md) | 1.3 · 1.4 · 4.3 |
| 4 | 색 · 크기 · 간격 · 모서리 · 그림자 · 움직임 · 겹침은 토큰이다. 16진 색 · px 직접 값이 없다(예외 — 선 · 링 굵기 2px 이하 정수 · 미디어 쿼리 폭 · 아이콘 크기 · 고정 칸 폭(1.5 의 320px) — 11.2) | 11.2 |
| 5 | 카드에 테두리 · 그림자가 없고, 그림자는 떠 있는 패널에만 쓴다 | 2.1 |
| 6 | 컴포넌트 색은 `tone` 으로 고르고, 서비스 전체 색은 공개 토큰만 라이트 · 다크 블록으로 다시 정한다 | 2.5 · 2.6 |
| 7 | 여럿 가운데 하나를 고른 면과 올림 면은 무채색이고, 켜고 끄는 표시는 대표색이다(용어 「고른 상태」 · Sidebar 지금 메뉴 아이콘만 예외). 올림은 마우스 기기에서만 보인다 | 2.6 · 3.1 |
| 8 | 화면의 주 행동 버튼은 하나(`variant="primary"`)다 | 4.1 |
| 9 | 글자 굵기 토큰은 아홉(100 ~ 900)이고, 쓰는 것은 400 · 500 · 600 · 700 넷뿐이다 | 5.1 |
| 10 | 긴 글은 칸 폭을 넘을 때만 한 줄 「…」이고, 세로로 쌓는 격자 칸은 `minmax(0, 1fr)` 다 | 5.2 |
| 11 | 문구는 명사형 · 공식 문서 말투다(빈 화면 · 오류 제목만 「~습니다」) | 5.3 |
| 12 | 저장 · 전송 · 비교하는 글은 NFC 다 — 붙여 넣은 글 · 파일 이름 · 서버에서 받은 글도 | 5.4 |
| 13 | 한 화면의 목록은 한 꼴이고, 한 목록의 줄 글 시작선은 하나다(앞 칸이 섞여도). 구역 제목 · 카드 제목 · note 는 왼쪽 여백 선에 선다 | 1.3 · 6.1 · 6.3 |
| 14 | 이름표는 칸 위 한 자리다(예외: FieldGroup `orientation="inline"` · Checkbox · Radio · Switch) | 9.1 |
| 15 | 화면 사이 이동은 폭마다 한 가지다(1024 이상 Sidebar · 미만 TabBar) | 10.1 |
| 16 | 폭 360 에서 가로 스크롤이 없다(표 안 스크롤만 예외). 다크(`data-theme="dark"`) · 앱 안(`data-platform="mobile"`)에서도 본다 | 10.1 |
| 17 | 진입 파일이 `design-system.css` · `fonts.css` 를 한 번 불러오고, 컴포넌트는 패키지에서 불러온다 | 11.1 |
| 18 | 컴포넌트 모양은 props 로 고르고, `className` · `style` 은 바깥 배치(여백 · 폭 · 자리)에만 쓴다. `.ds-*` 안쪽 선택자를 덮지 않는다 | 11.3 |
| 19 | 아이콘은 `react-icons/lu` 이고 글자 기호(✕ ‹ › ⋯)로 대신하지 않는다 | 11.3 |
| 20 | 컴포넌트 안에 든 컴포넌트의 설정은 `<역할>Props` 객체로 바꾼다 | 11.5 |
| 21 | 새 코드에 없어진 이름 · 옛 이름 · 없어진 props 값이 없다 | 11.6 |
| 22 | 서비스 단축키는 `useShortcut` 으로 받고, 한글 조합 중에는 어떤 키도 받지 않는다 | 12.1 |
| 23 | 아이콘만 있는 버튼 · 묶음 · 표에 이름이 있다 | 12.3 |

## 용어

| 낱말 | 뜻 |
| --- | --- |
| 토큰 | 디자인 값을 담은 CSS 변수(`--spacing-md` · `--color-text-primary` …). 서비스 CSS 에서도 `var(…)` 로 쓴다 |
| 팔레트 | 색 단계표 `--color-system-<색>-<단계>`. 색 값(16진)은 팔레트와 고정 색 `--color-fixed-*`(그림자 · 스크림 · 그라데이션 셋)에만 있다. 팔레트는 한 벌이라 다크에서 바뀌지 않는다(2.5) |
| 의미 토큰 | 쓰임으로 지은 색 이름(`--color-bg-primary` 카드 면 · `--color-text-secondary` 보조 글). 팔레트 단계를 가리키고, 다크에서는 다른 단계를 가리킨다 |
| tone · 색 짝 | tone 은 컴포넌트 색을 고르는 이름 15(형 `Tone`), 색 짝은 그 이름에 붙은 쓰임(옅은 면 · 색 글자 · 테두리 · 점)이다(2.5) |
| 대표색 묶음 | 서비스 대표색을 정하는 토큰 — primary(채움 · 색 글자 · 포커스)와 secondary(옅은 면 · 옅은 테두리)(2.6) |
| 공개 토큰 | 서비스가 다시 정해도 되는 토큰 — 대표색 묶음 · 의미 상태색 · 공개 별칭 · 팔레트(2.6). 그 밖의 토큰은 고치지 않는다 |
| 고른 상태 | 여럿 가운데 하나를 고른 면은 무채색이다 — Chip · 리스트 줄(ListItem) · Sidebar 메뉴 · 세그먼트(Tabs `segment`) · 고르기 목록 항목(굵게 · ✓). 켜고 끄는 표시는 대표색이다 — Checkbox · Radio · Switch · 달력 고른 날 · Pagination 지금 쪽 · TabBar 지금 칸. 예외는 Sidebar 지금 메뉴의 아이콘 하나로, 대표색(`--color-nav-active-icon`)이다(2.6 · 3.1) |
| 폰 | 화면 폭 639 이하(`@media (max-width: 639px)`). 표의 「폰」 칸은 헤더에 다른 조건이 적혀 있지 않으면 이 조건이다 |
| 앱 안 | `data-platform="mobile"` 영역 안(앱 웹뷰 · 11.3). 폭과 관계없이 켜진다 |
| 터치 | 손가락 기기(`@media (pointer: coarse)`). 폭 · 앱 안과 관계없이 켜진다 |
| PC | 폰 · 앱 안 · 터치가 모두 아닐 때 — 폭 640 이상 · 앱 밖 · 마우스 기기 |
| 화면 바탕 | 페이지 바탕. 라이트는 회색, 다크는 검정이다 |
| 카드 | 화면 바탕 위의 면(`--color-bg-primary` — 라이트 흰색 · 다크 neutral-900) — Card · 리스트 카드 · 표 · 상단 바. 14절 Card 의 「패널」은 카드다 |
| 패널 | 카드와 떠 있는 패널을 함께 이르는 말. 「패널 안」은 Card · 접히는 카드(Accordion `contained`) · 모달 · 시트 · 드로어 · 팝오버 안이다 |
| 카드 안 회색 면 | 카드 안에서 테두리 없이 회색 면으로 나눈 덩어리(Card `variant="subtle"`). 14절의 「패널 안의 패널」과 같다 |
| 떠 있는 패널 | 그림자를 두고 위에 뜬 면 — 시트 · 창 · 드로어 · 팝오버 · 메뉴 · 고르기 목록 · 날짜 패널 |
| 묶음 바탕 | 카드를 품은 떠 있는 패널의 바탕(2.1) |
| 놓인 면 | 컴포넌트 바로 아래 면(화면 바탕 · 카드 · 떠 있는 패널 · 색 면). 반투명 층은 놓인 면 위에 얹혀 보인다 |
| 헤더 띠 | 표 헤더 · 카드 안 목록 제목 띠(2.1) |
| 조작 면 | 입력 필드 · 체크박스 · 칩 · 세그먼트 고른 칸의 면(2.4) |
| 상태 층 · 회색 채움 | 올림 · 고름 · 누름을 나타내는 반투명 글자색 층과, 글자색 6% 반투명 면(2.2) |
| 맞추는 선 | 줄 · 칸 안 요소의 끝을 맞추는 세로선 넷 — 왼쪽 여백 선 · 앞 칸 축 · 줄 글 시작선 · 오른쪽 여백 선(1.3) |
| 왼쪽 여백 선 | 카드 바깥 끝에서 테두리 1 + 폰 16 · PC 24 자리의 세로선(줄 면 끝에서 16 · 24). 구역 제목 · 카드 제목 · 헤더 띠 글 · note · 이름표 · 앞 칸 없는 줄의 글 · 화면 위 표 첫 칸 글이 선다(1.3) |
| 줄 글 시작선 | 앞 칸(아이콘 · 아바타 · 체크 칸) 뒤에서 줄 글이 시작하는 세로선 — 줄 면 끝에서 72(폰 16 + 44 + 12 · PC 24 + 36 + 12). 앞 칸이 있는 목록의 줄 제목 · 설명 · 아래 칸 · 줄 사이 선 왼끝이 선다(1.3) |
| size · shape | size 는 컴포넌트 크기 이름(xs ~ xl — 이름은 역할이고 값은 플랫폼이 정한다 · 1.4), shape 는 조작 컴포넌트의 모서리(`corner` · `round` · 4.3) |
| 영역 속성 | 요소에 두면 그 안의 컴포넌트 처리가 바뀌는 `data-*` 속성(11.3) |
| 알맹이 요소 | 컴포넌트가 `ref` · 나머지 HTML 속성을 넘기는 요소(11.3) |
| 슬롯 | 서비스가 React 노드(ReactNode — 요소 · 글)를 넣는 props 자리(`leading` · `trailing` · `actions` · `footer` …) |
| 품은 컴포넌트 | 컴포넌트 안에 든 다른 DS 컴포넌트(Pagination 안 Dropdown · Modal 안 Button). 설정은 `<역할>Props` 로 바꾼다(11.5) |
| 옛 이름 | 앞 패널의 토큰 · props 이름 가운데 받기는 하지만 다음 패널에서 없애는 이름. 새 코드에 쓰지 않는다(11.6) |
| mod | 단축키의 보조키 — Mac ⌘ · Windows Ctrl |

## 1. 쌓는 규칙

화면을 짤 때 가장 먼저 따르는 규칙이다. 이 절의 값으로 시작한다. 다른 값이 필요하면 1.2 표의 토큰(`--spacing-3xs` 4 · `--spacing-xs` 8 · `--spacing-sm` 12 · `--spacing-md` 16 · `--spacing-lg` 20(폰 16) · `--spacing-2xl` 32(폰 24))과 `--page-margin` · `--grid-gutter`(1.5) 가운데 하나로만 바꾼다. 표에 없는 값은 쓰지 않는다.

### 1.1 쌓는 차례

- 화면 = 헤더 줄 → 구역들 → (폰) 아래 띠.
- 구역 = 구역 제목(카드 밖 위 — SectionTitle · 목록은 List `title`) + 카드 하나 이상.
- 카드 = 줄 목록(6절), 또는 덩어리 몇 개(제목 · 값 · 양식).
- 줄 = 앞 칸 · 글 · 끝 칸(6.3).
- DS 는 파운데이션 · 컴포넌트 · 패턴 · 데이터 시각화 · 유틸리티 다섯 갈래다(11.4). 패턴은 컴포넌트 여럿으로 짠 완성 조각이다. 서비스는 가장 큰 단위부터 쓴다 — 맞는 패턴(OrgPicker)이 있으면 패턴, 없으면 컴포넌트.

### 1.2 간격

| 사이 | 토큰 | 폰 | PC |
| --- | --- | --- | --- |
| 제목 ↔ 설명 · 이름표 ↔ 입력 필드 | `--spacing-3xs` | 4 | 4 |
| 창(Modal) 제목 ↔ 설명 | Modal 이 맡는다 | 8 | 8 |
| 한 묶음 안 항목(칩 · 버튼 · 「줄마다 카드」 목록의 카드) · 구역 제목 ↔ 카드 · 묶음 이름표(FieldGroup `label`) ↔ 칸 | `--spacing-xs` | 8 | 8 |
| 같은 구역의 서로 다른 내용의 카드 ↔ 카드 | `--spacing-sm` | 12 | 12 |
| 양식 칸 ↔ 칸 · 카드 안 덩어리 ↔ 덩어리 | `--spacing-md` | 16 | 16 |
| 카드 안 여백 | Card 가 맡는다 | 16 | 24 |
| 떠 있는 패널(창 · 드로어 · 시트) 몸통 좌우 · 아래 | `--spacing-lg`(컴포넌트가 맡는다) | 16(sm 확인 모달만 20 · 9.4) | 20 |
| 화면 본문 위 · 아래(PageShell) | PageShell 이 맡는다 | 위 16 · 아래 16 | 위 16 · 아래 20 |
| 구역 ↔ 구역 | `--spacing-2xl` | 24 | 32 |
| 화면 좌우 | `--page-margin` | 16 | 24(640 ~ 1023) · 32(1024 ~ 1279) · 40(1280 이상) |

- 가까운 사이일수록 좁게 둔다. 구역 사이는 카드 사이의 두 배 이상이다.
- 세로로 쌓는 묶음은 쌓기 간격 `className="ds-stack"` 에 단계를 붙여 고른다 — `ds-stack--text` 4 · `ds-stack--item` 8 · `ds-stack--card` 12 · `ds-stack--section` 32(폰 24) · 붙이지 않으면 16. 숫자를 직접 쓰지 않는다.
- 옆으로 놓는 묶음(태그 줄 · 시각과 태그 · 버튼 몇 개)은 가로 묶음 `className="ds-row"` 다 — 사이는 붙이지 않으면 8(한 묶음 안 항목) · `ds-row--text` 4 · `ds-row--card` 12, 넘치면 다음 줄 `ds-row--wrap`, 끝 맞춤 `ds-row--between` · `ds-row--end` · `ds-row--center`. 세로는 가운데 맞춤이다.
- 카드 밖 위의 세그먼트 · 검색 필드 ↔ 카드도 8 이다.
- 떠 있는 패널 몸통 — Modal 본문은 덩어리 사이 16 이 들어 있다. BottomSheet · Drawer 본문은 쌓기 간격이 없으므로 서비스가 본문을 `ds-stack`(사이 16)으로 감싼다(9.4).
- 한 화면에만 있는 특수한 패널의 안쪽 간격은 서비스가 이 표의 단계 안에서 정한다.

### 1.3 정렬 — 맞추는 선 · 시각 보정

정렬은 두 겹이다. 먼저 요소의 끝을 맞추는 선 넷 가운데 하나에 맞추고, 시각 보정 목록에 있는 것만 목록의 값만큼 옮긴다. 목록에 없는 어긋남은 결함이다.

맞추는 선 — 카드 안 줄 면의 끝에서 잰 거리(오른쪽 여백 선만 오른쪽 끝에서 잰다):

| 선 | 맞추는 것 | 폰 | PC |
| --- | --- | --- | --- |
| 왼쪽 여백 선 | 구역 제목(SectionTitle · List `title`) · 카드 제목 · 헤더 띠 글 · 카드 아래 설명(List `note`) · 이름표 · 앞 칸 왼끝 · 앞 칸 없는 줄의 글 · 화면 위 표 첫 칸 글 | 16 | 24 |
| 앞 칸 축 | 앞 칸의 가운데 — 아바타 · 아이콘 원은 칸을 채우고, 체크 · 작은 아이콘은 이 축에 가운데를 맞춘다 | 38(16 + 44 / 2) | 42(24 + 36 / 2) |
| 줄 글 시작선 | 앞 칸이 있는 목록의 줄 제목 · 설명 · 아래 칸 · 줄 사이 선의 왼끝. 앞 칸이 하나도 없는 목록에는 이 선이 없고 글은 왼쪽 여백 선에 선다 | 72(16 + 44 + 12) | 72(24 + 36 + 12) |
| 오른쪽 여백 선 | 끝 칸 컴포넌트의 오른쪽 끝 · 제목 줄 `meta` · 줄 사이 선의 오른끝 | 16 | 24 |

- 한 카드 · 한 화면 안에서 왼쪽 여백 선과 줄 글 시작선은 하나씩이다. 구역 제목 · 카드 제목 · 헤더 띠 글 · 이름표 · note · 앞 칸 없는 줄의 글 · 화면 위 표의 첫 칸 글은 왼쪽 여백 선(카드 테두리 1 + 폰 16 · PC 24)에, 앞 칸이 있는 목록의 줄 글과 줄 사이 선은 줄 글 시작선(72)에 선다. 카드 밖 구역 제목 · note 도 카드 바깥 끝에서 테두리 1 + 16 · 24 라 같은 왼쪽 여백 선이다.
- 앞 칸이 섞인 목록도 줄 글 시작선은 하나다 — 앞 칸 없는 줄도 앞 칸 폭을 비운다(6.3). 예: 앞 칸이 모두 있는 목록 72 · 앞 칸이 하나도 없는 목록 16 · 24(왼쪽 여백 선) · 섞인 목록 72.
- 화면 위에 놓인 표(표가 곧 카드)도 같은 선이다 — 첫 칸 · 끝 칸 글은 왼쪽 · 오른쪽 여백 선(폰 16 · PC 24)에 서고, 고르기 칸은 앞 칸 자리(체크는 앞 칸 축 · 다음 칸 글은 줄 글 시작선)다. 패널 안 표(Card · 접히는 카드 · 모달 · 시트 · 드로어 · 팝오버 안)는 패널 여백 안에 놓이고, 바탕 없이 둘레 테두리 1(`--tone-gray-border`) · 불투명 헤더 줄(`--color-bg-table-head`)을 가진다. 패널 안 표의 첫 칸 · 끝 칸 글은 표 테두리 안쪽에서 폰 16 · PC 24 라 패널의 왼쪽 여백 선을 따르지 않는다(9.3).
- 한 줄 칸(버튼 · 입력 필드 · 칩 · 탭) 안의 아이콘과 글은 칸 높이의 가운데다. 리스트 줄의 세로 맞춤은 6.3.
- 누르는 면은 선 밖으로 넓힌다(터치에서 44 · 1.4) — 아이콘 버튼 · 체크 줄 · 헤더 바 버튼은 보이는 글과 박스를 선에 맞추고 누르는 면만 양옆으로 넓힌다. 넓힌 면은 옆 컴포넌트와 겹치지 않는다. 글자 버튼(Button `variant="text"`)는 터치 · 앱 안에서 박스 자체가 최소 44 × 44 이고 글은 박스 가운데에 서므로, 글 폭이 44 보다 좁으면 글은 선에서 (44 − 글 폭) / 2 안쪽에 선다.
- 가로 줄에 나란히 놓는 칸 · 버튼은 같은 size 로 둔다. PC 와 앱 안에서는 높이와 아래 끝이 맞는다(이름표가 있는 칸과 없는 버튼이 섞여도). 터치(앱 밖)에서는 입력 필드만 한 단 커지므로(1.4) 같은 size 의 버튼보다 sm 4 · md 8 · lg 12 높다(xl 은 둘 다 56).
- 칩은 같은 이름에서 한 단 낮으므로 버튼 · 칸과 한 줄에 둘 때는 칩 md(PC 32 · 앱 안 36)를 버튼 · 칸 sm(PC 32 · 앱 안 36)과 짝짓는다.
- 숫자는 오른쪽 정렬 · 자릿수 폭 고정(`font-variant-numeric: tabular-nums`), 글은 왼쪽이다. 가운데 정렬은 빈 화면(EmptyState) · 폰 창(Modal)의 제목 · 설명 · 폰 짧은 확인 모달(Modal `size="sm"`) 본문 · 화면 아래 문구(PageShell `footer`) · 폰 창 아래 메모(Modal `note`)에만 쓴다.
- 1px 선은 정수 자리에 둔다 — 짝수 폭 칸의 가운데 선은 가운데 오른쪽 1px 를 칠한다(폭 18 셰브런 칸이면 왼쪽에서 9 ~ 10).

시각 보정 목록 — 여기 적힌 것만 선에서 벗어난다:

| 무엇 | 어느 쪽으로 · 얼마나 |
| --- | --- |
| 셰브런(ListItem `chevron` · 끝 칸 셰브런) | 뾰족한 끝을 오른쪽 여백 선보다 2 왼쪽(안쪽)에 |
| 글 안의 바깥 링크 아이콘(Link `external`) | 글 기준선보다 0.1em 아래 |
| 직접 그리는 원 | DS 컴포넌트에는 보정 값이 없다 — Radio · Avatar · 상태 점 · 아이콘 세트는 칸 크기 그대로 그린다. 서비스가 원을 직접 그릴 때도 같은 칸의 네모와 같은 크기로 두고, 보정이 필요하면 이 표에 값을 먼저 적는다 |
| 원 안의 세모(재생 · 펼침) | 세모를 꼭짓점 쪽으로 세모 폭의 1/6 옮겨 무게 중심을 원 가운데에 둔다(폭 12 → 2) |

- 새 보정은 이 목록에 올린 뒤에 쓴다.

### 1.4 크기 · 정수 픽셀

크기 표는 하나다. 이름이 같으면 컴포넌트가 달라도 높이 · 글자가 같다(Chip 은 한 단 낮고, 터치에서는 입력 필드만 한 단 크다 · 아래).

| size | 높이 앱 안 | 높이 PC | 글자 / 줄 높이 앱 안 · 폰 | 글자 / 줄 높이 PC | 쓰는 곳 |
| --- | --- | --- | --- | --- | --- |
| xs | Chip 28 | Chip 24 | 12 / 16 | 12 / 16 | 좁은 칸 안 칩(달력 빠른 선택 · 표 칸 안 고른 값) — xs 는 Chip 만 받는다 |
| sm | 36 | 32 | 14 / 20 | 14 / 20 | 표 · 필터 줄 · 툴바 · 줄마다 붙는 보조 동작 · 양식 안 짧은 고르기 |
| md(기본) | 44 | 36 | 15 / 22 | 14 / 20 | 양식 칸 · 모달 · 시트 · 헤더 · 화면을 나누는 탭 |
| lg | 52 | 40 | 16 / 24 | 16 / 24 | 한 화면의 주 행동 · 칸이 한두 개인 입력 |
| xl | 56 | 48 | 16 / 24 | 16 / 24 | 칸 하나 · 버튼 하나가 화면의 주인 곳(로그인 · 가입) |

- 「높이 앱 안」은 앱 안이면 폭과 관계없이 쓰는 값이다. 「글자 / 줄 높이 앱 안 · 폰」은 앱 안이면서 폭 639 이하일 때의 값이다.
- 폭 639 이하라도 앱 밖이면 높이는 PC 값이고, 글자는 xs 12 / 16 · sm · md 14 / 20 · lg · xl 15 / 22 다(글자 토큰 `--font-size-md` 가 폭 639 이하에서 15 로 한 단 작아진다).
- 터치(앱 밖)에서는 입력 필드만 한 단 크다 — 입력 필드 sm 36 · md 44 · lg 52 · xl 56. 버튼은 xl 만 56(입력 필드 xl 과 같은 높이)이고 sm · md · lg 는 PC 값이다. IconButton md 는 44 다.
- 입력 필드 값 글자와 리스트 줄 제목은 이 표의 글자 칸을 따르지 않는다 — 입력 값 글자는 앱 안 · 터치에서 size 와 관계없이 16(lg · xl 은 PC 도 16), 리스트 줄 제목은 앱 안 · 폰에서 16 / 24 다(1.5 · 6.2).
- 입력 필드는 TextField · Dropdown · DatePicker · TimePicker · FileField 다.
- 한 줄에 놓이는 칸 · 버튼은 같은 size 이고, 칩은 한 단 위 이름이다(1.3). 한 양식 안에서는 크기를 섞지 않는다. 화면 기획에는 「버튼 md」처럼 크기 이름만 적는다.
- Chip 은 같은 이름에서 한 단 낮다 — xs 24 · sm 28 · md 32, 앱 안 28 · 32 · 36.
- 표에 들지 않는 크기: 표시 컴포넌트(Tag · Status · CountBadge · Avatar)은 제 크기 단계를 갖는다. Accordion 헤더는 md 48 · lg 56 이다. Switch 는 한 크기(앱 밖 44×26 · 앱 안 52×30)다. OtpField 칸은 52 고정이다. 폰 아래 행동 줄 버튼(52)와 떠 있는 바로 가기는 정해진 크기라 `size` 를 주지 않는다.
- 터치(`pointer: coarse`)에서 보이는 크기가 44 보다 작은 누르는 컴포넌트는 누르는 면만 44 로 넓힌다. 붙어 놓이는 것(페이지 번호 · 경로 칸 · 그림 점 · 탭 · 칩 ✕ · 입력 지우기 · 증감 버튼)은 위아래만 넓힌다.
- 아이콘 크기 — 버튼 안은 sm 14 · md 16 · lg · xl 18, 칩 안은 xs · sm 14 · md 16 이다. 아이콘만 있는 버튼(IconButton · Button `iconPosition="only"`)는 sm 16 · 그 밖 20 이다. 입력 필드 안은 size 와 관계없이 16 이다. 아이콘 ↔ 글은 버튼 6 · 입력 필드 8 이다. 메뉴 아이콘은 16 · 글과의 사이 8 이다. 목록 앞 칸의 그림은 원 지름의 절반이다.

크기 정하기 — 조작 컴포넌트의 높이는 고정이고, 패널의 폭 · 높이는 열려 있다:

- 조작 컴포넌트(칸 · 버튼 · 탭 · 칩)의 높이 · 글자는 `size` 단계로만 바꾼다. xl 위 단계는 없다.
- 창 · 드로어 · 시트 · 팝오버 · 카드 · 버튼 묶음의 폭 · 높이는 `width` · `height`(숫자는 px · 글은 CSS 길이) · `maxHeight` 로 준다. 기본은 size 단계다 — 창 sm 400 · md 560 · lg 800 · xl 960, 드로어 sm 400 · md 560 · lg 800. 넘치는 내용은 패널 안 본문이 스크롤한다.
- 폰(639 이하)에서 모달 · 시트는 `width` 를 무시하고 화면 폭에 맞춘다(창은 sm 280 · 그 밖 400 까지). 큰 모달도 전체 화면 꼴로 바꾸지 않는다 — 화면을 채울 내용은 BottomSheet `height="full"` 이다.
- 입력 필드 · 목록 · 표 · 카드는 놓인 칸을 채운다. 버튼 · 탭 · 묶음은 내용 폭이고, 채우려면 `fullWidth` 나 `width`, 묶음 안 한 칸만 남는 폭을 채우려면 그 칸에 `grow`(ButtonGroup 은 칸 Button `grow` · Tabs 는 `items[].grow`)다. `fullWidth` · `width` 를 준 ButtonGroup · Tabs 에 grow 칸이 없으면 칸들이 폭을 똑같이 나눈다(ButtonGroup 의 아이콘만 있는 칸은 정사각 제 폭).
- 크기를 `className` · `style` 로 주지 않는다. 창 · 드로어 · 시트의 폭도 `width` 로 준다.

| 컴포넌트 | size 단계(기본) | 폭 · 높이 props | 놓인 칸을 채우나 |
| --- | --- | --- | --- |
| Button | sm · md · lg · xl(md) | `fullWidth` · `grow` | 아니오(내용 폭) |
| IconButton | sm · md(md) | — | 아니오(정사각) |
| ButtonGroup | — | `fullWidth` · `width` | 아니오(내용 폭) |
| Tabs | sm · md · lg(md) | `fullWidth` · `width` · `items[].grow` | 아니오(내용 폭) |
| TextField | sm · md · lg · xl(md) | `height`(`multiline` 일 때) | 예 |
| Dropdown · DatePicker · TimePicker | sm · md · lg · xl(md) | — | 예(DatePicker · TimePicker `opener="button"` · `opener="text"` 는 내용 폭) |
| FileField | sm · md · lg(md) | `height`(`variant="drop"` 일 때) | 예 |
| Chip | xs · sm · md(sm) | — | 아니오 |
| Tag · Status | sm · md(md) | — | 아니오 |
| List · ListItem | 없음 — 줄 높이는 안에 든 것이 정한다(6.2) | — | 예 |
| OrgPicker | 없음 — 검색 필드는 기본 높이 · 줄 높이는 목록 값 | — | 예 |
| Accordion · Stat | md · lg(md) | — | 예 |
| EmptyState · Pagination · Progress · Timeline | sm · md(Pagination sm · 그 밖 md) | — | 예 |
| Spinner · Loading | sm · md · lg(md) | — | 아니오 |
| Modal | sm · md · lg · xl(sm) | `width` · `height` · `maxHeight` | 화면 가운데 |
| Drawer | sm · md · lg(md) | `width` | 화면 오른쪽(폰은 BottomSheet) |
| BottomSheet | — | `height`(fit · full · 숫자 · 글) · `width` · `wide` | 폰 아래 · 640 이상 가운데 모달 |
| Popover | — | `width` · `maxHeight` | 내용 폭 |
| Card | — | `width` · `height` | 예 |
| Gallery | `ratio` 1:1 · 4:3 · 16:9 · 3:4(1:1) | — | 예(높이 = 비율) |

정수 픽셀 — 자리 · 크기는 정수 px 로 둔다:

- 크기 · 간격 · 아이콘 · 줄 높이 · 폭 값은 짝수다. 글자 크기 · 모서리 · 흐림 반경은 뺀다.
- 가운데 맞춤은 칸과 내용의 차이가 짝수가 되게 고른다(짝수 칸에 짝수 내용).
- 가운데는 flex · grid(`place-items: center`)로 둔다. 이동 · 확대 효과(transform) 안에 소수를 두지 않는다 — `translate(-50%)` 는 크기가 정해진 짝수 박스에만 쓰고, 글을 따라 크기가 바뀌는 칸은 `round(-50%, 1px)` 로 감싼다.
- 테두리 · 링 굵기는 정수 px 다. 1px 선은 정수 자리에 둔다(1.3).
- 예외는 배율을 보고 넣은 0.5px(버튼 누름 · 라디오 점 둘레)와 퍼센트 자리에 긋는 1px 눈금선(차트 — 선 가운데 ± 0.5px)뿐이고, 그 자리에 까닭을 주석으로 단다.

### 1.5 폰과 PC · 넓은 화면 · 놓인 곳

- 값이 폰과 PC 에서 다르면 두 칸으로 적는다. PC 는 사무용이라 폰보다 촘촘하다.
- 같은 컴포넌트를 쓰고, 폰과 PC 의 차이는 컴포넌트가 맡는다. 차이는 세 조건(용어 「폰」 · 「앱 안」 · 「터치」)으로 켜지고, 조건마다 바뀌는 것이 다르다:

| 조건 | 바뀌는 것 |
| --- | --- |
| 폰(폭 639 이하) | 폰 모양 동작(아래 띠 · 가운데 모달 · 뒤로 · 모달 · 시트 · 드로어 · 날짜 패널 꼴 — `ViewportContext` 로 강제할 수 있다) · 리스트 줄 값(6.2)과 리스트 줄 제목 16 / 24 · 카드 여백 16 · 간격 토큰(`--spacing-lg` 16 · `--spacing-xl` 20 · `--spacing-2xl` 24) · 화면 좌우 16 · 글자 토큰 한 단 작음(`--font-size-md` 15 · `--font-size-lg` 16) |
| 앱 안(`data-platform="mobile"` · 11.3) | 조작 컴포넌트 높이(1.4 「높이 앱 안」 — 버튼 · 입력 필드 · 칩 · 탭 · IconButton · Switch) · 글자 버튼 박스 44 × 44 · 입력 값 글자 16 · 리스트 줄 제목 16 / 24 · 리스트 줄 설명 14 / 20. md 이상 글자(1.4 「글자 / 줄 높이 앱 안 · 폰」)는 폭 639 이하일 때만 바뀐다 |
| 터치(`pointer: coarse`) | 누르는 면 44(1.4) · 입력 필드 한 단 큼 · 입력 값 글자 16 · IconButton md 44 · 버튼 xl 56 · 글자 버튼 박스 44 × 44 · 올림 없음 |

| 무엇 | 폰 | PC(넓은 화면) |
| --- | --- | --- |
| 상단 바 | PageHeader(639 이하) | AppHeader(높이 56) |
| 화면 사이 이동 | TabBar · 메뉴가 많으면 ≡ 로 여는 Sidebar 드로어 | Sidebar(1024 이상) |
| 크기 | size md 44(앱 안 · 입력 필드는 터치에서도 · 1.4) | size md 36 |
| 입력 값 글자 · 리스트 줄 제목 | 입력 값 16(앱 안 · 터치) · 리스트 줄 제목 16 / 24(앱 안 · 폰) | 14(입력 필드 lg · xl 값 글자는 16) |
| 주 행동 | 화면 아래 띠(BottomBar) · 52 알약 | 본문 끝 오른쪽 버튼 줄 |
| 확인 모달(Modal) | sm 280 · 그 밖 400 · 글 가운데 | sm 400 · md 560 · lg 800 · xl 960 · 글 왼쪽 |
| BottomSheet | 아래에서 올라옴 · 쓸어 닫기 | 640 이상은 가운데 모달 |
| Drawer | BottomSheet 로 뜸 | 오른쪽 패널 |
| DatePicker · TimePicker | 가운데 모달 | 칸 아래 팝업 |
| 올림(hover) | 없음(터치) | 마우스 기기에서만 |
| 누르는 면 | 44 이상(터치 · 1.4) | 보이는 크기 |

- 폭 640 ~ 1023 은 화면 사이 이동만 폰 칸(TabBar)을 따르고, 폭으로 나뉘는 나머지 줄(상단 바 · 주 행동 · 확인 모달 · BottomSheet · Drawer · DatePicker · TimePicker)은 PC 칸을 따른다. 크기 · 입력 값 글자 · 올림 · 누르는 면 줄은 폭이 아니라 괄호의 조건을 따른다.

넓은 화면 — 본문은 가운데 단이다. 창이 상한보다 좁으면 화면 여백을 뺀 폭을 다 쓰고, 넓으면 상한에서 멈춰 가운데에 둔다(사이드바가 있으면 오른쪽 칸 안에서). 본문 아래 문구와 넓은 화면 아래 행동 줄도 같은 폭이다. 양식은 칸마다 폭을 줄이지 않고 단 폭을 정한다.

| 화면 종류 | 본문 단 상한 | PageShell |
| --- | --- | --- |
| 양식 · 읽는 글 | 600 | 기본 |
| 목록 · 표 | 1200 | `wide="table"` |
| 대시보드 · 여러 칸 화면 | 1440 — 그 안에서 칸을 나눔 | `wide="dashboard"` |

- `wide` 에 숫자(px)를 주면 그 폭이 상한이고, 값 없이 `wide` 만 쓰면(`wide={true}`) 대시보드(1440)다.
- 대시보드 칸 나누기는 격자 토큰을 쓴다: 카드 3단 `display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: var(--grid-gutter)` · 왼쪽 고정 칸 + 목록 `grid-template-columns: 320px minmax(0, 1fr)`. DS 는 대시보드 단 수를 폭마다 정하지 않는다 — 1023 이하의 단 수는 서비스가 `@media` 로 정하고, 기준은 격자 토큰 `--grid-columns`(폰 4 · 640 ~ 1023 8 · 1024 이상 12 — 10.1)다.

놓인 곳이 모양을 정한다 — 같은 컴포넌트라도 카드 안 · 떠 있는 패널 안 · 양식 안에서 면 모양과 색이 달라진다(2.1 · 3.3). 컴포넌트가 놓인 면을 스스로 알아 맞추므로 서비스가 따로 고르지 않는다.

## 2. 면 · 색

### 2.1 면

| 무엇 | 토큰 | 라이트 | 다크 |
| --- | --- | --- | --- |
| 화면 바탕 — 페이지 · 아래 띠 | `--color-bg-secondary` | 회색(gray-300) | 검정. 앱과 웹이 같다 |
| 카드 — Card · 리스트 카드 · 화면 위 표 · 상단 바 | `--color-bg-primary` | 흰색. 테두리 · 그림자 없음 | 검정보다 한 단 밝은 면(n900). 테두리 · 그림자 없음 |
| 카드 안 회색 면 — Card `variant="subtle"` · CodeBlock · 카드 안 Accordion contained | `--color-bg-subtle` | gray-100 | n800 |
| 떠 있는 패널 — 시트 · 창 · 드로어 · 팝오버 · 메뉴 · 고르기 목록 · 날짜 패널 | `--color-bg-elevated` | 흰색 + 그림자 | 카드보다 한 단 밝은 면(n800) + 그림자 |
| 떠 있는 패널의 가장자리 선 | — | 없음 | 안쪽 가장자리에 흰색 8% 선 1px(`--shadow-lg` · `--shadow-xl` 안) |
| 카드를 품은 떠 있는 패널 | `--color-bg-grouped` | 패널 바탕 = 화면 바탕 회색 · 안의 카드 = 흰색 | 패널 바탕 = 카드 면 · 안의 카드 = 한 단 밝은 면 |
| 헤더 줄 — AppHeader · PageHeader | `--color-bg-primary` | 카드 면 · 내용이 밑으로 지나가면 아래 선 + 그림자(폰은 그림자만 — 10.2) | 카드 면 · 내용이 밑으로 지나가면 아래 선 + 그림자 |
| 아래 띠(폰) — BottomBar | `--color-bg-secondary` | 화면 바탕색 + 위쪽 흐림 16 | 화면 바탕색 + 위쪽 흐림 16 |
| 헤더 띠 — 표 헤더 · 목록 헤더 띠 | `--color-bg-table-head` | 화면 바탕보다 한 단 진한 회색(gray-400) | 카드보다 두 단 밝은 면(n700) |
| 뒤집힌 면 — 토스트 · 툴팁 · 값 풍선 | `--color-bg-inverse` | gray-950 92% | n700 96% |

- 카드는 테두리 · 그림자 없이 화면 바탕과의 밝기 차이로 구분한다. 그림자는 떠 있는 패널 · 토스트 · 떠 있는 버튼과 트랙 안 칸(2.4)에만 쓴다.
- 카드를 품은 떠 있는 패널(Card(`subtle` 아님) · 리스트 카드(List `card` · `cards`) · 접히는 카드(Accordion contained)를 안에 둔 시트 · 창 · 드로어 · 팝오버)은 컴포넌트가 바탕을 묶음 바탕으로 바꾼다. 글 · 양식 · 표만 담은 패널은 그대로다. 끄거나 늘 켜려면 Modal · BottomSheet · Drawer · Popover 의 `grouped`(안 주면 자동 · false 패널 면 그대로 · true 늘 묶음 바탕)를 쓴다. 그 안의 카드 · 줄 · 헤더 띠는 안의 카드 면이 기준이다.
- 붙은 폰 상단 바(PageHeader)는 불투명이다. 뒤가 비치는 서리 유리는 `blur` 를 줄 때만이다. 넓은 화면 PageHeader 는 바가 아니라 본문 맨 위 제목 덩어리라 붙지 않는다(10.2).
- 아래 띠는 떠 있는 패널 안에 두면 그 패널의 면 색이다. 시트 · 창 · 드로어의 아래 버튼 줄은 제 면이 없다.
- 리스트 줄(ListItem · Accordion contained)의 면은 놓인 면이다.
- 화면 위에 놓인 표는 카드다(투명 테두리 1px · 놓인 면 바탕 · 모서리 `--radius-xl`). 패널(Card · 접히는 카드 · 모달 · 시트 · 드로어 · 팝오버) 안에 놓인 표는 바탕이 없어 놓인 면이 그대로 보이고, 둘레에 테두리 1px(`--tone-gray-border` — 패널 안이므로 나눔 선 값, 라이트 글자색 7% · 다크 10%)와 카드와 같은 모서리(`--radius-xl`)를 둔다. 패널 여백 안에서 다른 내용과 같은 선에 놓이고, `surface="none"` 도 패널 안에서는 같은 꼴이다(9.3).
- 헤더 띠(표 헤더 줄 · 목록 헤더 띠)는 놓인 곳과 관계없이 불투명 `--color-bg-table-head` 다 — 패널 안 표의 헤더 줄도 같다.
- 떠 있는 패널(모달 · 시트 · 드로어 · 팝오버) 안에서는 카드 안 회색 면(Card `subtle` · CodeBlock)이 회색 채움(2.2)이 된다. 서비스가 그 자리에 만든 면도 같다.

### 2.2 얹는 것 — 상태 층 · 채움 · 선

위에 얹는 것(상태 · 채움 · 선)은 글자색의 투명도라 놓인 면 어디서나 같은 세기로 진해진다. 글을 담는 면은 불투명이다. 예외는 셋이다 — 뒤집힌 면(토스트 · 툴팁 · 값 풍선 — 라이트 gray-950 92% · 다크 n700 96%), 다크의 옅은 색 면(Tag · Banner — 그 색 400 의 24% · amber 28% · 2.5), 서리 유리 바(PageHeader `blur` — `--color-bg-blur` 카드 면 82%).

| 무엇 | 토큰 | 라이트 | 다크 | 쓰는 곳 |
| --- | --- | --- | --- | --- |
| 올림 · 고름 · 고른 줄에 올림 · 누름 | `--color-surface-hover` · `-selected` · `-selected-hover` · `-pressed` | 글자색 5 · 8 · 10 · 12% | 글자색 5 · 8 · 10 · 12% | 3.1 |
| 회색 채움 | `--color-fill` · `--color-fill-screen` | 글자색 6% | 글자색 6% · 검정 화면 바로 위 12% | 세그먼트 트랙 · 회색 태그 · 읽기 전용 칸 · 꺼진 칸 · 진행 바 바탕 · 아이콘 원 |
| 나눔 선 | `--color-border` | 글자색 7% | 글자색 10% | 헤더 줄 · 아래 띠 · 카드 헤더 아래 · 떠 있는 패널 안 나눔 |
| 줄 사이 선 | `--color-border-row` | 글자색 11% | 글자색 28% | 리스트 줄 사이 · 헤더 띠 아래 · Accordion 항목 사이 · 트리 선 · 목록 · Sidebar 단계 세로선 |
| 입력 필드 테두리 | `--color-border-field` | 글자색 15% | 글자색 36% | 켜진 입력 필드(TextField · Dropdown · DatePicker · TimePicker 칸) — 올림은 경계 선 + 글자색 28% |
| 회색 테두리(경계 선) | `--color-border-strong` | 글자색 19% | 글자색 44% | 칩 · 테두리 버튼 · 고르기 묶음(CheckboxGroup · RadioGroup)과 Sidebar 하위 줄의 가로선 · Timeline 세로선 · 꺼진 Switch 트랙 · 시트 핸들 · Slider 핸들 경계 선 |
| 고르기 테두리 | `--color-border-choice` | 글자색 41% | 글자색 44% | 체크박스 · 라디오 |
| 화면 바탕에 바로 그리는 선 | `--tone-gray-border` | 글자색 7%(나눔 선) | 글자색 15% · 카드 · 떠 있는 패널 안은 나눔 선 10% | 표 선 · 탭 밑줄 · 정의 리스트 줄 · 단계 연결선 · 글자 버튼 밑줄 · 꺼진 밑줄형 칸 · 파일 리스트 줄 · 상단 바 들림 선 · 헤더 펼침 패널 선 |

- 다크 검정 화면 바로 위에 그리는 선은 검정 위에서만 투명도를 올려 카드 위와 같은 세기로 보이게 한다(화면 바탕 위 선 15%). 회색 테두리는 검정 위와 카드 위가 같은 세기라 한 값이다.
- 반투명이 맞지 않는 곳(사진 · 색 바탕 위)은 그 컴포넌트를 감싼 요소에 `data-fill="solid"` 를 둔다. 회색 채움이 불투명 회색(`--color-bg-tertiary`)이 된다.
- 서비스가 만든 채움은 `--color-fill`(카드 · 떠 있는 패널 위) · `--color-fill-screen`(화면 바탕 위)을 쓴다.
- 반투명 선이 만나는 자리는 겹쳐 그리지 않는다. 붙은 버튼(ButtonGroup) 사이 선은 1px 하나다.

### 2.3 글자색

| 글자 | 토큰 | 라이트 | 다크 |
| --- | --- | --- | --- |
| 본문 · 제목 | `--color-text-primary` | gray-950 | n100 |
| 보조 글 — 흰 면(카드 · 바 · 떠 있는 패널) 위 | `--color-text-secondary` | gray-700 | n300 |
| 보조 글 — 회색 면 · 고른 줄 · 지금 메뉴 위 | `--color-text-secondary-strong` | gray-800 | n300 |
| 헤더 띠 위 보조 글 · 입력 필드 이름표 · 읽기 전용 칸 글자 | `--color-text-strong-muted` | gray-900 | n200 |
| 흐린 글 · 다른 달 날 | `--color-text-tertiary` | gray-700 | n400 |
| 입력 필드 자리 글 | `--color-text-placeholder` | gray-700 | n300 |
| 꺼진 글 | `--color-text-disabled` | gray-500 | n600 |
| 채움 위 글자 | `--color-text-inverse` | 흰색 | 흰색 |
| 링크 · 대표색 글자 | `--color-action-primary-strong` | blue-600 | blue-300 |

- 보조 글은 놓인 면이 정한다 — 라이트에서 흰 면 위와 회색 면(화면 바탕 · 카드 안 회색 면 · 코드 박스 · 묶음 바탕) 위가 한 단계 다르고 회색 면 위가 진하다. 다크는 한 가지다. 컴포넌트는 스스로 고르고, 서비스가 만든 글도 같은 규칙을 따른다.
- 화면 바탕 위에 놓이는 글(목록 제목 · 경로 · 도움말 · 바닥 글)은 보조 글 이상이다.
- 헤더 띠 위 제목 글은 `--color-text-primary` 그대로다.

### 2.4 조작 면 · 트랙 안 칸 · 유리

- 카드 · 떠 있는 패널 위 조작 면(입력 필드 · 체크박스 · 라디오 · 칩)은 `--color-bg-input` 이다 — 라이트는 흰 면 + 회색 테두리, 다크는 놓인 면 + 회색 채움(카드 위 6% · 화면 바탕 위 12%)이다. 세그먼트 고른 칸은 아래 표의 `--color-bg-thumb` 다.
- outline 버튼 면은 칠하지 않는다. 어디서나 놓인 면이 비친다.
- 트랙 안에서 떠 보이는 칸(세그먼트 고른 칸 · TabBar 캡슐 고른 칸 · Switch 핸들)은 선 없이 면 밝기로 띄운다. Slider 핸들만 1px 경계 선(`--color-border-strong`)을 둔다.

| 무엇 | 라이트 | 다크 |
| --- | --- | --- |
| 세그먼트 고른 칸 | 흰색(`--color-bg-thumb`) + `--shadow-thumb` | 글자색 12% · 그림자 없음 |
| TabBar 캡슐 고른 칸 | `--color-bg-bar-thumb`(글자색 8% · 고름 층과 같은 값) · 그림자 없음 | 글자색 12% · 그림자 없음 |
| 세그먼트 칸 사이 | 고르지 않은 칸 사이에 1px 구분선(`--color-border-segment` · 글자색 16%) — 첫 칸 앞 · 고른 칸 양옆은 없음 | 같음 |
| Switch 핸들 | 흰색 + `--shadow-thumb` | 흰색 · 그림자 없음 |
| Slider 핸들 | 흰색 + `--shadow-thumb` + 1px 경계 선 | 흰색 + 1px 경계 선 · 그림자 없음 |

- 서비스가 같은 꼴을 그릴 때도 이 표의 면 토큰(`--color-bg-thumb` · `--color-bg-bar-thumb` · `--color-border-segment` · `--shadow-thumb`)을 쓴다.
- 유리는 한 가지다(`className="is-glass"`). 조절은 `--glass-color`(유리 색)와 `--glass-k`(진하기 — 기본 1 · 뒤로 글이 지나가는 떠 있는 바는 2.2 · TabBar capsule 이 이 값) 둘뿐이다. 유리 위 글자는 라이트 검정 · 다크 흰색이다.

### 2.5 팔레트 · tone · 색 짝

팔레트:

- 색 줄마다 11단계(50 ~ 950)다. 단계를 더하지 않고, 필요하면 쓰지 않는 단계를 바꿔 넣는다. 반 단계는 없다.
- 회색 줄은 둘이다: `gray` 는 라이트의 면 · 글자 · 테두리, `neutral` 은 다크의 면 · 글자 · 테두리다.
- 색 토큰은 투명도로 만드는 것 말고는 늘리지 않는다. 뜻과 값이 모두 같은 이름은 하나로 합친다 — 값만 같고 뜻이 다르면 따로 둔다(2.7).
- 옅은 색 면(배너 · 태그)은 라이트에서 색마다 정한 팔레트의 옅은 단계(불투명), 다크에서 그 색 400 의 24%(amber 28% · 투명)다. gray 는 두 테마 모두 불투명(라이트 gray-200 · 다크 n800)이다.

tone — 컴포넌트 하나의 색은 `tone` props 하나로 고른다. 값은 `Tone` 형 15 이름이다.

| 갈래 | 이름 | 뜻 |
| --- | --- | --- |
| 역할 | `primary` | 대표색 채움 묶음 |
| 역할 | `secondary` | 대표색 옅은 면 묶음(채움 자리도 옅은 면) |
| 역할 | `neutral` | 무채색(= gray) |
| 역할 | `success` · `warning` · `error` · `info` | 완료 초록 · 경고 노랑 · 오류 빨강 · 안내 파랑 |
| 팔레트 | `blue` · `green` · `red` · `amber` · `purple` · `pink` · `teal` · `gray` | 분류 색(뜻 없음) |

- 뜻이 있는 상태(완료 · 경고 · 오류 · 안내)는 역할 이름, 뜻 없는 분류(부서 · 종류)는 팔레트 이름으로 고른다. 아이콘 · 읽어 주는 글은 역할 넷에만 붙는다(Banner · Toast · EmptyState).
- 값에 따라 색이 정해지는 표시(재직 · 휴직)는 서비스가 표(`Record<string, Tone>`)를 만들고 `statusTone(표, 값, fallback = "gray")` 로 tone 을 얻는다.
- tone 은 보이는 것의 색(상태 · 분류 · 강조)이다. 고른 상태의 색은 tone 으로 고르지 않는다 — 켜고 끄는 표시와 조작 중인 표시(입력 필드 포커스 선 · OtpField 입력 대기 칸)는 대표색(`--color-action-primary`) 하나이고, 여럿 가운데 하나를 고른 면은 무채색이다(2.7).

색 짝 — 서비스가 고르는 것은 색 이름이고, 라이트 · 다크 단계는 DS 가 정한다. 값을 가진 짝은 팔레트 이름 여덟 × 쓰임 넷이다.

| 쓰임 | 토큰 | 라이트 | 다크 | 쓰는 곳 |
| --- | --- | --- | --- | --- |
| 옅은 면 | `--tone-<이름>-soft` | 50(green · amber 100 · gray 200) | 400 의 24%(amber 28% · gray 는 불투명 n800) | Tag · Banner · Timeline 아이콘 원 |
| 색 글자 | `--tone-<이름>-text` | 700(blue 600 · amber · gray 800) | 300(gray n200) | Tag · Status 글 · Banner 아이콘 · Stat 증감 |
| 테두리 | `--tone-<이름>-border` | 200(gray 는 화면 바탕 위 선 · 2.2) | 400 의 46%(amber 48%) | Banner 테두리 |
| 점 | `--tone-<이름>-dot` | 500(purple · gray 600 · pink 700) | 400 | Status 점 · Timeline · 진행 바 · Sidebar 최근 줄 점 |

- gray 짝의 Tag 면은 회색 채움(2.2)이다.
- 쓰임 밖 이름: `--tone-warning-dot`(경고 점 · 두 테마 같은 값) · `--tone-warning-icon` · `--tone-warning-icon-fill`(주의 아이콘 선 · 채움) · `--tone-error-fill`(흰 글자를 얹는 빨강 채움 — 알림 배지 · 오류 단계 점) · `--tone-success-dot-inverse` · `--tone-error-dot-inverse`(토스트 아이콘).
- 상태 톤 = 색 톤 — 주의 = 노랑(amber) · 성공 = 초록 · 오류 = 빨강 · 안내 = 파랑이고 면 · 테두리 · 글자가 그 색 짝과 같은 값이다. 역할 이름은 값을 따로 두지 않는다 — primary · secondary 는 대표색 묶음(2.6), neutral 은 gray 짝, 나머지 넷은 아래 표를 가리킨다. 서비스가 대표색을 바꾸면 primary · secondary 가 따라온다.

| 역할 | 색 글자 | 옅은 면 · 테두리 | 점 |
| --- | --- | --- | --- |
| success | `--tone-green-text` | `--tone-green-soft` · `--tone-green-border` | `--color-success` |
| warning | `--tone-amber-text` | `--tone-amber-soft` · `--tone-amber-border` | `--tone-warning-dot` |
| error | `--tone-red-text` | `--tone-red-soft` · `--tone-red-border` | `--color-error` |
| info | `--tone-blue-text` | `--tone-blue-soft` · `--tone-blue-border` | `--tone-blue-dot` |

- 노랑(amber) 줄은 주황빛을 뺀 노랑이다. 진한 채움(500 · 600 — 점 · 진행 바 · 차트)은 주황빛 그대로다.
- 주의 아이콘(Banner)은 라이트에서 노랑 400 으로 채운 세모 + 900 선 · 느낌표다. 다크는 채움 없이 300 선이다. 다른 상태 아이콘은 선 그대로다.
- 점과 진한 상태 표시(입력 필드 오류 테두리 · 위험 버튼 올림)는 `--color-success` · `--color-error` 다(라이트 green-700 · red-600 · 다크 400).
- 노랑 점만으로 상태를 알리지 않는다 — 상태 글(Status 글자)이나 아이콘을 함께 둔다.
- 서비스가 직접 그리는 요소는 분류 색이면 `--tone-<팔레트 이름>-<쓰임>`, 뜻이 있는 상태면 위 표의 토큰을 쓴다.

### 2.6 대표색 — 묶음 · 공개 별칭 · 바꾸기

대표색은 두 묶음이다. secondary 는 새 색이 아니라 대표색의 옅은 면이다.

| 묶음 | 쓰임 | 토큰 | 라이트(기본 파랑) | 다크 |
| --- | --- | --- | --- | --- |
| primary | 채움 — primary 버튼 · 고른 날 · 체크 · 스위치 | `--color-action-primary` | blue-500 | blue-500 |
| primary | 채움 올림 덮개 | `--color-solid-hover` | 검정 21% | 검정 21% |
| primary | 색 글자 · 링크 | `--color-action-primary-strong` | blue-600 | blue-300 |
| primary | 포커스 테두리 · 링 | `--color-border-focus` | blue-600 | blue-400 |
| primary | 지금 메뉴 아이콘 | `--color-nav-active-icon` | blue-500 | blue-300 |
| secondary | 옅은 면 — secondary 버튼 · Pagination secondary | `--color-action-primary-light` | blue-50 | 대표색 12% |
| secondary | 옅은 테두리 | `--color-action-primary-border` | blue-100 | 대표색 16% |
| — | 대표색 그라데이션(Sidebar 서비스 표) | `--gradient-primary` | #4da0ff(단계 밖 고정 색 `--color-fixed-brand-1`) → blue-500 → blue-600 | 라이트와 같음 |

- 상태색(Tag `tone="blue"` · Banner `tone="info"`)은 대표색을 따르지 않는다.

공개 별칭 — 컴포넌트가 쓰는 색 가운데 서비스가 다시 정해도 되는 자리다. 서비스가 다시 정해도 되는 토큰은 대표색 묶음과 아래 별칭뿐이다. 상태색 · 색 짝 · 팔레트는 고치지 않는다.

| 토큰 | 쓰는 곳 | 라이트 | 다크 |
| --- | --- | --- | --- |
| `--color-chart-1` | 차트 첫 계열 · 히트맵 단계 | 대표색을 따름 | 대표색을 따름 |
| `--color-chart-2` ~ `-6` | 차트 둘째 ~ 여섯째 계열 | green-500 · purple-600 · amber-500 · teal-500 · red-500 | green-400 · purple-600 · amber-400 · teal-400 · red-300 |
| `--color-chart-other` · `-grid` · `-plan` | 합계 선 · 눈금선 · 계획 점선 | gray-600 · 300 · 900 | n400 · n700 · n200 |
| `--color-chart-up` · `-down` | Stat · 차트 ▲ 오름 · ▼ 내림 글자 | red-600 · blue-600 | red-400 · blue-300 |
| `--color-selected-bg` | 고른 칩 · contrast 버튼 면(글은 `--color-bg-primary`) | gray-950 | n50 |
| `--color-success` · `--color-error` | 진한 상태색 — 점 · 오류 테두리 · 위험 버튼 올림 | green-700 · red-600 | green-400 · red-400 |

- 차트 첫 계열 · 진행 바 · 달력 오늘 표시는 대표색을 따른다. 대표색과 색상이 같은 차트 계열은 파랑으로 바꿔 준다(보라면 `--color-chart-3`, 초록이면 `--color-chart-2`). `series[].color` 로 준 색이 이긴다.

대표색 바꾸기 — 서비스 대표색이 파랑(기본)이 아니면 아래 차례로 한다. 미리보기 상단 바 「색 설정」 패널의 「CSS 복사」가 내는 글과 같은 꼴이다.

1. `frontend/src/styles/brand.css` 가 있는지 보고 없으면 만든다(루트에서 `mkdir -p frontend/src/styles && [ -f frontend/src/styles/brand.css ] || touch frontend/src/styles/brand.css` · Windows PowerShell 은 `if (!(Test-Path frontend/src/styles/brand.css)) { New-Item -ItemType File -Force frontend/src/styles/brand.css | Out-Null }`).
2. 아래에서 고른 색의 블록 둘(`:root` 와 `:root[data-theme="dark"]`)을 고치지 않고 그대로 붙여 넣는다.
3. 진입 파일(`frontend/src/main.jsx`)에서 `design-system.css` 바로 다음 줄에 `import "./styles/brand.css";` 를 둔다(11.1).
4. 파랑(기본)을 쓰는 서비스는 아무것도 붙이지 않는다.

`frontend/src/styles/brand.css` — 보라:

```css
:root {
  --color-action-primary: var(--color-system-purple-600);
  --color-action-primary-strong: var(--color-system-purple-700);
  --color-border-focus: var(--color-system-purple-600);
  --color-nav-active-icon: var(--color-system-purple-600);
  --color-action-primary-light: var(--color-system-purple-50);
  --color-action-primary-border: var(--color-system-purple-100);
  --color-chart-3: var(--color-system-blue-500);
  --gradient-primary: linear-gradient(
    160deg,
    var(--color-system-purple-500) 0%,
    var(--color-system-purple-600) 50%,
    var(--color-system-purple-700) 100%
  );
}
:root[data-theme="dark"] {
  --color-action-primary: var(--color-system-purple-600);
  --color-action-primary-strong: var(--color-system-purple-300);
  --color-border-focus: var(--color-system-purple-400);
  --color-nav-active-icon: var(--color-system-purple-300);
  --color-chart-3: var(--color-system-blue-400);
}
```

`frontend/src/styles/brand.css` — 초록:

```css
:root {
  --color-action-primary: var(--color-system-green-700);
  --color-action-primary-strong: var(--color-system-green-700);
  --color-border-focus: var(--color-system-green-600);
  --color-nav-active-icon: var(--color-system-green-700);
  --color-action-primary-light: var(--color-system-green-50);
  --color-action-primary-border: var(--color-system-green-100);
  --color-chart-2: var(--color-system-blue-500);
  --gradient-primary: linear-gradient(
    160deg,
    var(--color-system-green-400) 0%,
    var(--color-system-green-700) 50%,
    var(--color-system-green-700) 100%
  );
}
:root[data-theme="dark"] {
  --color-action-primary: var(--color-system-green-700);
  --color-action-primary-strong: var(--color-system-green-300);
  --color-border-focus: var(--color-system-green-400);
  --color-nav-active-icon: var(--color-system-green-300);
  --color-chart-2: var(--color-system-blue-400);
}
```

`frontend/src/styles/brand.css` — 무채색:

```css
:root {
  --color-action-primary: var(--color-system-gray-950);
  --color-action-primary-strong: var(--color-system-gray-950);
  --color-border-focus: var(--color-system-gray-700);
  --color-nav-active-icon: var(--color-system-gray-950);
  --color-action-primary-light: var(--color-system-gray-50);
  --color-action-primary-border: var(--color-system-gray-400);
  --gradient-primary: linear-gradient(
    160deg,
    var(--color-system-gray-500) 0%,
    var(--color-system-gray-950) 50%,
    var(--color-system-gray-950) 100%
  );
  --color-solid-hover: color-mix(in srgb, var(--color-system-white) 17%, transparent);
}
:root[data-theme="dark"] {
  --color-action-primary: var(--color-system-gray-700);
  --color-action-primary-strong: var(--color-system-gray-200);
  --color-border-focus: var(--color-system-gray-500);
  --color-nav-active-icon: var(--color-system-gray-400);
  --color-solid-hover: color-mix(in srgb, var(--color-system-black) 21%, transparent);
}
```

다른 색 · 단계는 「색 설정」 패널에서 골라 「CSS 복사」로 받은 글을 같은 자리에 붙여 넣는다. 손으로 고를 때:

- 라이트 블록과 다크 블록을 함께 적는다.
- 다크 블록에는 채움 · 채움 올림 · 색 글자 · 링크 · 포커스 · 지금 메뉴 아이콘을 적는다(채움은 라이트와 같은 단계 · 색 글자 300 · 포커스 400 이다. 무채색만 다크 채움 gray-700 · 색 글자 gray-200 · 포커스 gray-500 이다 — 라이트 채움 gray-950 은 검정 화면 위에서 보이지 않으므로). 옅은 면 · 옅은 테두리 · 진행 · 차트 첫 계열은 다크에서 따라오므로 적지 않는다.
- 흰 글자를 얹는 채움과 포커스는 12.3 의 대비 기준을 넘는 단계를 고른다(라이트 포커스 — 파랑 · 보라 · 초록 600 · 무채색 700). 파랑 기본 채움은 회사 값이다.

| 색 | 채움 · 색 글자(라이트) | 쓸 수 있나 |
| --- | --- | --- |
| 파랑(기본) | blue-500 · 600 | 기본(회사 값) |
| 보라 | purple-600 · 700 | 된다 |
| 초록 | green-700 · 700 | 된다 — 완료 색과 겹치므로 완료 표시가 묻히지 않는지 본다 |
| 무채색 | gray-950 · 950 | 된다 |
| 빨강 · 노랑 | red-600 · amber-700 | 쓰지 않는다 — 오류 · 경고 색과 겹친다 |
| 청록 · 분홍 | teal-700 · pink-700 | 쓰지 않는다 — 옅은 면 단계가 없다 |

- 대표색 묶음 밖의 토큰(간격 · 글자 · 무채색 면 · 상태색 · 색 짝)은 고치지 않는다.

### 2.7 색 쓰는 규칙

- 색은 토큰만 쓴다(11.2).
- 고른 상태 색은 한 기준이다 — 여럿 가운데 하나를 고른 면은 무채색, 켜고 끄는 표시는 대표색이다.
  - 무채색: Chip 고른 칩(`--color-selected-bg`) · Tabs segment 고른 칸(2.4) · Tabs underline 고른 탭(글 · 밑줄 `--color-text-primary`) · ListItem · Table · Tree 고른 줄 · Sidebar 지금 메뉴(고름 층) · Menu · Dropdown 고른 항목(굵기 600 + ✓ · 면 없음) · TabBar capsule 고른 칸(알약 `--color-bg-bar-thumb`).
  - 대표색(`--color-action-primary`): Checkbox · Radio · Switch 켜짐 · DatePicker 고른 날(기간 사이 날은 `--color-action-primary-light`) · Pagination 지금 쪽 · TabBar docked 지금 칸(글 · 아이콘). 조작 중인 표시(입력 필드 포커스 선 · OtpField 입력 대기 칸)도 대표색이다.
  - 예외: 무채색 고른 면 안의 아이콘은 대표색이다 — Sidebar 지금 메뉴 아이콘 `--color-nav-active-icon` · TabBar capsule 지금 칸 아이콘 `--color-action-primary`. 그 밖의 대표색은 강조에만 쓴다.
- 서비스가 목록 · 카드에서 「오늘 · 지금」 항목을 강조할 때는 면 `--color-action-primary-light` + 1px 테두리 `--color-action-primary` 를 쓴다(DS 컴포넌트에는 이 꼴이 없다). 달력 날 칸의 오늘은 대표색 점(6px · `--color-action-primary`)이다.
- 빨강 · 노랑은 행동이 필요한 상태, 초록은 완료다.
- 값이 같아도 뜻이 다른 이름은 빌려 쓰지 않는다 — 회색 면에 `--color-border`(선)를, 흰 면에 `--color-text-inverse`(채움 위 글자)를 쓰지 않는다. 맞는 뜻의 토큰이 없으면 서비스가 자기 이름으로 값을 정의한다.

## 3. 상태 · 움직임

### 3.1 상태

| 상태 | 무엇에 | 값 |
| --- | --- | --- |
| 올림 | 컴포넌트 제 면 위에 무채색 층. 마우스 기기에서만(`@media (hover: hover) and (pointer: fine)`) | `--color-surface-hover` · 채움 버튼은 `--color-solid-hover` 덮개 · 옅은 면 버튼은 같은 색을 섞음 · contrast 버튼은 `--color-selected-bg` 86% + `--color-bg-primary` 섞음 · 입력 필드는 테두리가 진해짐 |
| 누름 | 줄(목록 · 표 · 메뉴 항목 · 고르기 줄 · 트리 줄)에 누름 층. 버튼은 기기 픽셀 하나만큼 내려간다(배율 1.5 넘는 화면 0.5px · 1.5 이하 1px) | `--color-surface-pressed` |
| 고름 — 하나 | 칩 · 세그먼트 | 칩 `--color-selected-bg` · 세그먼트 고른 칸(2.4) |
| 고름 — 지금 쪽 | Pagination | primary 대표색 채움 · secondary 대표색 옅은 면 + 옅은 테두리 · 굵기 600 |
| 고름 — 지금 메뉴 | Sidebar | 고름 층 + 굵기 600 + 아이콘 `--color-nav-active-icon` · 올리면 `--color-surface-selected-hover` |
| 고름 — 지금 메뉴 | 메뉴 항목 · 고르기 목록(Menu · Dropdown) | 굵기 600 + ✓(면 없음) |
| 고름 — 지금 칸 | TabBar | 굵기 600 · docked 대표색 글자 · 아이콘 · capsule 알약 `--color-bg-bar-thumb` + 대표색 아이콘 |
| 고름 — 여러 줄 | Table 고른 줄 · ListItem `selected` | 고름 층 · 올리면 `--color-surface-selected-hover` |
| 꺼짐 | 글 · 이름표 · 설명 · 아이콘 · 앞뒤 칸 글 | `--color-text-disabled` · 그림 표시는 opacity 0.5 |
| 포커스 | 키보드로 옮긴 포커스(`:focus-visible`)에만 | 3.2 |

- 여럿 가운데 고른 면과 올림은 무채색이다(켜고 끄는 표시 · 지금 쪽 · TabBar docked 지금 칸은 대표색 — 2.7). 세기는 올림 5 < 고름 8 < 고른 줄에 올림 10 < 누름 12(2.2)다. 누르는 동안은 고른 줄도 누름 하나다.
- 고른 줄은 면만으로 알리지 않는다 — 굵기 · 앞 표시(아이콘 색 · ✓ · 체크)를 같이 둔다.
- 상태 층은 컴포넌트 제 면을 바꾸지 않고 그 위에 얹는다. 서비스가 만든 줄도 같은 토큰을 얹는다.
- 면이 없는 글 버튼(Tabs underline · Breadcrumb · Link · 범례 · Accordion flush)는 올리면 글을 한 단 진하게 하거나 밑줄을 긋는다.

꺼짐:

- 꺼진 입력 필드(TextField · Dropdown · DatePicker · TimePicker · FileField · OtpField)은 이름표 · 도움말 · 앞 아이콘 · 접두 · 접미 · 글자 수 · 셰브런까지 흐린 글자색이다.
- 꺼진 컴포넌트의 면은 그 꼴이 원래 면(채움 · 테두리 박스)을 가질 때만 회색 채움으로 칠하고 테두리를 없앤다. 면이 없는 꼴(ghost · underline · flush · 글 버튼 · 링크)은 꺼져도 면이 없고, 밑줄형 칸은 밑줄을 남긴다.
- 체크박스 · 라디오 · 스위치 · 슬라이더 바 · 달력 칸 · 휠 칸 · 고르기 줄 앞 칸 그림은 opacity 0.5 하나다.
- 달력의 다른 달 날은 흐린 글(`--color-text-tertiary`)만, 꺼진 날은 흐린 글 + 0.5 다.
- 꺼진 까닭은 칸 아래 도움말(`hint`)이나 Tooltip 으로 알린다.
- 꺼진 컴포넌트 위 커서는 기본 커서다 — 금지 커서(`not-allowed`)를 쓰지 않는다. 누를 수 없는 것은 꺼진 꼴의 색 · 옅기가 알린다.

### 3.2 포커스

- 포커스 링은 키보드로 옮긴 포커스에만 그린다. 대표색 포커스 토큰(`--color-border-focus`)의 2px 선이고 놓인 면 대비 3 이상이다(12.3).
- 누름은 포커스를 넣지 않는다. 칸 안 도구(지우기 ✕ · 증감 버튼 · 휠을 펴는 시각 글)는 눌러도 포커스를 옮기지 않고(`onMouseDown` 에서 `preventDefault` · 쓰던 칸은 그대로), 패널을 닫거나 지운 뒤 돌려주는 포커스는 키보드로 했을 때만 링을 그린다. 글 칸 포커스는 화면 자판을 띄우므로 그 칸을 누르거나 키보드로 들어올 때만 준다 — 손가락으로 연 찾기 목록(Dropdown `searchable`)은 검색 필드에 포커스를 주지 않는다.
- 누르는 것(버튼 · 칩 · 달력 칸 · 체크박스)은 바깥 링(`--shadow-focus-ring`), 카드 끝에 닿아 바깥 링이 잘리는 것(줄 · 표 감싸개 · 아코디언 헤더)은 안쪽 2px, 입력 필드는 칸 테두리 자리 안쪽 2px(`--color-action-primary`)다.
- 링 모양은 면 모양을 따른다 — 카드 첫 · 끝 줄 · 아코디언 첫 헤더 · 닫힌 끝 헤더는 카드 안쪽 모서리를 따른다.
- 글 링크(Link · Banner 설명 안 링크)는 글자에서 2px 띄운 2px 줄이다(`outline: 2px solid var(--color-border-focus)` · `outline-offset: 2px`). 여러 줄로 넘친 링크는 줄마다 따라 그린다.
- 서비스가 만든 버튼은 `--shadow-focus-ring`, 글 링크는 위 2px 줄을 쓴다. `outline` 을 지우기만 하지 않는다.

### 3.3 올림 면 — 면 하나 = 동작 하나

- 올림 · 누름 · 고름 면과 포커스 링은 같은 박스에 그린다. 그 박스 안 어디를 눌러도 같은 동작이다.
- 줄 안에 다른 동작을 하는 컴포넌트(체크 · 스위치 · 버튼 · 링크 · 따로 누르는 셰브런)은 제 면을 갖고, 그 컴포넌트에 올리거나 누르는 동안 줄 면은 그리지 않는다. 줄 전체가 한 동작이면(누르면 들어가는 줄 · 표시뿐인 셰브런) 줄 전체가 면이다.
- 스위치가 있는 줄은 줄 어디를 눌러도 켜지지만 줄에 누름 면은 칠하지 않는다 — 반응은 핸들이 움직이는 것이다. 올림 면 · 포커스 링은 그대로다.
- 셰브런이 줄과 한 동작이면(누르면 고르기 + 펼치기) 셰브런까지 한 면이다. 셰브런이 펼치기만 하고 줄은 고르기면 셰브런은 제 면이고 줄 면은 셰브런 뒤부터다.
- 표 줄은 올림 면을 기본으로 켠다(누를 수 없는 줄도). 그 밖의 누를 수 없는 줄은 면이 없다.

면의 모양 — 놓인 곳이 정한다:

| 놓인 곳 | 덮는 영역 | 모양 |
| --- | --- | --- |
| 카드 안 줄(List `card`) | 카드 안쪽 끝에서 끝 | 네모 · 첫 · 끝 줄은 카드 모서리를 따름 |
| 줄마다 카드(List `cards`) | 그 카드 전체(하위 줄은 들여 놓은 카드) | 카드 모서리 |
| 떠 있는 패널 몸통 안 줄(옆 여백 목록) | 패널 몸통 내용의 왼쪽 · 오른쪽 끝(모달 · 시트 · 드로어는 몸통 여백 `--spacing-lg` — PC 20 · 폰 16 — 안쪽)에서 양옆 8 내민 면 | 안쪽 둥근 면(`--radius-md`) |
| 양식 안 체크 · 라디오 · 스위치 줄(이름 있는 Checkbox · Radio · Switch · 이름표 있는 묶음) | 칸 왼쪽 · 오른쪽 선에서 양옆 8 내민 면 | 안쪽 둥근 면 |
| 메뉴 · 팝오버 · 고르기 목록 항목 | 패널 안쪽 끝 4 안쪽 | 안쪽 둥근 면 |
| 트리 | 7절 | 안쪽 둥근 면 |
| 사이드바 · 카드 없는 단계 줄(떠 있는 패널 안 단계 줄) | 그 줄 들여쓰기부터 칸 오른쪽 끝 | 안쪽 둥근 면 |
| 리스트 카드 안 단계 줄 | 세로선 + 4 뒤부터 카드 오른쪽 끝(세로선이 없으면 들여쓰기부터) | 네모 · 끝 줄은 오른쪽 아래만 카드 모서리 |
| 아코디언 헤더(Accordion contained) | 카드 끝에서 끝 · 헤더 줄만(열린 항목의 펼친 내용은 덮지 않음 · 둘째 헤더부터 위 항목 사이 선 1px 까지 덮음) | 첫 헤더는 카드 위 모서리 · 닫힌 끝 헤더는 아래 모서리도 따름 |
| 표 줄 | 줄 전체 | 네모 |
| 줄 안의 버튼 · 알약 버튼 · 아이콘 버튼 · 체크 · 스위치 | 그 컴포넌트만 | 컴포넌트 모양 |
| 헤더 띠 · 표 헤더 위 | 같은 층을 그 면 위에 얹음 | 컴포넌트 모양 |

- 면의 기준은 카드에 꽉 찼는가다. 카드에 꽉 찬 줄(카드 안 줄 · 줄마다 카드 · 카드 없는 목록 · 표 줄)은 선 값과 관계없이 면이 끝에서 끝이고 선은 면 위에 남는다.
- 카드 없는 둥근 면(옆 여백 목록 · 양식 안 체크 · 라디오 줄 · 트리 · Sidebar 접는 묶음 하위 줄)은 가로선을 켜면 줄 안 위 2 · 아래 1 을 비워 선에서 뗀다(선과 면 사이 1 · 포커스 링도 그 박스). 트리는 선 꼴과 관계없이 늘 뗀다.
- 바꾸는 것은 면(칠)뿐이다 — 줄 높이 · 줄 글 시작선 · 좌우 여백 · 맞추는 선 넷(1.3) · 선 자리는 그대로다.
- 세로선이 있는 단계 줄의 면은 세로선을 덮지 않는다. 줄마다 카드의 하위 줄은 들여 놓은 카드 전체가 면이고 세로선은 카드 밖에 있다.

### 3.4 움직임

| 바뀌는 것 | 토큰 | 예 |
| --- | --- | --- |
| 색 · 바탕 · 테두리 | `--transition-fast` | 올림 · 누름 · 고름 · 포커스 · 오류 테두리 |
| 작은 자리 · 크기 · 회전 | `--transition-normal` | 스위치 핸들 · 고른 칸 미끄러짐 · 목록 팝업(Dropdown) 셰브런 |
| 펼침 · 접힘 | `--transition-fold`(내용이 240 보다 길면 늘림) | 칸 높이 · 펼침 셰브런 회전(Accordion · Tree · Sidebar 묶음 · CodeBlock) |
| 패널의 폭 · 진행 바 | `--transition-smooth` | Sidebar 접기 · Progress |
| 창 · 팝업 · 토스트 | 열 때 `--transition-smooth` · 닫을 때 `--transition-normal`(Popover 는 `--transition-fast` 로 옅어짐) | Modal · Dropdown 목록 · 달력 · Sidebar 드로어 |
| 아래 시트 | 열 때 `--transition-sheet` · 닫을 때 `--transition-normal` · 640px 이상 가운데 모달 꼴은 창과 같음 | BottomSheet |
| 화면 전환(ViewSwitch) | slide · push `--transition-sheet` · fade `--transition-fast` | 밑줄 탭 · 날짜 넘김 · 목록 → 상세 · 세그먼트 탭 |
| 새로 생기는 작은 것 | `ds-fade` + `--transition-fast` | 지우기 버튼 · 고른 칩의 ✓ · Banner · 파일 줄 |

- 튕김 — 넘쳤다 돌아오는 곡선(`--transition-spring` · `--transition-bounce`)은 DS 컴포넌트가 쓰지 않는다. 서비스도 누르거나 고르는 것의 상태 전환에는 쓰지 않는다.
- 펼침 · 접힘 — 셰브런은 돌려서 바꾸고(아이콘을 바꿔 끼우지 않음) 묶음은 높이만 열리고 내용은 제자리다(옮기거나 옅게 하지 않음). 줄 · 가지 · 내용 칸(Accordion · Collapse · Sidebar 묶음 · CodeBlock 접기 · Tree · OrgPicker 고른 목록 묶음)이 모두 같다. 세로선이 있는 목록은 선이 묶음과 함께 자란다. 서비스가 만드는 접기도 Collapse 를 쓴다 — 접힌 가지를 그리지 않는 목록은 `<Collapse unmount>`, 찾기로 여럿이 한꺼번에 열릴 때는 움직임 없이(`instant`).
- 펼침 · 접힘 시간은 `--transition-fold`(300ms · 곡선 `(0.2, 0, 0, 1)`)다. 내용 높이가 240 보다 길면 1px 마다 0.4ms 늘려 500ms 에서 멈춘다. 셰브런 회전도 이 토큰이다.
- 화면 전환 — 같은 자리에서 보기가 바뀌는 꼴은 셋이다(ViewSwitch `motion` · PC · 폰 같음). 서비스는 설정 없이 기본 넘김을 받는다.
  - slide(기본) — 같은 층 넘김(밑줄 탭 · 날짜 · 주 · TabBar 화면): 두 보기가 붙어서 폭 전체 옆으로 밀린다.
  - slide · push 로 가로로 넘기는 동안만 패널 여백 띠(보기를 품은 패널 안쪽 끝 ~ 본문 끝 · 폰 16 · PC 24)에서 옅어진다. 본문 폭 안은 옅게 하지 않고, 전환이 끝나면 흐림이 남지 않는다(fade · 동작 줄이기에는 없음).
  - push — 안으로 들어가기(목록 → 상세 · 단계): 새 보기가 덮으며 들어오고 나가는 보기는 30% 뒤로 밀리며 옅어진다. 돌아오면 위 보기가 오른쪽으로 빠지고 앞 보기가 나타난다.
  - fade — 같은 자리 바꿈(세그먼트 탭 · 보기 방식 · 거르기): 나가는 보기가 옅어지고 반 늦게 새 보기가 나타난다.
  - 단으로 오가는 보기(조직도 계층)는 `depth` 로 방향을 준다 — 깊어지면 새 보기가 오른쪽에서, 얕아지면 왼쪽에서 들어오고, 같은 단 · 깊이 없음(찾기)은 옅게 바뀐다.
  - 높이는 틀이 남는가로 가른다. 아래 끝이 보이는 틀(카드 · 리스트 카드 · 모달 · 시트 · 드로어 · 팝오버) 안에서 내용만 바뀌면 틀 높이가 넘기며 같이 늘고 준다. 화면 · 쪽 전체가 넘어가면(PageShell 본문 · 틀 없음 — 폰 화면 · 탭으로 바꾸는 페이지 본문 · 날짜 넘김 본문) 높이는 바로 바뀌고 넘김 · 옅어짐만 움직인다(나가는 보기는 새 높이에서 잘림). 컴포넌트가 놓인 곳을 보고 가르고, 다르게 할 때는 `heightMotion`(smooth · instant)으로 덮는다.
  - 보기 위끝이 헤더 밑으로 지나가 있으면 새 보기 위끝이 헤더 바로 아래 오고, push 로 돌아오면 들어가기 전 스크롤 자리로 간다. 옆으로는 품은 패널(본문 줄 · 카드 · 모달 · 시트)의 안쪽 끝까지 보인다.
- 크기와 모양이 함께 바뀌는 것(알약 → 박스)은 크기 · 모서리를 `--transition-normal` 로 함께 바꾼다. 서비스 컴포넌트도 이 표를 따른다.
- 「동작 줄이기」가 켜져 있으면 DS 컴포넌트의 움직임이 꺼지고 바로 바뀐다(도는 Spinner 는 그대로 돈다). 서비스 컴포넌트는 `@media (prefers-reduced-motion: reduce)` 로 맞춘다.

### 3.5 손짓(폰)

- 방향은 처음 6px 움직임으로 정한다. 정한 방향이 아니면 그 손짓을 놓아 준다.
- 입력 필드(input · textarea · select · contenteditable)과 가로로 밀리는 칸(`data-hscroll`)에서 시작한 손짓은 받지 않는다. 보기 좌우 넘김(ViewSwitch)은 표 · 코드(pre) · Gallery 에서 시작한 손짓도 받지 않는다. DS 의 가로 띠(OrgPicker 고른 것 띠 · Breadcrumb 편 경로)는 넘치는 동안만 이 표시를 스스로 단다.
- 손짓으로만 되는 일을 두지 않는다. 같은 일을 하는 버튼 · 탭이 함께 있다.

| 손짓 | 누가 | 기준 |
| --- | --- | --- |
| 시트 쓸어 닫기 | BottomSheet | 핸들 · 제목 줄은 늘, 내용 · 아래 버튼 줄은 내용이 맨 위이고 입력 중이 아닐 때. 80px 넘게 또는 빠르게(0.7px/ms) 내리면 닫힌다. 작성 중(`dirty`)이면 제자리로 돌아와 확인을 묻는다 |
| 토스트 쓸어 닫기 | Toast | 옆으로 60px |
| 보기 좌우 넘김(탭 · 날짜) | ViewSwitch | 60px 넘게 또는 빠르게(0.5px/ms) — 놓은 자리에서 이어서 넘어간다. iOS 왼쪽 끝 40px 은 뒤로 쓸기 몫으로 비운다. 페이지 본문(PageShell) · 모달 · 시트 · 드로어 몸통 전체에서 받는다(목록 아래 빈 곳 포함). 모달 · 시트가 뜨면 맨 위 패널 안의 것만 받고, 겹치면 손가락이 닿은 가장 안쪽 것이 받는다. push 는 돌아오기 쪽만 · fade 는 쓸기 없음 |
| 당겨서 새로고침 | 서비스 | 문서 맨 위에서만. 표시는 끈 거리의 반(80px 까지), 64px 넘게 놓으면 새로 받는다. 모달 · 시트가 열려 있으면 받지 않는다 |

## 4. 버튼

### 4.1 variant 쓰임

| variant | 쓰는 곳 | 쓰지 않는 곳 |
| --- | --- | --- |
| `primary`(대표색 채움 · 기본) | 화면의 주 행동 하나 — 저장 · 제출 · 적용 · 목록의 「새로 만들기」 | 한 화면에 둘 |
| `secondary`(대표색 옅은 면 + 옅은 테두리) | 카드 · 구역 안의 추가(추가 · 새 버전 · 조건 추가) · 작업 줄 · 거르기 줄의 주 행동. 화면에 한두 개까지 | 고른 상태 표시 |
| `outline` | 짝 버튼의 취소 · 닫기 · 보조 도구(새로 고침 · 미리보기) | — |
| `ghost` | 약한 행동(변경 취소 · 더 보기 · 전체 해제) | — |
| `danger`(옅은 빨강) | 줄 안의 위험한 행동(삭제 · 끊기) | — |
| `danger-solid`(빨강 채움) | 확인 모달의 실행 버튼 — Modal `confirmTone="error"` | 확인 모달 밖 |
| `contrast`(무채 채움) | 진행을 멈추는 버튼(중단) | 주 행동 · 새로 만들기 · 작업 줄 · 짝 버튼의 닫기 |
| `text`(밑줄 글자 · 12 / 16 · 600 · `size` 와 관계없음) | 드문 되돌림 행동(요청 취소)을 주 버튼 아래에 | 자주 쓰는 행동 · 화면 이동(Link) |

- 강조 순서는 primary · secondary · outline · ghost · text 다. 한 화면의 채움 버튼(primary · danger-solid · contrast)는 하나다 — danger-solid 은 확인 모달 안에서만, contrast 는 진행 중인 일의 중단 버튼으로만 쓴다.
- 창과 아래 행동 줄의 짝은 outline(취소) + primary(확인)이고 순서는 취소 · 확인이다.
- text 버튼은 보이는 것이 글자뿐이고, 터치(`pointer: coarse`) · 앱 안(`data-platform="mobile"`)에서 누르는 면은 44 × 44 이상이다(보이는 글자 크기는 그대로).
- 대표색을 고르는 패널(미리보기 「색 설정」)의 주 행동은 outline 이다.
- 목록에서 줄 전체가 행동인 줄은 버튼이 아니라 ListItem `action` 이다(6.1).

### 4.2 행동 줄

- 행동 줄은 한 꼴이다: [고른 수 · 「선택 해제」(ghost sm)] ··· [행동 버튼들]. 행동 버튼은 sm outline 이고 주 행동 하나만 sm secondary 다.
- 표 고른 줄 작업 줄(Table `selectionActions`)과 FilterBar `actions` 가 같은 꼴 · 같은 자리(오른쪽 끝)다. 면은 표 고른 줄 작업 줄만 `--color-surface-selected` 다.

### 4.3 모양 · 여백

- 권장 모양은 모서리 사각이다. 모양은 쓰는 쪽이 바꿀 수 있다 — 테두리 박스를 가진 조작 컴포넌트는 `shape` 를 받는다: Button(IconButton 포함) · ButtonGroup(안 버튼에 물려줌) · Tabs(segment) · TextField · Dropdown · DatePicker · TimePicker · Pagination. 값은 `corner`(제 모서리 · 기본) · `round`(알약)다.
- 한 줄에 놓이는 칸 · 버튼 · 세그먼트는 같은 shape 다. 세그먼트 `round` 는 트랙과 고른 칸이 모두 알약이다.
- 알약은 바깥 테두리가 둥근 곳에만 쓴다: 폰 아래 행동 줄(BottomBar) · 떠 있는 바로 가기(FloatButton). 늘 알약인 컴포넌트(Chip · Tag · Switch · Slider · TabBar · BottomBar · FloatDock)은 `shape` 를 받지 않는다. 시트 · 창 · 화면 안 · 카드 안 버튼은 모서리 모양이다.
- 아이콘이 든 버튼도 좌우 여백은 같다. 아이콘 쪽을 줄이지 않는다.
- 올림 색은 버튼 면에서 계산한다(3.1) — primary 는 제 면 위에 `--color-solid-hover`(검정 21%) 덮개, outline · ghost 는 `--color-surface-hover` 층, secondary · danger 는 제 글자색(대표색 · 빨강)을 13% · 8% 섞음, contrast 는 바탕색(`--color-bg-primary`)을 14% 섞음, danger-solid 은 한 단 진한 빨강(`--tone-error-fill`), text 는 글자색이 `--color-text-primary` 로 바뀐다. 세기는 두 테마가 같다. 올림은 마우스 기기(`(hover: hover) and (pointer: fine)`)에서만 보인다.
- 모서리를 `style` 로 주지 않는다.

## 5. 글

### 5.1 글자 크기 · 굵기

- 글자 토큰은 `--font-size-2xs`(10) ~ `4xl`(36)이고 사이 값(11 · 13)은 없다. 컴포넌트의 글자 · 줄 높이는 size 짝(1.4)을 따른다 — 글자 토큰 이름(`--font-size-md` = 16)과 컴포넌트 size 이름은 다른 축이다.
- 입력 값 글자는 터치(`pointer: coarse`) · 앱 안(`data-platform="mobile"`)에서 size 와 관계없이 16 / 24 다. 그 밖(마우스 PC)에서는 sm · md 14 / 20, lg · xl 16 / 24 다(1.4).
- 폰(폭 639 이하) 글자(글자 / 줄 높이 · 굵기) — 리스트 줄 제목 16 / 24 · 설명 12 / 16 · meta 12 · 카드 제목 16 / 22 · 600 · PageHeader 폰 바 제목 18 · 600(AppHeader 제목은 15 · 700) · PageHeader 큰 제목 26 / 28 · 700 · 시트 · 모달 제목 18 / 26 · 600 · 아래 탭 이름 12. 글자 크기 설정 단계는 두지 않는다.
- 조건이 다른 글자 — 본문(`body`)은 앱 안이면서 폰일 때만 15 / 22 이고 그 밖은 14 / 1.3 이다. 리스트 줄 설명은 앱 안이면 폭과 관계없이 14 / 20 이다(6.2). 리스트 줄 제목은 앱 안이면 폭과 관계없이 16 / 24 다.
- Tag · Status 글자는 12 다.

| 굵기 | 쓰는 곳 |
| --- | --- |
| regular 400 | 값 · 본문 — 입력 값 · 표 칸 · 체크 · 라디오 글 · 메뉴 줄 · 설명 목록 · 리스트 줄 제목 · 고르지 않은 탭 · 칩 · 페이지 번호 |
| medium 500 | 칸 이름표(입력 필드 `label`) |
| semibold 600 | 누르는 글(Button) · 고른 상태(탭 · 칩 · 메뉴 줄 · 페이지 번호 · Sidebar · TabBar) · 묶음 · 카드 제목(표 헤더 · FieldGroup · Card · Accordion · Stepper · Timeline · EmptyState · Banner · Popover) · 표시(Tag · Status · Avatar · CountBadge · Progress 값) · 폰 상단 바 · 시트 · 모달 제목 |
| bold 700 | PC 창 · 화면 제목(Modal · 시트 · Drawer · AppHeader · PageHeader 큰 제목) · 큰 숫자(Stat) · Sidebar 제품 이름 |

- 굵기 토큰은 `--font-weight-thin`(100) ~ `--font-weight-black`(900) 아홉이고, 컴포넌트와 서비스가 쓰는 것은 이 넷(`--font-weight-regular · medium · semibold · bold`)뿐이다. 나머지 다섯은 정의만 있다.

### 5.2 말줄임 · 줄바꿈

- 긴 글은 기본이 한 줄 + 「…」이다. 끝 흐림은 설정(`<Truncate mode="fade">`)과 BottomBar 메모에만 남는다. 가로로 넘겨 보는 칸(탭 줄 · 칩 띠 · 표 · 휠)은 넘친 쪽 가장자리가 옅어진다.
- 말줄임은 컴포넌트가 놓인 칸의 폭을 넘을 때만 발동한다. 컴포넌트 스스로 최대 폭을 두지 않는다(창 · 팝업처럼 스스로 폭을 정하는 컴포넌트만 예외).
- 줄 수는 컴포넌트가 자리마다 정한다. 말줄임 props(`truncate`)는 없다.

| 컴포넌트 · 자리 | 줄 수 |
| --- | --- |
| Button · Chip · Tag · Status · Breadcrumb 각 쪽 · 팝업 목록 항목 · 트리 이름 | 한 줄 「…」 |
| 리스트 줄(ListItem) 제목 · `meta` | 한 줄 「…」 — 제목은 칸의 절반(최대 8em)을 지키고 `meta` 가 먼저 줄어든다 |
| 리스트 줄(ListItem) 부제(`subtitle`) | 두 줄 뒤 「…」 — 오른쪽에 `subMeta` 가 있으면 한 줄 「…」 |
| Toast 글 | 두 줄 뒤 「…」 — 더 긴 내용은 창(Modal)이나 머무는 안내(Banner) |
| BottomBar 메모 | 끝 흐림(컴포넌트가 정함) |
| 서비스 글(한 줄) | `<Truncate>`(끝 「…」 · `mode="fade"` 끝 흐림) |

- 세로로 쌓는 격자 칸은 `grid-template-columns: minmax(0, 1fr)` 로 쓴다. 자동 칸(`1fr` · `auto`)은 가장 긴 낱말 폭까지 늘어나 말줄임이 발동하지 않는다.
- DS 컴포넌트(`ds-` 클래스 요소) 안의 띄어쓰기 없는 긴 낱말(영문 · 숫자 · 주소)은 칸 안에서 줄을 바꾼다(`overflow-wrap: anywhere` · 명시도 0). 한 줄 컴포넌트의 말줄임은 그대로다. 서비스가 만든 요소에는 걸리지 않으므로 `data-wrap="keep"` 영역에 두거나 그 요소에 `overflow-wrap: anywhere` 를 준다.
- 한글 낱말 단위 줄바꿈은 `data-wrap="keep"` 을 둔 영역에만 적용된다(`word-break: keep-all` · `overflow-wrap: break-word`). `data-wrap="normal"` 은 그 영역에서 두 규칙을 끈다(`word-break: normal` · `overflow-wrap: normal`).

### 5.3 문구

- DS 가 내놓는 글(기본 문구 · 예시 · 안내 · 자동으로 만들어지는 글)은 공식 문서 말투다. 다른 말투는 쓰는 쪽이 정한다.
- 문구는 명사형이다(선택 · 변경 · 해제 · 작성). 「~요」 를 쓰지 않는다. 빈 화면 · 오류 제목만 「~습니다」 다.
- 견본 글 — 미리보기 · 문서의 예시에 특정 서비스가 짐작되는 말을 쓰지 않는다. 사람 이름 · 번호는 누가 봐도 가상인 것(홍길동 · 20260002 · 010-1234-5678)을 쓴다.

### 5.4 문자 · 입력(NFC)

모든 문자열은 NFC(한글 완성형)로 맞춘다. Mac 의 파일 이름 · 일부 붙여 넣은 글은 NFD(자모를 풀어 쓴 꼴)로 들어온다.

| 자리 | 컴포넌트가 하는 것 | 서비스가 할 것 |
| --- | --- | --- |
| TextField 값 | 글자 조합이 끝날 때 · 칸을 벗어날 때 NFC 로 바꿔 `onValueChange` · `onChange` 로 알린다 | 저장 · 전송 직전에 `nfc(값)` 를 한 번 더 — 붙여 넣은 직후의 값은 칸을 벗어나기 전까지 NFD 일 수 있다 |
| Dropdown · Menu 찾기 · 글자 찾기 | 찾는 글 · 항목 이름을 NFC 로 견준다 | 없음 |
| FileField 파일 이름 | 보이는 이름 · 읽어 주는 이름을 NFC 로 그린다 | `onChange` 로 받은 `File` 의 `name` 은 원래 글이다 — 저장 · 전송할 때 `nfc(file.name)` |
| OrgPicker 찾기 | 검색 필드가 TextField 라 찾는 글이 NFC 로 들어온다(TextField 값 줄과 같음). 자료는 바꾸지 않는다 | 자료(부서 · 사람 이름)를 넘기기 전에 NFC 로 |
| 서버에서 받은 글 · 직접 만든 입력 | 없음 | 받은 곳에서 NFC |

- 도우미: `import { nfc } from "@/design-system"` — `nfc(s)` 는 글이면 `s.normalize("NFC")`, 아니면 그대로 돌려준다.
- 숫자 입력은 TextField `inputMode` 로 고른다 — `"numeric"`(정수) · `"decimal"`(소수) · `"tel"`(전화 · 010-1234-5678 꼴 자동 하이픈). 범위가 있으면 `min` · `max` · `step`(칸을 벗어날 때 맞춤), 끝 증감 버튼은 `stepper` 다. `<input type="number">` 를 쓰지 않는다.

## 6. 줄 · 목록

### 6.1 목록 꼴

여러 줄을 담는 칸은 묶음 카드 꼴이다. 목록은 제 카드 안에 두고 카드에는 줄만 둔다. 카드는 List 가 그린다(`variant` — Card 로 감싸지 않는다).

| 꼴 | `variant` | 쓰는 곳 | 줄 사이 선 |
| --- | --- | --- | --- |
| 한 카드 + 가로선 | `card`(기본) | 같은 꼴의 짧은 줄 · 설정 · 메뉴 · 고르기 | 있음(6.4) · `line="none"` 이면 없음 |
| 줄마다 카드 | `cards` | 건마다 독립된 기록 · 두 줄 넘음 · 건마다 제 상태나 행동 | 없음 · 카드 사이 8(한 묶음 안 항목 · 1.2) · 하위 줄은 카드를 들여 놓고 세로선은 카드 밖(6.4) |
| 카드 없는 목록 | `plain` | 떠 있는 패널 몸통 안 · 좁은 패널 안 — 놓인 면 끝에서 끝(줄 좌우 폰 16 · PC 24 · 올림 면도 끝에서 끝) | 놓인 곳의 기본(떠 있는 패널 몸통 안은 없음) |

- 한 화면에는 한 꼴만 쓴다 — 「줄마다 카드」와 「한 카드 + 가로선」을 섞지 않는다. 두 꼴이 함께 필요하면 화면을 나눈다. PC 에서 건이 많고 열끼리 견주면 Table 이다(9.3).
- 폰 화면 바탕에 카드 없는 목록(`plain`)을 바로 두지 않는다.
- 제목(`title`)은 카드 밖 위가 기본이다. 글 시작은 카드의 왼쪽 여백 선(카드 테두리 1 + 폰 16 · PC 24 — 1.3)이고 앞 칸이 있는 목록이어도 줄 글 시작선(72)에 두지 않는다. 행동(`actions` — 추가 · 전체 선택 · 전체 보기)은 제목 줄 오른쪽이다. 이 줄은 구역 제목 SectionTitle 과 같다 — 목록이 아닌 카드 위 구역 제목은 SectionTitle.
- 카드 안에 제목을 둘 때(`titlePosition="inside"`, 한 카드만)는 헤더 띠다 — 옅은 면(`header="tint"` · 기본) + 아래 선, 또는 아래 선만(`header="plain"`). 헤더 띠 위아래는 폰 12 · PC 10 이고 띠 글은 왼쪽 여백 선(카드 테두리 1 + 폰 16 · PC 24)에 선다. 공백만으로 나누지 않는다.
- 세그먼트 · 찾기 · 「추가」는 카드 밖 위, 더 보기 · 페이지 번호는 카드 밖 아래다.
- 카드 아래 설명 한 줄(「90일마다 바꾸기를 권장」)은 List `note` 다 — 카드 밖 아래 8 · 글 시작은 제목과 같은 왼쪽 여백 선(카드 테두리 1 + 폰 16 · PC 24) · 보조 글 12 / 16.
- 줄 전체가 행동인 줄(「대상자 추가」 · 「로그아웃」)은 ListItem `action`(`primary` 대표색 · `danger` 위험)이다. 제목 · 앞 칸 아이콘이 그 색이고 셰브런 · 끝 칸은 두지 않는다. 카드 안 끝 줄에 둔다.
- 날짜 · 부서로 나눈 묶음은 묶음마다 List 하나 + `title` 이다. 줄이 없으면 `empty` 를 같은 카드 안에 보인다(제목 · 세그먼트 자리는 그대로).
- ListItem 은 줄 하나에 슬롯을 켜고 끄며 쌓는다 — 앞 칸 `leading` · 앞 칸 아이콘 원 `icon` · 제목 · `meta` · `subtitle` · 아래 칸 · 끝 칸 `trailing` · `chevron`. 묶음 없이 혼자 써도 된다.
- List 는 ListItem 묶음이다. `variant` · `line` 을 묶음에서 정하고 안의 줄이 물려받는다(줄은 `line` 을 받지 않는다 — 하위 줄도 묶음의 선).
- 떠 있는 패널 몸통 안 줄은 옆 여백 목록이다(면은 3.3). 서비스가 만든 떠 있는 패널 몸통은 묶는 요소에 `data-list="inset"` 을 둔다.

쓰지 않는 꼴:

| 꼴 | 대신 |
| --- | --- |
| Card 안에 List · ListItem(제목 · 버튼 · 다른 컴포넌트와 줄을 한 카드에) | List `variant` + `title` · `actions` |
| 리스트 카드 안 버튼 줄(줄 사이 · 끝 줄 아래 「추가」) | 제목 줄 오른쪽 `actions` · 끝 줄 ListItem `action` |
| 리스트 카드 안 세그먼트 · 찾기 | 카드 밖 위 |
| 카드 없이 화면 바탕 위에 떠 있는 줄 | List `variant="card"` |
| 카드 안 제목과 줄을 공백만으로 나눔 | 카드 밖 제목 또는 헤더 띠 |

### 6.2 줄 값

- 목록에 크기 설정(md · lg)은 없다. 줄 높이는 안에 든 것(앞 칸 · 아바타 크기 · 글 줄 수)에 따라 스스로 높아진다.
- DS 가 주는 기본 줄 여백은 폰 하나 · PC 하나다 — 놓인 곳(리스트 카드 · 카드 없는 묶음 · 옆 여백 목록 · 혼자 쓴 줄)과 관계없이 같고 좌우 여백만 놓인 곳이 정한다(아래 표 다음 줄). 다른 높이가 필요하면 쓰는 쪽이 바꿀 수 있다.
- 카드 여백은 0 이고 줄이 여백을 가진다 — 첫 줄 글 위 = 끝 줄 글 아래.

| | 줄 좌우(리스트 카드 · `plain`) | 줄 위아래 | 글 한 줄 | 앞 칸 · 앞 칸 ↔ 글 | 앞 칸 + 한 줄 | 앞 칸 + 두 줄 |
| --- | --- | --- | --- | --- | --- | --- |
| 폰(639 이하) | 16 | 8 | 52 | 44 · 12 | 64(앞 칸 44 + 위아래 10) | 64(앞 칸 44 + 위아래 10 — 글은 8 + 제목 24 + 4 + 설명 16 + 8 = 60 · 앱 안(`data-platform="mobile"`)은 설명 14 / 20 이라 글도 64) |
| PC | 24 | 10 | 44 | 36 · 12 | 60(앞 칸 36 + 위아래 12) | 60(10 + 제목 20 + 4 + 설명 16 + 10 = 앞 칸 36 + 위아래 12) |

- 줄 좌우는 놓인 곳마다 다르다 — 리스트 카드 · 카드 없는 목록(`plain`)은 위 표(폰 16 · PC 24), 묶음 없이 혼자 쓴 줄은 폰 · PC 모두 16, 옆 여백 목록(떠 있는 패널 몸통 · `data-list="inset"`)은 8 이고 줄 면이 몸통 여백 밖으로 8 나가므로 글은 몸통 여백 선(9.4)에 선다.
- 조직도 고르기 줄도 같은 값이다(8절).
- 설명 줄에 태그(`subMeta` · `Tag size="sm"` 20)가 있으면 그 줄이 20 이 되어 PC 64(10 + 20 + 4 + 20 + 10) · 폰 64(8 + 24 + 4 + 20 + 8)다(기본 크기 태그 24 면 68).
- 앞 칸 그림(아이콘 원 · Avatar)이 있는 줄이 하나라도 있으면 모든 줄의 최소 높이가 앞 칸 + 한 줄 높이다. 글이 여러 줄인 줄만 더 크다.
- 줄 안 체크 · 라디오 · 스위치는 줄 높이를 밀지 않는다. 줄 높이는 글 줄 수가 정하고, 누르는 면 44 는 줄 안에서 위아래로 넓힌다.

### 6.3 앞 칸 · 끝 칸

- 앞 칸은 폭이 하나다(폰 44 · PC 36). 아바타 · 아이콘 원은 칸 폭을 채우고(이름 글자 폰 16 · PC 14 · 아이콘 그림은 지름의 절반), 체크 · 라디오 · 작은 아이콘은 칸 가운데에 둔다. 줄 글 시작선(72 — 폰 16 + 44 + 12 · PC 24 + 36 + 12)이 모든 줄에서 같다(1.3).
- 목록 앞 칸 아바타(Avatar · 아이콘 원)은 32 · 36 · 40 · 44 다(Avatar `xs` 24 는 작은 표시용이라 앞 칸에 쓰지 않는다). 상태 점은 지름의 30%(최소 8)이고 둘레에 바탕색 링 2 를 두르며 원의 오른쪽 · 아래로 1 나간다.
- 앞 칸이 섞일 때 — 한 목록은 모든 줄에 앞 칸을 두거나 모두 두지 않는 것이 먼저다. 섞이면 앞 칸이 없는 줄도 같은 폭을 비워, 모든 줄의 글과 줄 사이 선이 줄 글 시작선에서 시작한다. 앞 칸이 하나도 없는 목록은 글과 선이 왼쪽 여백 선에서 시작한다.
- 끝 칸 — 컴포넌트의 오른쪽 끝은 오른쪽 여백 선(= 줄 사이 선의 끝)이다. 셰브런만 그 선보다 2 왼쪽이다(1.3).
- 끝 칸에 컴포넌트가 둘이면(태그 + 셰브런 · 값 + 셰브런) 한 묶음으로 같이 움직인다. 체크 · 라디오 박스와 셰브런은 오른쪽에 둘 중 하나만 둔다.
- 줄의 상태 표(결과 태그)는 셰브런이 있으면 끝 칸(`trailing` — 셰브런 앞)이다. 셰브런 없이 제목 줄 오른쪽에 시각(`meta`)이 있는 줄만 설명 줄 오른쪽 끝(`subMeta`)에 둔다.
- 높은 줄 — 글이 한두 줄이면 앞 칸 · 끝 칸 · 셰브런을 줄 전체의 가운데에, 세 줄 이상이면 앞 칸 · 끝 칸 · 셰브런 · 체크를 글의 위 끝에 맞춘다. 여러 줄 글 옆의 아이콘 · 닫기(Banner · Toast)는 첫 줄 가운데에 둔다.
- 배너(Banner) 한 줄 — 설명이 없는 배너는 좁은 폭에서도 아이콘 · 제목 · 행동 · 닫기를 한 줄에 두고 세로 가운데에 맞춘다(제목이 길면 제목만 줄을 바꾼다). 설명이 있는 배너는 좁으면(배너 폭 440 이하) 행동이 글 아래 줄 오른쪽으로 간다. 배너의 아이콘은 배너 왼끝 12(테두리 1 + 안 여백 11)에 서서 같은 양식의 입력 필드 글 시작(칸 왼끝 12)과 한 선이고, 행동 · 닫기는 오른쪽 끝이다.

### 6.4 줄 사이 선 · line

- 줄 사이 선은 줄 글 시작선부터 오른쪽 여백 선까지다(앞 칸이 하나도 없는 목록은 왼쪽 여백 선부터 — 6.3). 앞 칸 밑으로 긋지 않는다(앞 칸이 없는 줄도 그 앞을 비워 둘 뿐 선의 시작은 줄 글 시작선). 색은 줄 사이 선(`--color-border-row` · 2.2)이고 회색 테두리보다 한 단 옅다.
- 단계(`depth`)가 다른 두 줄 사이의 선은 둘 가운데 덜 들여쓴 줄의 줄 글 시작선에서 시작한다 — 위 줄 → 하위 줄은 위 줄의 줄 글 시작선, 하위 줄끼리는 하위 줄의 줄 글 시작선, 하위 줄 → 다음 위 줄은 위 줄의 줄 글 시작선. 선 끝(오른쪽 여백 선) · 줄 높이 · 면은 단계와 관계없다.
- `line` 은 같은 값 셋(`none` · `horizontal` · `vertical` — 형 `Line`)을 받는다: List · Sidebar · Checkbox · CheckboxGroup · Radio · RadioGroup · DescriptionList(고르기 줄 · DescriptionList 는 none · horizontal · 줄마다 카드는 none · vertical). vertical 은 단계 안내선이다. 표의 선은 9.3, 트리의 선은 7절이다.
- 목록의 선은 묶음(List `line`)이 정하고 하위 줄도 따른다 — 줄마다 다르게 두지 않고, 한 목록에 가로선과 세로선을 함께 두지 않는다. 안 주면 놓인 꼴의 기본이다(한 카드 · 패널 밖 카드 없는 목록 가로선 · 옆 여백 목록 · 줄마다 카드 없음). 세로선(`vertical`)이면 위 줄 사이 가로선도 없다.
- 선 값을 바꿔도 글 시작 · 줄 높이 · 컴포넌트 폭은 그대로다. 선 때문에 padding · margin 을 바꾸지 않는다(서비스가 만든 목록도 같다).
- 단계 들여쓰기는 32(폰 24 · `--spacing-2xl`) 하나다. 선 값과 관계없다. 줄마다 카드는 글 대신 카드를 단계만큼 들여 놓고(카드 안 줄 글 시작선은 맨 위 카드와 같음) 세로선은 카드 밖 들여쓴 틈 가운데에 하위 카드 묶음의 위에서 아래까지 한 줄로 긋는다.
- 안내선(세로선)은 위 단 표시(셰브런 · 박스 · 앞 칸)의 가운데에 서고, 아래 단 줄 면과 4 띄운다. 첫 자식 줄에서 위 단 줄 면 아래 2 에 시작해 마지막 자식 줄 아래 끝에서 끝난다. 색은 줄 사이 선이다.
- 표의 칸 사이 세로선(Table `line="grid"`) 양옆에는 칸 여백 12 를 둔다(칸 좌우 여백 12). Table 고르기 칸(첫 칸 체크)도 같다 — 다음 칸 글은 체크 칸 뒤 12 에서 시작한다. 목록 안내선과 줄 면 사이는 위 줄대로 4 다.

## 7. 트리

- 쓰는 곳은 PC 다. 폰의 조직도는 카드 꼴이다(8절).
- 줄 32 · 한 단 24(폰 20 — `--spacing-xl`) · 셰브런 칸 = 한 단이다. 터치(`pointer: coarse`)에서는 줄만 44 다.
- 깊이에 한도를 두지 않는다. 단마다 한 단씩 들이고, 이름은 한 줄 + 「…」이다. 들여쓰기가 놓인 칸보다 넓어지면 가로로 스크롤한다.
- 줄 칸의 기하 — 줄 칸 왼끝은 트리 왼끝에서 8 + 단 × 한 단, 오른끝은 트리 오른끝에서 8 안이다. 셰브런 칸은 줄 칸 왼끝 2 뒤(트리 왼끝에서 10 + 단 × 한 단)에서 시작하고, 이름은 셰브런 칸 뒤 2 에서 시작한다(체크박스 · 아이콘이 있으면 그 칸 뒤).
- 선은 `line` — none(기본) · vertical · elbow(꺾은 가지) · horizontal(줄 사이 선)이다.
  - vertical — 세로선은 위 단 셰브런 칸 가운데에 서고, 첫 자식 줄 위 2 아래에서 시작해 마지막 자식 줄에서 끝난다. 세로선과 아래 단 면 사이는 9(폰 7)다.
  - elbow — 세로선은 마지막 자식 줄 가운데까지 내려오고 줄마다 가로 가지를 낸다. 가지 끝은 하위가 있는 줄이면 펼친 셰브런 그림 4 앞, 끝 마디면 이름(체크박스 · 아이콘) 4 앞에서 멈춘다.
  - horizontal — 줄 사이 선은 6.4 를 따른다. 위 · 아래 두 줄 가운데 덜 들여쓴 줄의 셰브런 칸 왼끝(트리 왼끝에서 10 + 단 × 한 단)에서 시작해 줄 면 오른끝 2 안에서 끝나고, 맨 위 줄 위에는 없다. 선과 줄 면 사이는 1 이다.
- 줄 면은 셰브런까지 한 면이다 — 누르면 고르기 + 펼치기, 고른 줄을 다시 누르면 접기. 선과 겹치지 않게 줄 32 안 위 2 · 아래 1 을 비우고(면 높이 29), 네 선 꼴 모두 같은 박스다(안쪽 둥근 면).
- `multiple`(체크박스)에서 줄 누름과 박스 누름이 다른 동작인 줄은 박스가 제 면(28 · 둥근 모서리)을 갖는다 — 하위가 있는 줄은 줄 누름이 펼침 · 접힘이고 박스 누름(Space)이 고르기다. 끝 마디는 줄 누름도 고르기다. `active`(지금 줄)를 함께 쓰면 줄 누름 · Enter 는 지금 줄이 되고, 모든 줄의 박스와 하위가 있는 줄의 셰브런이 제 면을 갖는다(셰브런 면 28 · 폰 24 — 셰브런 누름은 펼침 · 접힘). 박스 · 셰브런에 올리거나 누르는 동안 줄 면은 칠하지 않는다.
- 앞쪽 차례는 셰브런 → 체크박스(`multiple` · 박스 20 + 이름까지 8) → 아이콘(`icon` · 16 + 이름까지 6) → 이름이다. 체크박스는 셰브런 뒤에만 둔다. 아이콘이 없는 줄도 아이콘 칸을 비워 이름 시작이 같다.
- 내릴 때 위 단 — 지나온 위 단을 위에 경로 한 줄로 붙인다(`stickyPath` · 높이 = 줄 하나 32(터치 44) · 자리를 차지하지 않고 겹침 · 글 시작은 맨 위 단 셰브런 칸 왼끝 · 글자 12 · 내렸을 때만 보임 · 스크롤 칸 안에 둘 때만 붙음). 넷을 넘으면 처음 · 「⋯」 · 끝 둘을 보인다. 경로 줄이 보이는 동안은 그 아래에 그림자를 두고 놓인 칸의 위 흐림은 끈다 — 아래 끝 흐림은 그대로다(9.6).
- 폭 · 높이는 트리가 정하지 않고 놓인 칸을 따른다.
- 펼침은 하위 줄 묶음의 높이만 열리고 줄은 제자리다(3.4).

## 8. 조직도 고르기

조직도에서 부서 · 사람을 고를 때는 OrgPicker 를 쓴다. 직접 만든 트리나 CheckboxGroup 으로 짜지 않는다.

| | 좁은 꼴(폰 · 놓인 칸 752 미만) | 넓은 꼴(PC · 놓인 칸 752 이상) |
| --- | --- | --- |
| 꼴 | 카드 꼴. 부서로 들어가면 옆으로 밀린다 | 세 칸(기본) — 조직도 트리 · 가운데 카드 · 고른 사람이 같은 폭(칸 최소 240 · 큰 모달 폭 1032 에서 320 · 사이 16) · 세 칸 높이 같음(칸마다 몸만 스크롤 · 헤더 띠 고정) · 자리가 줄면 세 칸이 함께 준다. 큰 모달은 Modal `width={1032}`(칸 320 × 3 + 사이 16 × 2 + 몸통 여백 20 × 2). 폰(폭 639 이하)이거나 놓인 칸 폭이 752 미만(창 sm · md · 드로어 md · PageShell 기본 단)이면 좁은 꼴. `layout="auto"` 는 놓인 칸 992 이상일 때만 세 칸 · `layout="narrow"` 는 늘 좁은 꼴 |
| 트리 | 없음 | 세로선(`line="vertical"`) 있음 · 체크박스 없음 · 부서만 · `fill` 이면 경로 한 줄(`stickyPath`) |
| 고른 것 | 고른 것 띠 — 0명이면 접혀서 자리를 차지하지 않고, 고르면 펼쳐진다. 다섯 칸까지 한 칸씩 보이고(누르면 빠짐), 넘으면 요약 줄(겹친 아바타 + 「n명」 · 누르면 고른 목록) 하나로 바뀐다 | 고른 사람 칸 |

- 카드 헤더 한 줄에 경로와 「전체 선택」을 둔다 — [글 · 박스] 차례이고 박스 오른끝은 오른쪽 여백 선(아래 사람 줄 체크박스의 오른끝과 같은 선)이다. 헤더 띠 안 높이는 32(앱 안 36)이고 위아래는 목록 헤더 띠 값(폰 12 · PC 10)이다. 위 칸(찾기 · 고른 것 띠) ↔ 카드 16 · 찾기 ↔ 띠 12 다.
- 사람 줄은 끝에 체크박스(한 사람 고르기 `multiple={false}` 는 라디오), 부서 줄은 셰브런 하나다. 부서 줄에도 둘째 줄(명수 · 고른 수)을 둔다. 줄 값은 목록과 같다(6.2).
- 부서 전체를 고를 때는 부서로 들어가서 「전체 선택」을 누른다.
- 좁은 꼴은 오른쪽으로 쓸면 한 단 위로 간다(보기 좌우 넘김 기준 그대로 · 고른 목록이면 조직도로 · 시트 · 창 안에서도). 맨 위 · 찾기 결과에서는 없고 왼쪽(앞으로)은 없다. 키보드(←) · 경로 누름은 그대로다. 넓은 꼴은 쓸기가 없다.
- 검색 필드는 늘 둔다(`searchable` 기본 true) — 부서만 있는 작은 조직도처럼 찾을 것이 없을 때만 `searchable={false}` 로 끈다.
- 찾기는 부서 줄 → 이름 · 직위가 맞은 사람 → 소속 조직 이름만 맞은 사람 차례다. 조직 이름으로 찾으면 그 조직 아래 사람이 모두 나온다. 넓은 꼴은 지금 부서 아래에서 찾는다 — 조직도 칸에서 부서를 누르면 찾는 글은 남고 결과가 그 아래로 좁혀지며, 헤더 띠 「<부서> 안 · 결과 n」 옆 「전체에서」로 범위를 맨 위로 넓힌다. 범위 부서 자신과 그 위 부서 이름은 맞추지 않는다(범위 안 모두에 맞으므로). 좁은 꼴은 늘 전체 조직에서 찾는다.
- 고른 사람 띠와 목록은 고른 순서대로다.
- 고른 목록은 넓은 꼴과 좁은 꼴이 같은 것이다. 「전체 선택」으로 고른 부서를 펼쳐 한 사람씩 뺄 수 있다(사람마다 제외 · 포함 — 줄이 남은 채 바뀌는 켜고 끄기). 낱개로 고른 사람 줄 끝은 ✕ 빼기 버튼이다(고른 것 띠의 ✕ 와 같은 꼴 · 화면 읽기 이름 「○○○ 빼기」). 넓은 꼴 고른 사람 칸은 묶음 줄을 누르면 펼치고 접으며(끝에 셰브런 표시) 빼기만 ✕ 버튼이고 묶음 부제가 「3/4명」이며, 뺀 사람은 부제에 「직위 · 제외」를 단다. 좁은 꼴은 묶음 줄 끝의 「펼치기」 · 「접기」 버튼(ghost sm)로 펼치고(줄은 누르지 않음) 묶음 부제가 「4명 가운데 3명」이며, 뺀 사람은 「제외」 태그(sm)를 단다.
- 자료에 있는 것을 보인다(사람이 있으면 사람 줄). 값은 끝 줄 id(사람 · 사람이 없는 조직도면 부서)다. 한 사람만 고르면 `multiple={false}`(값은 id 하나 또는 null)다.
- 고를 수 없는 사람은 `disabled` + `note`(까닭)로 둔다.
- 한 사람을 골라 그 사람의 권한 · 설정을 바꾸는 쪽(사람별 권한)은 한 사람 고르기(`multiple={false}`)에 `detail` 을 준다 — 넓은 꼴은 셋째 칸이 상세(세 칸 1 : 1 : 1.5 · 카드), 좁은 꼴은 사람 줄 끝이 셰브런이고 누르면 같은 카드 안에 상세가 밀려 들어온다(끝에서 끝 · 상세의 헤더 · 도구 줄은 제자리이고 줄 칸만 스크롤 · 위 검색 필드 접음 · 뒤로 = 「‹ 조직도」 · 오른쪽 쓸기 · ←). 상세 패널은 `AccessPanel` 이고 놓인 꼴(`variant`)은 OrgPicker 가 넘긴다. 사람 사진은 `OrgPerson.src` 로 받고, 보이는 줄만 늦게 채우는 훅은 OrgPicker · OrgPickerModal 의 `ref`(뿌리)에 붙이며 AccessPanel 헤더 아바타는 `person.src`(detail 이 넘기는 사람 그대로)를 쓴다.
- 창으로 고를 때는 `OrgPickerModal` 이다 — PC 큰 모달(1032 · 세 칸 · [취소][완료]) · 폰 꽉 찬 시트(아래 「완료」). 안에서 고른 값은 「완료」 때만 `onConfirm` 으로 넘기고, 취소 · ✕ · 바탕 · Esc 는 값을 그대로 둔다(바꾼 채 닫으면 확인 모달). 서비스가 Modal · BottomSheet 에 OrgPicker 를 직접 넣어 짜지 않는다.
- 화면 · 시트 · 창을 채울 때는 `fill` — 몸통 높이를 채우고 카드 몸만 스크롤한다(Modal 은 `height` 를 준다). 한 사람 팝오버는 크기를 정한 박스에 `layout="narrow"` + `fill` 이다.
- 옛 설정 `line` · `defaultExpanded` · `sticky` · `size` 는 받지만 쓰지 않는다. 새 코드에 쓰지 않는다.

## 9. 그 밖의 컴포넌트

### 9.1 양식 칸 · 이름표

- 입력 필드의 면 — 양식의 칸은 테두리(`variant="outline"` · 기본), 표 · 목록 위 찾기 · 조건 칸은 회색 면(`variant="soft"` — FilterBar 안에서는 설정 없이), 직원이 직접 채우는 신청 · 등록 양식(관리 화면이 아닌 곳)은 밑줄(`variant="underline"`)이다. 읽기 전용 · 복사만 하는 칸은 TextField `readOnly` 다(`outline` 칸에서 회색 면 · 또렷한 글자 · 고르기 · 복사 됨). `filled` 도 같은 꼴 · 같은 동작(입력 막음)이다.
- 이름표는 칸 위 한 자리다(`label` · 이름표 ↔ 칸 4). 예외는 FieldGroup `orientation="inline"`(이름표가 옆)과 고르기 컴포넌트(Checkbox · Radio 는 박스 오른쪽에 이름 · Switch 는 이름 왼쪽 · 스위치 오른쪽)이다.
- 이름표가 옆이면(FieldGroup `orientation="inline"` — 폭 640 이상에서만 옆이고 639 이하는 위 · DescriptionList `orientation="horizontal"`(기본)) 이름표 칸 폭은 그 묶음에서 가장 긴 이름표(상한 40%)이고 이름표 ↔ 값은 12 다.
- DescriptionList `columns` 는 최대 단 수다. 실제 단 수는 놓인 칸의 폭으로 정하며 한 단 최소 폭은 280 이다.
- 칸 안에 이름을 두지 않는다. 기간 칸의 시작 · 종료는 비었을 때의 자리 글(「시작일 – 종료일」)과 두 칸 사이 표시로 가른다.
- 자리 글(`placeholder`)은 이름표를 대신하지 않는다. 이름표가 보이지 않는 칸(검색 필드)에는 `aria-label` 을 준다.
- 검색 필드는 `<TextField type="search">` 다 — 앞 돋보기 · 지우기 버튼 · 키보드 「검색」 키가 따라온다. 자리 글은 찾는 대상을 명사로 나열한다(「이름 · 부서 · 직위」). 입력 지연 · 결과 목록은 서비스가 둔다.
- 양식은 칸마다 폭을 줄이지 않고 단 폭을 정한다(1.5).
- 여러 줄 칸(`multiline`)은 3줄에서 시작해 내용만큼 늘어나고 12줄을 넘으면 칸 안에서 스크롤한다. 높이를 정할 때는 `height`(숫자는 px · 글은 CSS 길이)다 — 처음부터 그 높이이고 넘치는 내용은 칸 안에서 스크롤한다.

### 9.2 고르기 · 달력 · 시각

- 작은 선택은 체크 줄이나 세그먼트로 한다. 큰 카드로 만들지 않는다. 세그먼트는 늘 하나가 골라져 있다. 선택지 수로 고르는 법은 11.4 「값 고르기」.
- 입력 필드 모양인데 누르면 모달 · 시트를 여는 칸(받는 사람 · 대상 고르기)은 Dropdown `onClick` 이다 — 칸 모양 · 이름표 · 도움말 · 오류 · 끝 셰브런은 고르기 칸과 같고, 칸 글은 `value`(고른 값 요약 글 — 「인사실 외 3명」) · 없으면 `placeholder` · `options={[]}` · 창은 서비스가 연다(Enter · Space 도 · 화면 읽기 「대화 박스 열림」 aria-haspopup dialog).

```jsx
<Dropdown label="받는 사람" options={[]} value={summary} placeholder="부서 · 이름으로 선택" onClick={() => setOpen(true)} />
```

- DatePicker · TimePicker 는 여는 꼴 셋을 `opener` 로 고른다.

| `opener` | 꼴 | 쓰는 곳 |
| --- | --- | --- |
| `field`(기본) | 입력 필드 · 끝 달력(시계) 아이콘 | 양식 칸 |
| `button` | 테두리 버튼 결 · 앞 아이콘 + 값 · 내용 폭 | 필터 줄 · 툴바 |
| `text` | 테두리 없는 글 · 앞 아이콘 · 셰브런 없음 · 올리면 밑줄 | 제목 줄 · 문장 안 |

- `trigger`(서비스가 그린 여는 버튼)는 이 셋에 없는 꼴에만 쓴다.
- 기간을 앞뒤로 넘기는 칸(‹ 칸 ›)은 양식 칸이면 DatePicker `nav`, 화면 헤더의 기간 넘기기(보조 글 · 「이번 주」 버튼)면 PeriodNav 다. `nav` 의 [‹ 칸 ›] 은 PeriodNav 가 그린다 — 화살표 사이 6 · 끝이면 꺼짐 · ← → 키로 한 단위 · 끝에 닿아 꺼진 화살표의 포커스는 칸으로. 다른 것은 가운데 칸(입력 필드 · trigger)과 화살표 크기다. nav 버튼은 칸의 size · shape 를 따르고, 놓인 줄이 좁으면 칸이 줄고 글은 「…」.
- 닫힘 — 값 하나 mode(day · week · month · quarter · year)는 고르면 닫힌다. 기간 · 시각이 든 mode(range · day-time · range-time)는 고른 뒤에도 열려 있고 「확인」(mod+Enter)에서 `onChange` 를 한 번 부른다 — 취소 · Esc · 바깥 누름은 고르기 전 값이다. 값 하나 mode 도 확인을 받으려면 `needConfirm`.
- PC 시간 고르기 — 값은 한 번만 보인다. 가운데 줄의 숫자에서 바로 입력하고(시 두 자리를 치면 분 칸으로 · 쳐 둔 채 ⌘Enter 한 번이면 넣고 확인), 보이는 줄은 셋이다(패널 240 × 180 · 시 · 분 칸 88 · DatePicker PC 시각 다이얼도 같은 패널에 「확인」 하나). 폰은 휠 꼴이다(TimePicker 창 다섯 줄 · 달력 안 휠 세 줄).
- DatePicker 시각(day-time · range-time) PC 패널은 달력 아래 줄의 시각을 누르면 그 아래에 시각 다이얼(TimePicker PC 패널 · 「확인」 하나)이 팝오버로 뜬다. 다이얼의 오른끝은 누른 시각의 오른끝에 맞춰 달력 패널 밖으로 나가지 않는다(화면 끝에서 넘치면 뒤집는다). 달력 패널 크기는 그대로다(날짜 + 시각 368 × 419 · 기간 + 시각 368 × 461). 줄은 늘 「날짜 + 시각」이고, 다이얼에서 고르는 값이 줄에 바로 보인다(드롭다운의 여는 칸처럼). 다이얼의 「확인」은 고른 시각 그대로 다이얼만 닫고, 값은 달력의 「확인」이 낸다. 다이얼은 한 번에 하나다.
  - 닫기: 바깥 누름 · Esc 는 다이얼만 먼저 닫는다(달력은 그대로). Esc 는 연 때 시각으로 되돌리고, 다이얼 「확인」 · 휠 칸의 Enter · 바깥 누름 · 다이얼 밖으로 나간 포커스는 고른 시각 그대로 닫는다. ⌘Enter 는 다이얼이 떠 있어도 달력 전체 확인이다.
  - 키보드: Tab 차례는 달력 → 시각 누름 칸 → (열면) 시 → 분 → 확인 → 누름 칸 다음 칸이다. Enter · Space 로 열면 시 칸으로 가고, 닫으면 누름 칸으로 돌아온다(시 칸에서 Shift+Tab 도 누름 칸).
  - 폰 창 · 화면에 둔 달력은 휠(세 줄)이 아래 줄 밑에 펼쳐진다 — 폰 창에서 휠을 펴도 창이 스크롤해야 하는 패널이 되지 않게.
- 달력 아래 줄(시작 · 종료 칸)의 편집 중 링은 줄이 둘(range · range-time)일 때 달력이 바꿀 줄에만 둔다. 줄이 하나(day-time)면 두지 않는다(시각을 열면 시각 글자만 파랑).
- 「지우기」(아래 버튼 줄 · 달력 안)를 누르면 버튼이 꺼지므로 포커스는 달력의 날 칸(오늘 · 보던 달의 Tab 칸)으로 옮긴다(누른 버튼이 포커스를 가졌을 때 · 링은 키보드일 때만). day-time 은 날짜를 지우면 시각 휠 · 다이얼이 닫히고, 날짜 없이 시각만으로 값을 내지 않는다.
- 공휴일(DatePicker `holidays`):
  - 출처는 한국천문연구원 특일 정보 `https://apis.data.go.kr/B090041/openapi/service/SpcdeInfoService` · 오퍼레이션 `getRestDeInfo` 다.
  - 인증키는 서버 환경변수 `HOLIDAY_API_KEY` 에만 둔다. 서버가 불러 연 단위로 캐시한 뒤 `GET /api/holidays?year=2026` → `{ year, source: 'api', holidays: [{ date: 'YYYY-MM-DD', name }] }` 로 내려준다(`isHoliday === 'Y'` 만).
  - 화면에서는 `useHolidays` 가 보는 해의 공휴일을 해마다 한 번 불러온다 — `const { holidays, onViewChange } = useHolidays('/api/holidays')` → `<DatePicker holidays={holidays} onViewChange={onViewChange} />`.
  - `server/holidays.js` 는 미리보기 서버(`npm run dev`)용 예시다(키는 `.env` — `.env.example` 참고). 서비스는 같은 로직(`fetchYear`)을 각자 서버에 두고 같은 응답 모양으로 내려준다.

### 9.3 표

- 칸 정렬 — 글 · 상태 · 사번 · 전화는 왼쪽, 수량(건수 · 금액 · %)은 오른쪽, 헤더는 칸과 같은 쪽이다. 가운데는 짧은 기호 · 상태 칸에만 쓴다(`align: "center"`).
- 선은 `line` — `horizontal`(가로선 · 기본) · `grid`(가로선 + 칸 사이 세로선) · `none` 이다(형 `TableLine` — `vertical` 은 `grid` 의 다른 이름이라 같은 꼴). 선 값을 바꿔도 줄 높이 · 칸 폭은 그대로다.
- 줄 올림 면은 기본으로 켠다(3.3). `hover={false}` 면 누르는 줄(`onRowClick`)에만 올림 면이다.
- 표 칸은 줄을 바꾸지 않는다. 좁으면 표 안에서 가로로 스크롤한다. 긴 글 칸만 `wrap` 을 준다.
- 표 높이를 정할 때는 `stickyHeader` 와 표의 `style={{ maxHeight }}`(또는 높이를 정한 Card 안)를 함께 쓴다 — 넘는 줄은 표 안에서 세로로 스크롤하고 헤더 줄은 위에 붙으며, 넘지 않으면 내용 높이다. `stickyHeader` 만 주면 화면 높이(상단 바 아래)가 상한이고, 높이만 주면 헤더 줄도 함께 밀려 올라간다.
- 헤더 줄 높이는 몸 줄 높이와 같다(칸 위아래 8 + 줄 높이 20 = 36 · 칸 좌우 12).
- 화면 위에 놓인 Table 은 카드다(카드와 같은 투명 테두리 1 · 모서리 · 놓인 면 바탕 · 첫 칸 · 끝 칸 글 = 왼쪽 · 오른쪽 여백 선(폰 16 · 640 이상 24) — 카드 제목과 같은 선). 패널(Card · 모달 · 시트 · 드로어 · 팝오버 · 접히는 카드) 안에 놓인 표는 바탕 없이 놓인 면 그대로이고 둘레에 테두리 1(표 줄 선과 같은 선 · 모서리는 카드와 같음)을 두르며, 패널 여백 안에서 다른 내용과 같은 선에 놓인다. 헤더 줄은 어디서나 불투명 표 헤더 면이다. 놓인 자리가 꼴을 정한다 — `surface="none"` 도 패널 안에서는 같은 꼴이다. 접히는 카드(Accordion contained)도 패널이다 — 헤더 · 몸 글이 카드 왼쪽 여백 선이다.
- 칸 안에 다른 컴포넌트(Avatar · Tag · 버튼)을 둘 때는 `columns[].render` 로 넣는다.
- 표를 격자 · flex 칸 안에 두면 그 칸에 `min-width: 0` 을 준다.
- 묶음 헤더 · 칸 합치기처럼 불규칙한 표는 `<table className="ds-table ds-table--tint">` 를 직접 쓴다(헤더 줄 면은 `ds-table--tint` · 없으면 헤더 글자만). 누르는 줄은 `tr` 에 `is-click` 을 준다.
- 줄 고르기 칸(`selected`)은 목록 앞 칸 자리다 — 왼쪽 여백 선 뒤 폭 PC 36 · 폰 44 이고 체크는 가운데다. 다음 칸 글은 12 뒤 줄 글 시작선(72)에서 시작한다.
- 고른 줄에 한꺼번에 하는 행동은 `selectionActions` 다(4.2). 헤더 「전체 선택」은 지금 보이는 줄만 켜고 끈다 — 쪽을 나눈 표에서 다른 쪽에서 고른 것은 남는다.
- 정렬은 같은 값의 차례를 지킨다(내림에서도). 글 칸은 숫자 순서를 따른다(「2층」 < 「10층」).

### 9.4 겹쳐 뜨는 것

- 확인 · 짧은 입력은 Modal, 아래 시트는 BottomSheet 만이다. 넓은 화면의 상세 · 편집 · 문서 열기는 가운데 모달(Modal), 폰은 아래 시트(BottomSheet)다 — 창은 세로로 길쭉하게 두지 않고 `size` 단계에서 고른다(11.4). 뒤 화면을 계속 봐야 할 때(목록을 보며 상세를 바꿔 보기 · 표 옆 거르기 · 설정 패널)는 Drawer 다. 확인 모달 버튼 순서는 취소 · 확인이다.
- 창(Modal) 제목 · 설명 정렬은 화면 폭이 정한다 — 639 이하 가운데 · 640 이상 왼쪽. 크기(sm · md)와 관계없고, 칸 이름표는 늘 왼쪽이다. 아이콘(`icon`)은 제목 글 앞 8 에 붙은 한 묶음이고, 닫기(×)가 있어도 묶음을 밀지 않는다. 제목 줄 오른쪽에 둘 것(스위치 · 작은 버튼)은 `trail` 로 × 앞에 두고(사이 8 · 제목 요소 밖), 헤더 높이는 제목 · × 가 정한다.
- Dropdown 은 폰에서도 칸 바로 아래에 펼친다. DatePicker · TimePicker 는 폰에서 가운데 모달로 연다.
- 팝업 목록(Dropdown · Menu) 폭은 칸 폭 이상 · 가장 긴 항목만큼 · 400 까지다. 항목 글은 줄을 바꾸지 않고(5.2), 화면 끝에서는 안으로 민다.
- 헤더 아래 화면 폭 패널은 AppHeader · PageHeader `panel`(10.2)이고, 바 한 칸 아래 작은 패널은 Popover · Menu 다.
- 작성 중인 모달 · 시트는 `dirty` 를 준다. 닫으려 하면 확인 모달이 뜬다.
- 누른 동작 안에서 확인 · 알림만 받는 창은 `Modal.confirm(옵션)`(확인 `true` · 취소 · 바깥 누름 · Esc `false`) · `Modal.alert(옵션)` 으로 연다. 옵션은 Modal props 그대로(`title` · `description` · `confirmTone` · `confirmProps` · `cancelProps` · `icon`)이고, 위험한 동작은 `confirmTone: "error"` 와 동작 이름 버튼(`confirmProps: { children: "삭제" }`)다. 입력 필드 · 목록을 담는 창은 `<Modal>` 로 그린다.
- 뜬 패널(팝업 목록 · 메뉴 · 팝오버 · 날짜 · 시각 패널)은 스크롤해도 닫히지 않고 여는 칸에 붙어 움직인다. 스크롤도 막지 않는다.
- 스크림(모달 · 시트 · 드로어 · Sidebar 드로어 · 폰 날짜 · 시각 창) 누름은 닫기만 한다 — 스크림에서 시작해 스크림에서 끝난 누름에 닫으므로 그 누름이 뒤 화면에 닿지 않는다. 패널 안에서 시작해 스크림에서 끝난 끌기(글 고르기)는 닫지 않는다. 마우스 · 터치가 같다.
- 팝업 자리 잡기 · 화면 키보드 위로 올리기 · 토스트 자리 · Esc 차례 · 닫은 뒤 여는 버튼으로 포커스 되돌림은 컴포넌트가 맡는다.
- OS 기본 입력은 파일 고르기(FileField)에만 쓴다.
- 패널 몸통 — 창(Modal) · 시트(BottomSheet) · 드로어(Drawer) 몸통의 좌우 · 아래 여백은 `--spacing-lg`(PC 20 · 폰 16)다. 위 여백은 Modal 8 · BottomSheet · Drawer 0 이다. 폰(폭 639 이하)의 sm 창(`size="sm"` · 기본 — `width` · `height` 를 주지 않은 창)만 몸통이 위 8 · 좌우 · 아래 20 이고 글이 가운데다. 이 값은 카드 안 여백(폰 16 · PC 24 — 1.2)과 다르다.
- 패널 몸통의 쌓기 — Modal 본문은 덩어리 사이 16 이 들어 있다. BottomSheet · Drawer 본문은 쌓기 간격이 없으므로 서비스가 `ds-stack`(사이 16)으로 감싼다.

```jsx
<BottomSheet open={open} onClose={close} title="조건">
  <div className="ds-stack">
    <TextField label="이름" />
    <List title="부서">…</List>
  </div>
</BottomSheet>
```
- 창 · 팝업은 세로로 길쭉하게 두지 않는다. 화면 비율(가로형)이나 4:3 · 3:4 근처를 권장한다(상한은 걸지 않는다).

### 9.5 불러오기 · 빈 화면

- 0.3초 안에 끝나면 아무것도 보이지 않는다. 한번 보이면 최소 0.5초 남는다.
- 목록 · 카드는 Skeleton, 버튼 안은 Spinner(Button `loading`), 화면 위는 Loading `type="overlay"` 를 쓴다.
- 다시 받는 동안은 지난 내용을 그대로 두고 위에 진행 바만 보인다.
- EmptyState 는 `icon`(안 주면 `kind` 가 정함) · `title` · `description` · `action` 을 받는다. 아이콘 원은 무채색이고 `kind="success"` 만 `tone`(기본 success)으로 칠한다. 상태마다 고르는 kind 는 11.4 「화면 상태」.
- 빈 화면을 겸하는 파일 놓는 칸은 FileField `variant="drop"` 에 `title`(아이콘 아래 굵은 제목 — EmptyState 제목과 같은 글)을 주고 `placeholder` 를 그 아래 설명으로 쓴다. 놓는 칸이 빈 자리를 채워야 하면 `height`(STYLE 1.4 크기 값 — 안의 것은 가운데 · 안 주면 최소 132)로 높이를 정하고, 폭 · 가운데 놓기는 감싸는 칸이 정한다.

### 9.6 스크롤 바

- 스크롤 바는 내용을 밀지 않고 위에 겹쳐 뜬다. 트랙은 투명하고 핸들만 보인다(굵기 6 · `--color-text-tertiary` — 핸들에 올리거나 끌면 굵기 8 · `--color-text-secondary`. 라이트에서는 두 색이 같아 굵기만 바뀐다). 바가 생겨도 어떤 컴포넌트도 밀리지 않고, 줄 면 · 헤더 띠가 칸 끝에서 끝까지 간다.
- 핸들은 굴릴 때 · 칸에 올렸을 때 · 끄는 동안 보이고 쉬면 옅게 사라진다(동작 줄이기면 바로). 핸들을 끌면 스크롤하고, 휠 · 키보드 · 터치 · 화면 읽기 · 찾기는 네이티브 스크롤 그대로다.
- 고정 헤더 줄 아래에서 시작한다 — 칸 안에 고정된 헤더(Table `stickyHeader`)가 있으면 그 아래에서, 문서 핸들은 붙은 상단 바(AppHeader · 폰 PageHeader `sticky`) 아래에서 시작한다. 모달 · 시트로 스크롤이 잠기면 숨는다.
- 마우스 기기(`(hover: hover) and (pointer: fine)`)가 아니면(터치 등) 기기 표시기(네이티브)를 그대로 쓴다. 문서 스크롤도 그대로다(당겨서 새로 고침 · 앞뒤 이동 스크롤 복원 · `#주소`).
- DS 몸통(Drawer · BottomSheet · Modal · Sidebar · Menu · Dropdown 목록 · Popover · 헤더 펼침 패널 · 높이를 정한 Card · Table · CodeBlock)은 스크롤 칸(ScrollArea)이다. 서비스가 만든 스크롤 칸은 `<ScrollArea>` 를 쓴다 — 크기(높이 · flex)는 감싸개에, 안쪽 여백은 보는 칸(`viewportClassName`)에 준다.
- 가로로 넘기는 한 줄(경로 칸 · 칩 띠)은 `<ScrollArea axis="x" bar={false} fade>` 다. 바 없이 넘친 쪽 가장자리가 옅어지고, 끝을 보여야 하면 `align="end"`.
- 넘친 내용이 선(고정된 헤더 · 칸 끝 선) 밑으로 들어갈 때는 그 선을 가진 쪽에 그림자를 두고, 그 밖의 가장자리는 흐림(fade)으로 처리한다(Dropdown 여럿 고르기의 「전체」 줄 · 상단 바 올림은 선 밑이라 그림자, 목록 아래 끝은 흐림). 같은 색으로 이어진 면(화면 바탕 색 폰 막대 — PageHeader `surface="none"`)은 선이 없으므로 그 아래도 흐림이다 — `lift` 를 주지 않으면 PageHeader 가 바탕을 보고 고른다(card shadow · none fade).
- 서비스는 스크롤바를 따로 꾸미거나 숨기지 않는다(`scrollbar-*` · `::-webkit-scrollbar` 를 쓰지 않음). 바를 숨긴 칸이 필요하면 ScrollArea `bar={false}` 다.

### 9.7 코드 블록

- 코드 · 설정 글을 보이거나 복사하게 할 때는 CodeBlock 이다. 문법 강조는 DS 안에 들어 있어 따로 설치하지 않는다 — `language` 를 주고, 고를 수 있는 언어는 14절 CodeBlock 에 있다.
- 한 줄 값 복사는 TextField `readOnly`(9.1), 글 안의 짧은 이름은 `<code>` 다.

## 10. 화면 틀

### 10.1 폭마다 이동 · 격자

화면 사이 이동은 폭마다 한 가지다. 같은 메뉴를 위 탭과 옆 메뉴로 두 번 보이지 않는다.

| 폭 | 화면 사이 이동 | 상단 바 |
| --- | --- | --- |
| 1024 이상 | 왼쪽 Sidebar | AppHeader |
| 640 ~ 1023 | 아래 TabBar | AppHeader |
| 639 이하(폰) | 아래 TabBar | PageHeader |

- 폭 단계는 sm 640 · md 768 · lg 1024 · xl 1280 이다. DS 값이 바뀌는 경계는 639/640 · 1023/1024 · 1280 이고, md 768 에서 바뀌는 DS 값은 없다. 미디어 쿼리에는 숫자로 쓴다.
- 격자는 폰 4칸 · 640 이상 8칸 · 1024 이상 12칸이다(`--grid-columns`). 칸 사이 `--grid-gutter` 는 16 · 16 · 24, 화면 좌우 여백 `--page-margin` 은 16 · 24 · 32 이고 1280 이상은 40 이다. DS 컴포넌트는 `--grid-columns` · `--grid-gutter` 를 쓰지 않으며, 서비스가 격자를 짤 때 쓴다: `grid-template-columns: repeat(var(--grid-columns), minmax(0, 1fr)); gap: var(--grid-gutter);`.
- 화면 전체가 가로로 스크롤하지 않게 한다. 가로로 넘기는 것은 표 · 코드 블록 · 한 줄 띠(경로 칸 · 칩 띠 — ScrollArea `axis="x"` · 9.6)뿐이다. 폭 360 에서 화면 가로 스크롤이 생기지 않아야 한다.
- 위쪽 가로 탭으로 화면 사이 이동을 만들지 않는다. Tabs 는 한 화면 안의 보기 전환에만 쓴다.
- 이동할 화면이 하나뿐인 서비스는 Sidebar · TabBar 를 두지 않는다.
- 화면이 다섯을 넘거나 묶음(`sections`)이 있는 서비스는 1024 미만에서 TabBar 를 두지 않고 같은 Sidebar 를 드로어(`open` · `onClose` · 단축키는 `onOpen`)으로 연다. `swipeOpen` 을 켜면 화면 가운데를 오른쪽으로 쓸어서도 연다(기본 꺼짐 · iOS 왼쪽 끝 40px 은 뒤로 쓸기 몫 · 입력칸 · 옆으로 넘치는 칸 · 차트 그림 · 쓸기 구역 · 떠 있는 패널이 열린 동안은 받지 않음). 여는 ≡ 버튼은 PageHeader `lead` 에 둔다 — 639 이하는 폰 바 왼쪽, 640 ~ 1023 은 본문 제목 줄 위 줄에 놓인다. AppHeader 는 `lead` 를 받지 않는다. 본 메뉴와 성격이 다른 줄(관리 · 설정)은 `bottomItems` 에 둔다.
- TabBar 는 1024 이상에서 저절로 숨지만, Sidebar 는 `open` 을 주지 않으면 폭과 상관없이 펼친 칸으로 그려진다(`open` 을 주면 1023 이하에서 드로어가 된다). TabBar 를 쓰는 서비스는 1024 미만에서 Sidebar 를 넘기지 않는다:

```jsx
const wide = useMedia("(min-width: 1024px)");
<PageShell
  sidebar={wide && <Sidebar items={nav} current={current} onNavigate={go} />}
  bottom={!wide && <TabBar items={nav} current={current} onNavigate={go} />}
/>;
```

### 10.2 화면 틀 · 상단 바

- 넓은 화면은 PageShell 로 짠다. 왼쪽 칸(`sidebar` — Sidebar)이 창 위에서 아래까지 한 칸이고 본문과 따로 스크롤한다. 상단 바(`header` — AppHeader)는 왼쪽 칸 오른쪽에서 시작하고, 왼쪽 칸 맨 위 표 줄은 상단 바와 높이(56)가 같다. AppHeader 를 PageShell 밖 위에 따로 두지 않는다.
- 폰 화면도 PageShell 로 짠다: 상단 바(`header`) · 본문 · 본문 아래 문구(`footer`) · 아래 줄(`bottom` — BottomBar · TabBar).
- PageShell 안의 상단 바(AppHeader · 폰 PageHeader)는 늘 붙는다. 상단 바가 필요 없는 화면은 `header` 를 비운다(PageShell `sticky` 는 없어짐 — 받되 쓰지 않음). 스크롤 기준(`scrollRef`)은 PageShell 에 한 번 주고, 안의 AppHeader · PageHeader · TabBar 는 따로 받지 않으면 그 값을 따른다. AppHeader · PageHeader 의 `sticky` 는 PageShell 밖에서 쓸 때만이다.
- 위 바는 화면에 하나다 — 넓은 화면(640 이상)은 AppHeader(서비스 바 · 앱에 하나 — 서비스 · 화면 이름 · 경로 · 찾기 · 알림 · 내 정보)가 위 바이고, PageHeader 는 그 아래 본문 맨 위 제목 덩어리(화면 제목 · 설명 · 그 화면의 행동 버튼 · 뒤로 ‹ 는 제목 왼쪽 같은 줄)다. 넓은 화면 PageHeader 는 기본이 화면 바탕 위(`surface="none"` · 글 시작 = 본문 시작)이고 붙지 않는다 — 카드 면이 필요하면 `surface="card"`. 폰(639 이하)은 AppHeader 를 두지 않고 PageHeader 가 위 바다(기본 카드 면 · `surface="none"` 이면 화면 바탕 색 막대).
- 라우터 레이아웃에 PageShell 을 한 번 두면 `screenKey={location.key}` 를 준다 — 화면이 바뀔 때 본문 들어옴이 이 값으로 다시 돈다. 화면마다 PageShell 을 그리면 주지 않는다. 들어옴을 끄려면 `motion={false}` 다.
- 상단 바의 행동 버튼(`actions`)는 AppHeader · PageHeader 가 같은 꼴(`Action` — `label` · `icon` · `variant` · `badge`(아이콘 버튼에만) · `onClick`)을 받는다. AppHeader 는 아이콘이 있으면 아이콘 버튼, PageHeader 는 첫 칸이 주 버튼이다.
- AppHeader 는 지금 화면 이름(`title`) · 경로(`breadcrumb`) · 찾기(`onSearch`) · 알림(`actions`) · 내 정보(`user`)를 담는다. 오른쪽 칸 `trail` 에는 찾기 앞에 놓을 작은 조각(세그먼트 하나)만 둔다. 높이는 56(`--header-height`)으로 고정이다. 화면 행동 버튼은 본문 헤더 줄에 둔다. 고정 바는 위 안전 영역만큼 비운다.
- 상단 바(`lift="shadow"` 기본 · PageHeader 는 `surface` 를 따름)는 맨 위에서는 선 · 그림자가 없고, 내용이 밑으로 지나가면 뜬 것을 알린다 — 폰(639 이하 · PageHeader 폰 꼴 · AppHeader)은 그림자(`--shadow-sm`)만, 넓은 화면은 아래 선(`--tone-gray-border`) + 그림자다. 다크는 검정 화면 위에서 그림자가 보이지 않으므로 폰도 아래 선 + 그림자다. 바뀔 때는 `--transition-normal` 이다.
- 붙은 상단 바 아래에 붙는 서비스 칸(옆 칸 · 띠)의 `top` 은 `calc(var(--header-height) + var(--safe-t, env(safe-area-inset-top, 0px)))` 다. 같은 값의 다른 토큰을 빌려 쓰지 않는다(값이 56 으로 같은 `--size-control-3xl` 을 쓰지 않음).
- 본문 옆에 붙는 칸(미리보기 · 요약 · 고른 목록)은 PageShell `aside` 다 — 1024 이상 본문 옆(`asideWidth` 기본 320 · `asidePosition` `end` 오른쪽 · `start` 왼쪽)에 놓이고 상단 바 아래에 붙어 넘치면 칸 안에서 스크롤한다. 1024 미만은 한 칸(`end` 는 본문 아래 · `start` 는 본문 위)이다. 본문 ↔ 옆 칸은 구역 사이(1.2)이고 `wide` 는 두 칸을 합친 줄의 상한이다(안 주면 본문 600 + 옆 칸 + 사이 32(`--spacing-2xl`) · 화면 좌우 여백 `--page-margin` 은 따로). 두 칸 격자를 서비스가 따로 짜지 않는다.
- 상단 바 펼침 — 헤더 아래로 화면 폭 전체가 펼쳐지는 패널(메가 메뉴 · 폰 바 펼침 메뉴)은 AppHeader · PageHeader 의 `panel` 로 둔다. 펼침 패널을 칸 폭으로 줄여 쓰지 않는다.
  - 패널은 본문을 밀지 않고 덮고, 열린 동안 바도 패널과 같은 불투명 면이 된다(`blur` 헤더도).
  - 열 때 패널이 바 아래에서 위부터 아래로 드러나고(`--transition-sheet`) 패널 안 내용은 패널 움직임의 30%(150ms)가 지난 뒤 나타나기 시작해 패널과 함께 끝난다(500ms). 닫을 때(`--transition-normal` 250ms)는 내용이 앞 절반(125ms) 안에 사라지고, 패널은 앞 30%(75ms) 동안 그대로 있다가 위로 접힌다. 바 면 · 폰 가림 막도 같은 길이로 바뀐다.
  - 닫힘: Esc · 바깥 누름 · 포커스가 헤더 · 패널 밖으로 나감 · 패널 안 링크 누름(`closeOnNavigate` 기본). Esc · 바깥 누름이면 연 요소로 포커스가 돌아간다.
  - 여는 요소는 버튼 + `aria-expanded` · `aria-controls` 다 — 헤더 안 요소는 `useHeaderPanel().toggleProps`, 제목 옆 ⌄ 버튼은 `panelTrigger="title"`(바 빈 곳 누름까지는 `"header"`). 펼침 제어는 `open` · `onOpenChange`.
- 붙은 Sidebar 는 상단 바보다 한 층 위다 — 접힘에서 펼쳐 보기 패널이 AppHeader 를 덮어 서비스 이름이 잘리지 않는다. 왼쪽 칸이 있는 화면은 문서 끝에서 더 굴려도 화면째 튀지 않고(트랙패드 고무줄 없음 — 왼쪽 칸이 본문과 함께 끌려 올라가지 않음) · 메뉴 끝에서 더 굴려도 본문이 넘어가지 않는다.
- 메뉴 찾기 칸은 Sidebar `search`(헤더 바로 아래 제자리 — 메뉴만 넘김 · TextField `size="sm"` `type="search"`)다. 글 줄 Sidebar(`icons={false}`)도 `collapsible` 을 주면 접힌다 — 접으면 헤더 펼치기 버튼만 남은 띠다(펼쳐 보기 없음).
- Sidebar 맨 위 서비스 표는 `brand.icon`(칸 바탕 · 색은 대표색 묶음을 따름)으로 두고, 로고 그림이나 제 바탕을 가진 조각은 `brand.mark` 로 칸을 바꾼다.
- Sidebar 헤더(서비스 표 · 이름)를 누르게 하려면 `brand.onHome`(서비스 첫 화면으로) · `brand.atHome`(지금이 첫 화면) · `brand.homeHref`(첫 화면에서 갈 주소 — 포털 등)를 준다. 첫 화면이 아니면 첫 화면으로, 첫 화면이면 회사 앱 웹뷰 안은 앱 홈(헤더 바 홈 버튼과 같음) · 그 밖은 `homeHref` 로 간다. 갈 곳이 없으면 누를 수 없는 헤더 그대로다. 접힌 메뉴는 펼쳐 볼 때(올림) 같은 동작이다.
- 홈 버튼(`onHome`)는 서비스 안쪽 화면에서 서비스 홈으로, 서비스 첫 화면(`atHome`)에서는 앱 홈으로 간다. 회사 앱 웹뷰 밖의 첫 화면에는 홈 버튼이 없다.
- 뒤로는 `goBack(fallback)` 을 쓴다. 회사 앱 웹뷰 안에서는 서비스 안 앞 화면이 있으면 그 화면, 없으면 앱 홈(앱 홈을 부르지 못하면 fallback 주소)으로 간다. 브라우저에서는 방문 기록이 있으면 앞 화면(`history.back()`), 없으면 fallback 주소로 간다.
- 이 절의 「회사 앱 웹뷰 안」은 `inApp`(User-Agent 끝의 `HanaMobile/<판>` 으로 가림)이다. 크기 · 글자를 바꾸는 「앱 안」(`data-platform="mobile"`)과 다른 조건이다.

### 10.3 안전 영역

앱 웹뷰 · 폰 화면의 상태 표시줄 · 홈 바 · 둥근 모서리 몫이다. 서비스가 `:root` 에 값을 넣을 수 있는 이름은 이 넷이다.

| 이름 | 넣지 않으면 | 쓰는 컴포넌트 · 자리 |
| --- | --- | --- |
| `--safe-t` | `env(safe-area-inset-top, 0px)` | 폰 상단 바 위 여백 · 높이 — AppHeader · PageHeader · 드로어(Drawer · 드로어 Sidebar) 위 여백 · 붙은 상단 바 아래 자리(PageShell `aside` · 화면 스크롤 핸들) · EmptyState `fullScreen` |
| `--safe-b` | `env(safe-area-inset-bottom, 0px)` | 화면 아래 붙는 것의 아래 여백 · 자리 — TabBar · BottomBar · PageShell 아래 줄 칸 · BottomSheet · 폰 Modal 버튼 줄 · Toast · FloatDock · 드로어 · 헤더 바 패널 · EmptyState `fullScreen` |
| `--safe-l` | `env(safe-area-inset-left, 0px)` | 왼쪽 여백(화면 여백과 큰 쪽) — PageShell 본문 · BottomBar |
| `--safe-r` | `env(safe-area-inset-right, 0px)` | 오른쪽 여백(화면 여백과 큰 쪽) — PageShell 본문 · BottomBar · FloatDock |

- 넣지 않으면 브라우저 안전 영역(`env(safe-area-inset-*)`)을 쓴다. 이 값은 `<meta name="viewport">` 에 `viewport-fit=cover` 가 있을 때만 생긴다.
- 앱 웹뷰가 안전 영역을 이미 비워 두면 그 방향을 0 으로 넣는다(`:root { --safe-t: 0px; --safe-b: 0px; }`). 앱이 안전 영역 값을 따로 넘기면 그 값을 넣는다.
- DS 컴포넌트는 안전 영역을 모두 이 넷으로 받는다. 서비스가 만든 칸도 `env()` 를 바로 쓰지 않고 이 넷을 쓴다.

### 10.4 화면 뼈대 예

넓은 화면 목록(1024 이상) — 왼쪽 메뉴 · 상단 바 · 제목 줄 · 표. 이 예는 1024 이상 모습만 보인다. 1024 미만은 10.1 대로 Sidebar 를 빼고 TabBar 를 두거나 Sidebar 드로어를 쓴다:

```jsx
import { useState } from "react";
import { LuClipboardList, LuLayoutDashboard, LuPlus } from "react-icons/lu";
import {
  AppHeader,
  PageHeader,
  PageShell,
  Sidebar,
  Table,
} from "@/design-system";

const nav = [
  { id: "home", label: "대시보드", icon: LuLayoutDashboard },
  { id: "work", label: "업무", icon: LuClipboardList },
];
const rows = [
  { id: 1, title: "정기 점검", by: "홍길동", n: 12 },
  { id: 2, title: "장비 교체", by: "성춘향", n: 3 },
  { id: 3, title: "보안 교육", by: "홍길동", n: 40 },
];

export function ListScreen() {
  const [current, setCurrent] = useState("work");
  return (
    <PageShell
      wide="table"
      header={<AppHeader title="업무" />}
      sidebar={
        <Sidebar items={nav} current={current} onNavigate={setCurrent} />
      }
    >
      <PageHeader
        title="요청 목록"
        actions={[{ label: "새 요청", icon: LuPlus, onClick: () => {} }]}
      />
      <Table
        label="요청 목록"
        columns={[
          { label: "요청", key: "title" },
          { label: "담당", key: "by" },
          { label: "건수", key: "n", align: "right" },
        ]}
        rows={rows}
      />
    </PageShell>
  );
}
```

폰 양식 — 상단 바(뒤로) · 칸 묶음 · 아래 행동 줄:

```jsx
import { useState } from "react";
import {
  BottomBar,
  Button,
  DatePicker,
  FieldGroup,
  PageHeader,
  PageShell,
  TextField,
  goBack,
} from "@/design-system";

export function FormScreen() {
  const [name, setName] = useState("");
  const [day, setDay] = useState("");
  return (
    <PageShell
      header={<PageHeader title="신청서 작성" onBack={() => goBack("/")} />}
      bottom={
        <BottomBar>
          <Button variant="outline">임시 저장</Button>
          <Button>제출</Button>
        </BottomBar>
      }
    >
      <FieldGroup label="신청 내용">
        <TextField label="이름" required value={name} onValueChange={setName} />
        <DatePicker label="희망일" value={day} onChange={setDay} />
      </FieldGroup>
    </PageShell>
  );
}
```

폰 탭 화면 — 상단 바 · 목록 · 아래 탭:

```jsx
import { useState } from "react";
import { LuBell, LuClipboardList, LuHouse } from "react-icons/lu";
import { List, ListItem, PageHeader, PageShell, TabBar } from "@/design-system";

const tabs = [
  { id: "home", label: "홈", icon: LuHouse },
  { id: "work", label: "업무", icon: LuClipboardList },
  { id: "noti", label: "알림", icon: LuBell, badge: 3 },
];

export function TabScreen() {
  const [tab, setTab] = useState("home");
  return (
    <PageShell
      header={<PageHeader title="홈" />}
      bottom={<TabBar items={tabs} current={tab} onNavigate={setTab} />}
    >
      <List title="공지">
        <ListItem
          title="정기 점검 안내"
          meta="10:30"
          chevron
          onClick={() => {}}
        />
        <ListItem title="연말정산 안내" meta="어제" chevron onClick={() => {}} />
      </List>
    </PageShell>
  );
}
```

### 10.5 회사 권장 기본 꼴

화면 틀을 새로 짤 때 시작하는 기본 짜임이다. 권장이며 강제하지 않는다 — 항목을 빼거나 더해도 되지만 10.1 · 10.2 의 규칙은 그대로 따른다. 짜임은 미리보기 「Sidebar」 · 「PageShell」 견본과 같다.

- PageShell
  - 권장: 화면마다 PageShell 하나 — 넓은 화면은 `sidebar`(Sidebar) · `header`(AppHeader) · 본문, 폰은 `header`(PageHeader) · 본문 · `bottom`.
  - 권장: 본문 폭은 양식이면 기본, 목록 · 표면 `wide="table"`, 대시보드면 `wide="dashboard"`.
  - 권장: 폰 양식 화면의 `bottom` 은 BottomBar — 주 버튼 하나(「제출」), 둘이면 보조 + 주(「임시 저장」 · 「제출」).
- Sidebar(넓은 화면 왼쪽 메뉴)
  - 권장: 맨 위 헤더 줄에 서비스 이름 · 아이콘(`brand.name` · `brand.icon`)과 접기 버튼(`collapsible`) — 헤더를 누르면 첫 화면 · 첫 화면에서는 홈(`brand.onHome` · `atHome` · `homeHref`). 그 아래로 아이콘 줄(`items`) → 묶음(`sections` · 헤더 줄을 눌러 접기) → 최근(`recent`) → 관리 · 설정 줄(`bottomItems`) → 사용자 줄.
  - 권장: 맨 아래 사용자 줄은 로그인 정보(`user.name` · `user.workspace`) — 누르면 메뉴 「사용자 정보」 · 「로그아웃」(`user.onProfile` · `user.onLogout`).
  - 헤더 줄과 사용자 줄은 제자리에 고정되고 가운데 메뉴만 스크롤한다(PageShell `sidebar` 칸이 화면 높이 · 본문 스크롤에 밀리지 않음).
  - 권장: 1024 미만에서 같은 Sidebar 를 드로어로 쓸 때는 PageHeader `lead` 의 ≡ 「메뉴 열기」로 연다(`open` · `onClose` · 단축키는 `onOpen`) — 639 이하는 폰 바 왼쪽, 640 ~ 1023 은 본문 제목 줄 위 줄이다. AppHeader 에는 ≡ 자리가 없다(10.1).
- AppHeader(넓은 화면 상단 바)
  - 권장: 왼쪽에 지금 화면 이름(`title`), 오른쪽에 찾기(`onSearch`).
  - 권장: 알림 · 도움말 · 설정을 둘 때는 오른쪽 아이콘 버튼(`actions` · 알림 수는 `badge`).
  - 권장: 화면 행동 버튼은 본문 제목 줄(PageHeader `actions`)에, 화면 사이 메뉴는 Sidebar · TabBar 에 둔다.
- PageHeader(폰 상단 바 · 넓은 화면 본문 제목 줄)
  - 권장: 폰 바에 화면 제목(`title`) — 안쪽 화면은 왼쪽 뒤로(`onBack` · `goBack`), 드로어 메뉴를 쓰는 화면은 왼쪽 ≡(`lead`).
  - 권장: 오른쪽 버튼은 주 버튼 하나(`actions` 첫 칸)와 ⋯(나머지).
- TabBar(폰 · 좁은 화면 아래 메뉴)
  - 권장: 화면 사이 이동이 3 ~ 5개면 PageShell `bottom` 에 TabBar — 아이콘 + 이름(`items`) · 꼴은 기본값(떠 있는 유리 캡슐 · 아래로 스크롤하면 숨김) 그대로.
  - 권장: 상단 바는 PageHeader 에 지금 탭 이름(`title`).
- Modal(넓은 화면 상세 · 편집)
  - 권장: 한 건을 열어 고치고 저장하는 일과 문서 열기는 가운데 모달 — 헤더 줄에 제목(`title`), 본문에 양식 칸. 폰은 같은 내용을 아래 시트(BottomSheet)로.
  - 권장: 폭은 `size` 단계에서 고르고(표 · 여러 칸 양식만 lg · xl) 세로로 길쭉하게 두지 않는다 — 저장이 있으면 버튼 「취소」 · 「저장」(`confirmProps`), 고친 내용이 있으면 `dirty`.
- Drawer(뒤 화면을 계속 봐야 할 때)
  - 권장: 목록을 보며 상세를 바꿔 보는 화면(`modal={false}`) · 표 옆 거르기 · 설정 패널은 오른쪽 패널 — 1024 미만의 메뉴 드로어는 Sidebar 가 맡는다.

## 11. 쓰는 법

### 11.1 불러오기

- 진입 파일(`frontend/src/main.jsx`)에서 토큰과 글꼴을 한 번 불러온다. 서비스가 같은 글꼴을 이미 불러오면 `fonts.css` 줄은 뺀다.
- 컴포넌트 · 훅 · 도우미는 패키지 한 곳에서 불러온다. 컴포넌트 폴더 안 파일을 직접 가리키지 않는다(복사본을 만들 때만 예외 — 11.6).
- 불러오는 이름: 패키지로 설치한 서비스는 `design-system`, 폴더로 받은 서비스는 상대 경로 `./design-system`(별칭을 두면 `@/design-system`)이다(README 2.1 ~ 2.3). 이 문서의 예는 `@/design-system` 으로 적는다. 패키지로 설치한 서비스는 `design-system` 으로(`@/design-system/design-system.css` → `design-system/design-system.css`), 별칭 없이 폴더로 받은 서비스는 상대 경로(`./design-system`)로 바꿔 읽는다.
- 컴포넌트 CSS 는 패키지(`design-system` 진입)를 불러오면 함께 오므로 따로 불러오지 않는다.
- 서비스 CSS(대표색 블록 — 2.6)는 `design-system.css` 다음에 불러온다.
- 테마는 `<html data-theme="light|dark">` 에 한 번 둔다. 폰 서비스 · 앱 웹뷰는 `<html data-platform="mobile">` 에 한 번 두고, PC 화면 안 일부만 폰 크기로 그릴 때만 그 영역 요소에 둔다(11.3).
- 토스트를 쓰는 서비스는 앱 맨 바깥을 `<ToastProvider>` 로 한 번 감싼다. `useToast` 는 그 안에서만 동작한다.

```jsx
// frontend/src/main.jsx
import "@/design-system/design-system.css";
import "@/design-system/fonts.css";
import "./styles/brand.css"; // 대표색을 바꾸는 서비스만 — 2.6
```

```jsx
import { Button, TextField, statusTone, useShortcut } from "@/design-system";
```

### 11.2 토큰

- 색은 세 층이다: 팔레트(색 값) → 의미 토큰 · 색 짝(팔레트 단계를 가리킴) → 컴포넌트. 컴포넌트와 서비스 CSS 는 의미 토큰 · 색 짝만 쓴다. 팔레트 단계를 직접 쓸 때는 다크 블록에 다크 단계를 함께 적는다(2.6).
- 다크는 팔레트를 다시 정하지 않고 의미 토큰 · 색 짝이 같은 팔레트의 다른 단계를 가리킨다. 의미 토큰을 쓴 화면은 저절로 다크가 된다.
- 테마는 `html` 의 `data-theme` 하나로 정한다. 화면 일부에만 다른 테마를 주지 않는다.
- 색 · 크기 · 간격 · 모서리 · 그림자 · 움직임 · 겹침은 토큰으로 쓴다. 16진 색 · px 직접 값을 쓰지 않는다. 예외는 선 · 링 굵기(2px 이하 · 정수 — 1.3) · 미디어 쿼리 폭(`@media (min-width: 640px)`) · 아이콘 크기(`size={16}`) · 격자의 고정 칸 폭(1.5 의 `320px`)이다. 컴포넌트 CSS 는 `npm run check:tokens` 가 이 범위 밖의 px 를 막는다.

| 종류 | 토큰 | 절 |
| --- | --- | --- |
| 색 — 면 | `--color-bg-primary`(카드) · `-secondary`(화면 바탕) · `-elevated`(떠 있는 패널) · `-grouped`(묶음 바탕) · `-subtle`(카드 안 회색 면) · `-table-head`(헤더 띠) · `-input`(조작 면) · `-inverse`(토스트 · 툴팁) | 2.1 · 2.4 |
| 색 — 글자 | `--color-text-primary` · `-strong-muted` · `-secondary` · `-secondary-strong` · `-tertiary` · `-placeholder` · `-disabled` · `-inverse` | 2.3 |
| 색 — 상태 층 · 채움 · 선 | `--color-surface-hover` · `-selected` · `-selected-hover` · `-pressed` · `--color-fill` · `-fill-screen` · `--color-border` · `-row` · `-strong` · `-choice` · `-focus` · `--tone-gray-border` | 2.2 |
| 색 — 상태 · 짝 | `--tone-<팔레트 이름>-<쓰임>` · `--tone-warning-icon` · `-icon-fill` · 진한 상태색 `--color-success` · `--color-error` | 2.5 |
| 색 — 대표색 · 데이터 | `--color-action-primary` · `-strong` · `-light` · `-border` · `--color-chart-*` · `--color-selected-bg` | 2.6 |
| 색 — 코드 | `--color-code-function`(함수 · 클래스 이름) — 나머지는 톤 글자색 | 9.7 |
| 글자 | `--font-size-2xs ~ 4xl` · `--line-height-xs ~ 2xl` · `--font-weight-regular · medium · semibold · bold` | 5.1 |
| 간격 · 격자 | `--spacing-4xs ~ 5xl` · `--page-margin` · `--grid-columns` · `--grid-gutter` | 1.2 · 10.1 |
| 크기 | `--size-control-*` · `--size-field` · `--size-item` · `--icon-size-sm · md · lg` · `--header-height` · `--sidebar-width`(248) · `--sidebar-collapsed-width`(68) · `--dialog-width-sm ~ xl`(400 · 560 · 800 · 960) · `--max-width-content · table · dashboard`(600 · 1200 · 1440) | 1.4 · 10.2 |
| 모서리 · 그림자 | `--radius-sm · md · lg · xl · 2xl · full` · `--shadow-*` | 2.1 |
| 움직임 · 기다림 | `--transition-fast · normal · fold · smooth · sheet · spring · bounce` · `--delay-hovercard`(400ms) · `--delay-tooltip`(500ms) | 3.4 |
| 겹침 | `--z-sticky < sidebar < header`(= `floating`) `< overlay < popover < toast` — 숫자를 직접 쓰지 않는다 | — |

### 11.3 바꿀 수 있는 곳

서비스가 바꿀 수 있는 곳은 다섯이다: props(모양 · 폭 · 높이) · `className` · `style`(바깥 배치) · 공개 토큰(2.6) · 영역 속성(아래 표). 컴포넌트 안쪽 구조에 기대는 서비스 CSS 를 쓰지 않는다.

- 모양은 props 로 고른다. 컴포넌트마다 14절 표에 있는 값만 쓴다(variant · size · tone · shape · line · placement 등).
- `className` · `style` 은 바깥 배치(여백 · 자리 · 격자 칸 지정)에만 쓴다. 컴포넌트의 폭 · 높이는 `fullWidth` · `width` · `height` · `maxHeight` props 로 준다(1.4). 모든 컴포넌트는 맨 바깥 요소에 받고, 뜨는 컴포넌트(Modal · BottomSheet · Drawer · Popover · Menu · Toast)은 패널에 붙는다.
- 컴포넌트 안쪽 `.ds-*` 선택자 · 컴포넌트 변수(`--_btn-h` · `--ds-*`)를 서비스 CSS 에서 덮지 않는다.
- 입력 필드 · 목록 · 표 · 카드의 폭은 놓는 쪽(부모 · 격자)이 정한다(1.4). 조작 컴포넌트의 높이 · 글자는 `size` 로만 고르고 `height` · `fontSize` · `color` 같은 설정은 없다(1.4).
- 모든 컴포넌트는 `ref` 와 나머지 HTML 속성(`id` · `name` · `data-*` · `aria-*` · `onFocus` · `onBlur` · `onKeyDown` · `tabIndex` · `title` …)을 알맹이 요소에 넘긴다. 알맹이는 입력 컴포넌트면 실제 입력 요소(Dropdown · DatePicker · TimePicker 는 여는 칸 · Checkbox · Radio · Switch 는 native input · OtpField 는 첫 칸, `id` 는 칸 묶음), 그 밖은 맨 바깥 요소다. 컴포넌트가 쓰는 이름은 컴포넌트 것이 이긴다.
- 입력 컴포넌트에 `name` 을 주면 `<form>` 제출 값에 실린다. native 입력이 없는 Dropdown · DatePicker · TimePicker · OtpField 는 숨은 입력으로 싣는다(여럿 고르기 · 기간은 같은 이름 여러 값).
- 아이콘은 `react-icons/lu` 만 쓴다(`icon={LuSearch}`). 글자 기호(✕ ‹ › ⋯)로 아이콘을 대신하지 않는다.

영역 속성 — 요소에 두면 그 안의 컴포넌트가 따른다. `data-theme` 는 `<html>` 에만 둔다. `data-platform` 은 `<html>` 에 한 번 두는 것이 기본이고, PC 화면 안 일부만 폰 크기로 그릴 때만 그 영역에 둔다(11.1).

| 속성 | 값 | 바뀌는 것 |
| --- | --- | --- |
| `data-theme` | `light` · `dark` | 토큰 값 전체(다크 모드). `<html>` 에만 둔다 |
| `data-platform` | `mobile` | 「앱 안」 — 같은 size 가 터치 크기로(버튼 sm 32 → 36 · md 36 → 44 · lg 40 → 52 · 입력 필드 md 36 → 44) · 리스트 줄 · 고르기 줄 글자(제목 16 / 24 · 설명 14 / 20 — 6.2). 「앱 안 · 폰」이면 문서 기본 글이 15 / 22 다. 영역에 두면 그 안에만 |
| `data-wrap` | `keep` · `normal` | `keep` 은 한글을 낱말 단위로 줄바꿈 · `normal` 은 `keep` 영역 안 일부를 브라우저 기본 줄바꿈으로 되돌림 |
| `data-fill` | `solid` | 반투명 회색 채움을 불투명으로(2.2) |
| `data-list` | `inset` | 서비스가 만든 떠 있는 패널 몸통 안 리스트 줄을 옆 여백 목록으로(6.1) |

### 11.4 컴포넌트 고르기

분류 — DS 는 다섯 갈래로 나눈다. 서비스는 가장 큰 단위부터 쓴다(1.1).

| 갈래 | 뜻 | 들어 있는 것 |
| --- | --- | --- |
| 파운데이션 | 값과 규칙. 컴포넌트가 아니다 | 색 · 타이포그래피 · 간격과 쌓는 규칙 · 크기 · 모서리와 그림자 · 면 층 · 상태 · 움직임(1 ~ 6절) |
| 컴포넌트 | 가져다 쓰는 단위 | 입력: Button · ButtonGroup · Link · TextField · OtpField · FileField · FieldGroup · Dropdown · DatePicker · TimePicker · Slider · Chip · Checkbox · Radio · Switch<br>데이터 표시: Tree · List · SectionTitle · Table · DescriptionList · Stat · Card · Accordion · Timeline · Gallery · CodeBlock · Tag · CountBadge · Avatar<br>피드백: Banner · Toast · Tooltip · EmptyState · Spinner · Skeleton · Progress<br>내비게이션: Tabs · FilterBar · Breadcrumb · Pagination · Stepper · Menu<br>오버레이: Popover · Modal · BottomSheet · Drawer<br>레이아웃: PageShell · AppHeader · PageHeader · Sidebar · TabBar · BottomBar · FloatDock |
| 패턴 | 컴포넌트 여럿으로 짠 완성 조각. 이대로 가져다 쓴다 | 조직도 고르기(OrgPicker) |
| 데이터 시각화 | 차트 | LineChart · BarChart · PieChart · DumbbellChart · HeatmapChart · ChartLegend |
| 유틸리티 | 보이는 컴포넌트가 아니라 동작을 돕는 것 | Collapse · ShowMore · ViewSwitch · ScrollArea · Truncate · 쌓기 간격(`ds-stack` · `ds-row`)<br>훅: `useShortcut` · `useMedia` · `useIsPhone` · `useScrolled` · `useDelayed` · `useHolidays`<br>도우미: `goBack` · `statusTone` · `shortcutLabel` · `nfc` · `formatTel` · `formatInt` · `formatDec` · `formatDateInput` · `inApp` · `closeInApp` · `historyIdx` |

- 포함 관계인 것은 한 쪽에 든다 — 리스트 줄(ListItem)은 List, 라디오 묶음(RadioGroup)은 Radio, 체크박스 묶음(CheckboxGroup)은 Checkbox, 기간 넘김(PeriodNav) · 달력(Calendar)은 DatePicker, 아이콘 버튼(IconButton)는 Button, 아바타 묶음(AvatarGroup)은 Avatar, 상태 표시(Status)는 Tag, 떠 있는 버튼(FloatButton)는 FloatDock 쪽이다.

하려는 것 → 컴포넌트 — 비슷해 보이는 컴포넌트는 쓰임이 다르다. 왼쪽으로 컴포넌트를 고르고 오른쪽과 헷갈리지 않는다. 컴포넌트마다 자세한 쓰임은 14절에 있다.

| 하려는 것 | 쓰는 컴포넌트 · props | 쓰지 않는 것 |
| --- | --- | --- |
| 목록 조건 고르기 · 고른 값 보이기(누름) | Chip | Tag(누르지 않는 표시) |
| 상태 · 분류 표시(누르지 않음) | Tag · Status(`tone` · 값으로 정하면 `statusTone`) | Chip |
| 값 하나 · 여럿 고르기(양식 칸) | Dropdown · RadioGroup · CheckboxGroup(아래 「값 고르기」) | Menu |
| 조직도에서 부서 · 사람 고르기 | OrgPicker | 직접 만든 트리 · CheckboxGroup(정해진 몇 개) |
| 한 사람에게 줄 권한 켜고 끄기(서비스 · 화면 · 차트) | AccessPanel | 직접 만든 Switch 목록 · 표 안 체크 |
| 범위가 있는 숫자(수량 · 횟수) | TextField `inputMode="numeric"` + `min` · `max` · `step` · `stepper` | 대강의 값을 끌어 고르기(Slider) |
| 행동 몇 개 펼치기(⋯) | Menu | Dropdown |
| 버튼 옆 작은 패널(짧은 설명 · 칸 두세 개) | Popover | 글 한 줄(Tooltip) · 행동 목록(Menu) · 안의 양식이 길면 Modal |
| 되돌릴 수 없는 일의 확인 · 칸 한두 개짜리 입력 | Modal(위험 확인은 `confirmTone="error"`) | BottomSheet |
| 폰 아래에서 올라오는 고르기 · 짧은 작업 · 긴 내용 | BottomSheet | Modal |
| 넓은 화면에서 한 건을 열어 고치고 저장 · 문서 열기 | Modal(`size` 단계 · 세로로 길쭉하게 두지 않음) · 폰은 BottomSheet | Drawer |
| 뒤 화면을 계속 봐야 할 때(목록을 보며 상세를 바꿔 보기 · 표 옆 거르기 · 설정 패널) | Drawer(목록과 함께 누르며 보면 `modal={false}`) | Modal |
| 아이콘 버튼 이름 · 짧은 도움말 | Tooltip | Popover |
| 화면 · 구역 불러오기 | Loading | Spinner |
| 버튼 안 · 줄 안 기다림 | Spinner · Button `loading` | Loading |
| 맞춤 모양 뼈대 | Skeleton · SkeletonPreset | Spinner |
| 한 화면 안 보기 전환 | Tabs `segment`(작은 전환) · `underline`(화면 나눔) | TabBar |
| 화면 사이 이동(1024 미만 · 화면 3 ~ 5개) | TabBar(화면이 다섯을 넘거나 `sections` 가 있으면 Sidebar 드로어 — 10.1) | Tabs |
| 화면 사이 이동(1024 이상) | Sidebar | TabBar |
| 기간 · 날짜를 앞뒤로 넘기기(‹ 칸 ›) | 양식 칸이면 DatePicker `nav` · 화면 헤더의 기간 넘기기면 PeriodNav | IconButton 둘 + 글을 직접 조합 · 페이지 번호(Pagination) |
| 필터 줄 · 제목 줄의 날짜 고르기 | DatePicker `opener="button"` · `"text"` | `trigger` 로 직접 그린 버튼 |
| 화면의 주 행동(저장 · 제출) | BottomBar | FloatDock |
| 어디서나 쓰는 바로 가기 | FloatDock · FloatButton | BottomBar |
| 서비스 상단 바(PC · 앱에 하나) | AppHeader | PageHeader |
| 화면 제목 줄(화면마다 · 폰 상단 바) | PageHeader | AppHeader |
| 헤더 아래 화면 폭 메뉴(메가 메뉴 · 폰 바 메뉴) | AppHeader · PageHeader `panel` | 바 한 칸 아래 작은 패널(Popover · Menu) · 화면 사이 주 이동(Sidebar · TabBar) |
| 방금 한 일의 결과 | Toast(`useToast`) | Banner |
| 신청 · 제출을 마친 화면(다음 할 일 버튼) | EmptyState `kind="success"` | Toast(화면이 남지 않는 짧은 결과) |
| 머무는 안내 · 반드시 읽을 글 · 오류 요약 | Banner | Toast |
| 진행 정도를 아는 일 | Progress | Loading |
| 단계가 있는 일 | Stepper | Progress |
| 지나간 기록(변경 · 처리 이력) | Timeline | Stepper(앞으로 할 단계 · 지금 단계) |
| 접고 펴는 묶음 | Accordion | Collapse(모양 없는 높이 움직임) |
| 코드 · 설정 글 보이기 · 복사 | CodeBlock(`editable` · `collapsible` · `languages` · `highlight`) | 한 줄 값 복사(TextField `readOnly`) · 글 안 짧은 이름(`<code>`) |
| 문장 안 · 줄 끝 이동 | Link | 버튼 모양 이동 · 화면의 행동(Button · Button `href`) |
| 표 · 목록 위 찾기 · 조건 · 행동 줄 | FilterBar | 직접 만든 툴바 줄 · 양식 칸 묶음(FieldGroup) |
| 표에서 고른 줄에 한꺼번에 하는 행동 | Table `selectionActions`(4.2) | 표 위에 따로 만든 버튼 줄 |
| 칸이 여럿인 기록을 견줌 · 정렬 · 고르기 | Table | List |
| 한 줄에 한 항목(내역 · 사람 · 고른 값) | List · ListItem | Table |
| 요약 숫자 하나(이름표 · 숫자 · 증감) | Stat | 숫자 여럿의 흐름(차트) |
| 상세 화면의 이름표 : 값 | DescriptionList | 줄이 많고 정렬이 필요한 자료(Table) |
| 그림 몇 장 넘겨 보기 | Gallery | 직접 만든 넘김 · 점 버튼 |
| 서비스가 직접 그린 차트의 범례 | ChartLegend | 직접 만든 범례 버튼 · DS 차트 다섯(범례가 들어 있음) |

값 고르기 — 선택지 수와 보이는 방식으로 고른다.

| 상황 | 컴포넌트 · props |
| --- | --- |
| 누르면 바로 적용되는 켜기 · 끄기 | Switch |
| 하나 고르기 · 선택지 2 ~ 4개 · 모두 보여야 함 | RadioGroup |
| 여럿 고르기 · 선택지를 모두 보임 | CheckboxGroup |
| 단계가 있는 여럿 고르기(부모를 고르면 아래 모두 · 일부면 부모는 일부) | Tree `multiple` |
| 단계가 있는 여럿 고르기 + 옆 패널에 보일 줄 하나(줄 누름 = 그 줄 · 박스 = 체크) | Tree `multiple` + `active` |
| 하나 · 여럿 고르기 · 선택지 5개 이상 | Dropdown(여럿은 `multiple` · 많으면 `searchable`) |
| 같은 내용의 보기 전환 2 ~ 5개 | Tabs `variant="segment"` |
| 한 화면 안 구역 나눔 | Tabs `variant="underline"` |
| 날짜 하나 | DatePicker(고르면 닫힘 · 확인을 받으려면 `needConfirm`) |
| 기간 · 날짜와 시각 | DatePicker `mode="range"` · `"day-time"` · `"range-time"`(확인에서 값) |
| 시각 | TimePicker |
| 대강의 값을 끌어 고름 | Slider |

- 설정 줄 — 저장으로 적용되는 양식 안의 켜기 · 고르기는 이름 있는 Checkbox · Switch 줄, 설정 화면처럼 리스트 카드에 모은 설정은 ListItem(앞 칸 체크 · 뒤 칸 스위치)이다. 한 화면 안에서 두 길을 섞지 않는다. 글 값은 두 길 모두 리스트 줄 값이다(6.2): PC 제목 14 / 20 · 설명 12 / 16, 「폰」 또는 「앱 안」 제목 16 / 24, 「앱 안」 설명 14 / 20(「앱 안」이 아니면 폰도 12 / 16), 제목 ↔ 설명 4, 제목 굵기 400, 설명 글색 `--color-text-secondary`. 줄 높이 · 면 · 글이 서는 선(앞 칸이 있으면 줄 글 시작선 · 없으면 왼쪽 여백 선 — 1.3)은 놓인 곳이 정한다.

화면 상태 — 상태마다 하나다.

| 상태 | 컴포넌트 · props |
| --- | --- |
| 목록이 비었음 | EmptyState `kind="empty"` |
| 찾기 결과 없음 | EmptyState `kind="no-result"` |
| 불러오지 못함 | EmptyState `kind="error"` |
| 볼 권한 없음 | EmptyState `kind="forbidden"` |
| 연결 끊김 | EmptyState `kind="offline"` |
| 로그인이 필요함 | EmptyState `kind="login"` |
| PC 화면이 필요함 | EmptyState `kind="desktop"`(PageShell 없이 이것 하나로 화면을 막으면 `fullScreen`) |
| 신청 · 제출을 마침 | EmptyState `kind="success"`(색은 `tone`) |
| 화면 · 구역 불러오는 중 | Loading · 목록 · 카드는 Skeleton |
| 버튼을 누른 뒤 기다림 | Button `loading` |
| 방금 한 일의 결과 | Toast(`useToast`) |
| 머물러야 하는 안내 · 오류 요약 | Banner |

### 11.5 품은 컴포넌트 설정

컴포넌트 안에 든 컴포넌트의 설정은 「품은 컴포넌트 역할 + `Props`」 객체 하나로 밖에서 바꾼다.

- 이름은 `<역할>Props` 다. 역할은 그 컴포넌트 안에서 품은 컴포넌트가 맡은 일(쪽 크기 → `pageSizeProps` · 확인 버튼 → `confirmProps`)이고 컴포넌트 이름이 아니다.
- 형은 품은 컴포넌트 props 의 부분이다. 바깥 컴포넌트가 맡는 키(value · onChange · options · onClick)는 뺀다.
- `size` 와 `shape` 는 바깥 컴포넌트 값을 안쪽에 물려준다. 합치는 차례는 바깥 기본 → 물려준 값 → `<역할>Props` 이고, 같은 키는 객체가 이긴다. `className` 은 이어 붙인다.
- 슬롯(ReactNode)은 서비스가 컴포넌트를 그대로 넣는 자리에만 둔다. 한 줄 행동 설정 객체 `action`(Banner · Toast · EmptyState)은 이름을 그대로 둔다.

| 컴포넌트 | 품은 컴포넌트(역할) | 물려주는 것 | 밖에서 바꾸는 props |
| --- | --- | --- | --- |
| Pagination | Dropdown(쪽 크기) · 페이지 번호 · 화살표 버튼 | size · shape | `pageSizeProps` |
| OrgPicker | TextField(찾기) · List · Tree · Avatar | layout · fill | `searchProps` |
| AccessPanel | TextField(찾기) · Tabs(segment) · List · ListItem · Switch · Avatar | — | `searchProps` |
| Modal | Button(확인) · Button(취소) | — | `confirmProps` · `cancelProps`(글은 `children` · 막음은 `disabled`) |
| EmptyState | Button(행동) | size(sm · md) | `action` |
| DatePicker · TimePicker | nav 버튼 · 빠른 고르기 칩 · 확인 · 취소 버튼 | nav: size · shape / 확인 · 취소: shape | — |
| FilterBar | 자리에 바로 놓인 칸 · 버튼 | size(기본 sm) | 슬롯 |
| Table | Checkbox(고르기 칸) · Button(선택 해제) | — | 슬롯 `selectionActions` |
| ListItem · PageShell · BottomSheet · Drawer | (자리만) | — | 슬롯 |
| ScrollArea | 보는 칸(viewport) | — | `viewportProps` |
| AppHeader · PageHeader | Button · IconButton · Avatar · Breadcrumb | — | `actions: Action[]` · `user` · `breadcrumb` |
| Banner · Toast | 행동 버튼 | — | `action` |

- 안의 컴포넌트를 선택자로 바꾸지 않는다(`.my-pager .ds-dd { … }`).

### 11.6 없는 컴포넌트 · 없어진 이름

맞는 컴포넌트 · 모양이 없을 때:

1. 지금 있는 컴포넌트 · 토큰 · 브라우저 기본 기능을 조합해서 되면 그렇게 쓴다.
2. 급하거나 한 서비스에만 필요하면 그 서비스가 DS 토큰 · 컴포넌트를 조합해 만든다. 있는 컴포넌트를 급히 고칠 때는 CONTRIBUTING 「컴포넌트를 고쳐야 할 때」를 따른다(컴포넌트 폴더를 서비스로 복사해 이름에 서비스 이름을 붙임). 복사해 고친 컴포넌트는 서비스 몫이고 DS 저장소에 올리지 않는다.
3. 여러 서비스에 필요하고 모양 · 동작을 한 가지로 맞춰야 하면 DS 컴포넌트에 더해 새 패널을 낸다(CONTRIBUTING 「넣는 기준」 · 「새 버전 내기」).

- 조합해 만든 서비스 컴포넌트도 이 문서의 규칙(토큰 · 상태 층 · 선 자리 · 키보드 · NFC)을 따른다.
- 패키지로 설치한 `node_modules/design-system` 과 폴더로 받은 `src/design-system` 안 파일은 고치지 않는다. 고칠 컴포넌트는 위 2번처럼 서비스 폴더로 복사하고 이름에 서비스 이름을 붙여 고친다.

없어진 이름 — 없어진 토큰 이름과 대신 쓸 이름의 전체 목록은 `scripts/removed-tokens.txt`(한 줄에 「없어진 이름 → 대신 쓸 이름」)이고, 패널마다 옮길 것은 CHANGELOG 각 패널(2.2.0 · 2.3.0 · 2.3.1 · 2.3.2)의 「없어진 토큰」 표에 있다. 지금 공개 이름은 `scripts/public-tokens.txt` 이고 두 목록에 같은 이름은 없다. 서비스 CSS 에 남아 있으면 대신 쓸 이름으로 바꾼다. 없는 이름을 가리킨 줄은 브라우저가 버린다.

- 찾아 바꿀 때는 아래 표의 묶음(`--tone-warning-*` 같은 와일드카드)으로 지우지 않는다. `scripts/removed-tokens.txt` 에 있는 이름 하나하나로 찾는다 — 같은 앞머리를 가진 이름 가운데 살아 있는 것이 있다.

| 없어진 이름 | 대신 쓸 이름 |
| --- | --- |
| 업무 상태 톤 `--status-<색>-bg` · `-fg` · `-dot` | `--tone-<색>-soft` · `-text` · `-dot` |
| 역할 tone `--tone-primary-*` · `--tone-secondary-*` | 대표색 묶음 `--color-action-primary-light` · `-strong` · `-border` · `--color-action-primary` |
| 역할 tone `--tone-success-soft · text · border · dot` · `--tone-error-soft · text · border · dot` · `--tone-info-soft · text · border · dot` · `--tone-warning-soft · text · border` | 2.5 역할 표의 토큰. 쓰임 밖 이름 `--tone-warning-dot` · `--tone-warning-icon` · `--tone-warning-icon-fill` · `--tone-error-fill` · `--tone-success-dot-inverse` · `--tone-error-dot-inverse` 은 남아 있다(2.5) |
| `--tone-neutral-*` | `--tone-gray-*` |
| 줄임 이름(`--primary-color` · `--text-main` · `--border` · `--danger` …) | 가리키던 의미 토큰 |
| 쓰는 곳 없던 이름(`--color-bg-faint` · `--color-border-light` · `--color-action-secondary*` …) | 표에 대신 쓸 이름이 있으면 그것 · 없으면 서비스가 같은 값을 직접 정의 |

옛 이름 — 받기는 하지만 다음 패널에서 없앤다. 새 코드에 쓰지 않는다: `--color-today` · `--color-nav-active-bg` · `--color-nav-active-text` · `--color-info` · `--color-info-light` · `--color-info-border` · `--color-error-light` · `--color-warning-border` · `--color-success-light` · `--color-warning` · `--color-warning-strong` · `--color-warning-light` · `--color-action-primary-hover` · `--color-border-hover` · `--shadow-card` · Card `variant="outline"`(= `plain`) · OrgPicker `line` · `defaultExpanded` · `sticky`.

없어진 props 값 — 옛 이름을 읽지 않는다:

| 없어진 값 | 새 코드 |
| --- | --- |
| `tone="yellow"` · `tone="orange"` | `tone="amber"`(서비스 자료에 저장한 값도) |
| Tag · Status `statusTone={표}` | `tone={statusTone(표, 값)}` |
| Modal `confirmTone="danger"` | `confirmTone="error"` |
| Modal `confirmLabel` · `cancelLabel` · `confirmDisabled` | `confirmProps={{ children }}` · `cancelProps={{ children }}` · `confirmProps={{ disabled }}`(11.5) |
| Sidebar `user.chevron` | 지운다 — 셰브런은 누를 수 있는 사용자 줄(`onProfile` · `onLogout` · `menu` · `wrap` · `onClick`)에 저절로 붙는다 |
| OtpField `tone` | 지운다 — 입력 대기 칸 선은 늘 대표색이다 |

### 11.7 미리보기

- DS 미리보기(`npm run dev`)는 PC 용이다. 폰으로 검토할 화면은 폰 세로 한 단으로 따로 만든다.
- 미리보기와 문서 화면은 DS 컴포넌트와 이 문서의 규칙으로만 짠다. 미리보기만의 컴포넌트 · 간격 · 색을 따로 두지 않는다.
- 견본 바탕 — 카드 꼴은 화면 바탕 위에, 떠 있는 패널 안에 놓이는 것은 그 패널 안에 넣어 보인다. 같은 색 위에 같은 색을 놓지 않는다.
- 헤더 줄에는 대표색을 바꿔 보는 기능(「색 설정」)을 둔다. 미리 정해 둔 색을 고르는 드롭다운은 두지 않는다.
- 헤더 줄에 견본 바탕 전환 · 글꼴 적용 표시를 두지 않는다.
- 규칙은 DS 컴포넌트가 지킨다. 자동 점검(맞추는 선 `scripts/check-align.mjs` · 정수 픽셀 `scripts/check-pixels.mjs`)은 원하는 사람이 받아서 돌린다(CONTRIBUTING 3절).

## 12. 키보드 · 접근성

### 12.1 단축키 · 한글 조합

- 단축키는 공통 훅 하나로 받는다(`useShortcut`). 키는 `event.code`(KeyB · KeyK · Slash · Enter · Escape)로 견주고, 보조키는 mod 한 이름이다(Mac ⌘ 만 · Windows Ctrl 만). 반대 보조키 · Shift · Alt 가 함께 눌리면 받지 않으므로 `shift+…` · `alt+…` 단축키는 만들 수 없다.
- 표기는 기기에 따라 바뀐다: Mac `⌘B` · Windows `Ctrl+B`(`shortcutLabel(spec)`). 예: `useShortcut("mod+KeyS", save, { input: "accept" })` · 버튼 제목 `` `저장 ${shortcutLabel("mod+KeyS")}` ``.
- Sidebar · AppHeader · Modal · BottomSheet · Dropdown 의 단축키는 `shortcut={false}` 로 끈다. DatePicker · TimePicker 의 확인 mod+Enter 는 끌 수 없다.

| 키 | 컴포넌트 | 동작 | 입력 필드 안에서 |
| --- | --- | --- | --- |
| mod+B | Sidebar | 넓은 화면 접기 · 펴기(`collapsible` 일 때) · 1024 미만 드로어 열기(`onOpen` 이 있을 때) · 닫기(`onClose` 가 있을 때) | contenteditable 안에서만 양보(굵게) |
| mod+K · `/` | AppHeader(`onSearch` 가 있을 때) | 찾기 · 버튼에 표기 자동 | 양보 |
| mod+Enter | Modal · BottomSheet · Dropdown 여럿 고르기 · DatePicker · TimePicker 확인 | 확인 · 주 버튼 · 적용(꺼진 확인이면 받지 않음) | 받음 |
| Esc | 뜬 것 모두 | 맨 위 하나만 닫기 | 조합 중이면 조합 취소에 양보 |

- 서비스 단축키도 같은 규칙이다. 보조키 없는 단축키 · 찾기(mod+K)는 입력 필드(input · textarea · select · contenteditable) 안에서 양보하고, mod+Enter 같은 확인 키는 입력 필드 안에서도 받는다(`useShortcut` 의 `input` — yield · editable · accept).
- 한글을 치는 동안(`isComposing` 이거나 keyCode 229) 어떤 단축키도 받지 않는다. Chrome 은 조합 끝 Enter 가 `isComposing` 으로, Safari 는 조합이 끝난 뒤 keyCode 229 로 온다 — 둘 다 막는다.
- Enter · ↑ ↓ · Esc 를 받는 서비스 입력(검색 필드 · 댓글 칸)은 조합 중에는 키를 조합에 넘긴다(`if (e.nativeEvent.isComposing || e.keyCode === 229) return;`).
- 글자 키 비교는 `e.code` 로 한다. 화살표 · Enter · Esc · Home 같은 이름 키만 `e.key` 로 견주어도 된다.

### 12.2 컴포넌트별 키

화살표 · Home · End · PageUp/Down · 글자 찾기는 WAI-ARIA APG 를 따른다. 컴포넌트가 맡으므로 서비스가 따로 붙이지 않는다.

| 컴포넌트 | 키 | 동작 |
| --- | --- | --- |
| Dropdown | ↑ ↓ · Home End · Enter · Space(검색 필드 없을 때) · Tab(닫기) | 줄 옮김 · 고름 |
| Dropdown(검색 필드 없음) · Menu | 글자 · 한글 첫소리 | 그 글자로 시작하는 다음 줄(0.5초 안 이어 치면 이어진 글 · 같은 글자 거듭은 차례로) |
| Menu | ↑ ↓ · Home End · Enter · Tab | 옮김 · 실행 · 닫기 |
| AppHeader · PageHeader 펼침 패널 | Esc · Tab | Esc 닫기(연 요소로 포커스) · 패널 안 이동은 Tab 차례(화살표 키 없음) |
| DatePicker 날 칸 | ← → · ↑ ↓ · Home End · PageUp/Down · Shift+PageUp/Down · Enter · Space | 하루 · 한 주 · 주 처음 · 끝 · 한 달 · 한 해 · 고름. 날 칸은 한 칸만 Tab 차례. 키보드로 열면 고른 날(없으면 오늘)로 |
| TimePicker | 숫자 · ↑ ↓ · PageUp/Down · Home End · Tab | 가운데 줄에 바로 입력(PC) · 한 칸 · 다섯 칸 · 처음 · 끝 · 시 ↔ 분 |
| Tabs | ← → · Home End | 탭 옮김 |
| Gallery | ← → · Enter | 그림 넘김 |
| TextField 숫자 칸 | ↑ ↓ | 한 칸(`step`) 증감 |
| OtpField | 숫자 · ← → · Backspace | 칸 옮김 · 지움 |
| ListItem 누르는 줄 | Enter · Space | 줄 누름 |
| Table 누르는 줄(`onRowClick`) | Enter · Space | 줄 누름 |

### 12.3 접근성

- 대비 — 글은 놓인 면 위 4.5 이상, 포커스 표시는 3 이상이다(WCAG 2.2). 점 · 도형 · 경계 색의 대비는 쓰는 곳에서 확인한다. 서비스가 색 · 면 · 선을 더할 때는 놓이는 면(화면 바탕 · 카드 · 떠 있는 패널 · 색 면 · 상태 층)마다 라이트 · 다크로 잰다. 꺼진 글은 대비 기준의 예외다.
- 포커스 표시는 3.2 를 따른다. 서비스가 만든 누르는 요소는 `button` · `a` 로 짓고 `div` 에 `onClick` 만 달지 않는다.
- 이름 — 아이콘만 있는 버튼에는 `aria-label`(IconButton 은 `label`), 묶음(CheckboxGroup · ButtonGroup)에는 묶음 이름, 표에는 `label`, 이름표가 보이지 않는 칸에는 `aria-label` 을 준다.
- 오류 문구는 칸 아래 줄(`error`)에 두면 칸과 이어진다(`aria-describedby`).
- 그림에는 무엇인지 한 줄 `alt` 를 준다(Gallery `images[].alt` 는 필수).

## 13. 기존 서비스 적용 시 주의

이미 운영 중인 서비스에 DS 를 넣을 때 어긋나기 쉬운 곳이다. 항목마다 어긋나는 점 → 할 일 차례로 적는다. 명령은 서비스 루트(`<서비스>/`) 기준이다(README 2절).

### 13.1 서비스 자체 색

- 어긋남: `brand.css`(2.6)는 DS 뜻 색만 덮는다. 서비스가 따로 둔 색 변수와 박아 둔 색 값(DS 기본 대표색 `#2384f5` · `rgba(35, 132, 245, …)`)은 대표색을 바꿔도 그대로 남는다.
- 할 일: 찾은 자리를 DS 뜻 색(`--color-action-primary` · `--color-action-primary-light` · `--color-text-primary` …)이나 색 짝(`--tone-*`)으로 바꾼다. 서비스 색 변수는 DS 뜻 색을 가리키게 둔다(`--app-accent: var(--color-action-primary);`). 값이 같아도 뜻이 다른 이름은 빌려 쓰지 않는다(2.7).
- 폴더로 받은 서비스는 아래 찾기 결과 가운데 `frontend/src/design-system` 안 줄(DS 토큰 정의)을 빼고 본다.

```bash
grep -rnE "#2384f5|rgba?\(35, ?132, ?245|--[a-z-]*color[a-z-]*:" frontend/src
```

```powershell
# Windows(PowerShell)
Get-ChildItem frontend/src -Recurse -File | Select-String -Pattern '#2384f5|rgba?\(35, ?132, ?245|--[a-z-]*color[a-z-]*:'
```

### 13.2 창 크기와 담는 내용

- 어긋남: Modal 기본 폭은 sm 400 이다(md 560 · lg 800 · xl 960). 표 · 여러 칸 양식처럼 더 넓은 내용을 담으면 줄바꿈되거나 창 안에서 가로로 스크롤한다. `style` 로 준 폭은 size 단계 상한에 막힌다.
- 할 일: 담는 내용의 최소 폭을 재고 `size` 를 고른다. 단계 사이 폭은 `width`, 높이는 `height` · `maxHeight` 다(1.4). 넓은 화면의 상세 · 편집 · 문서 열기는 가운데 모달(Modal), 폰에서 아래에서 올라오는 고르기 · 긴 내용은 BottomSheet 다(11.4).

### 13.3 모바일 · 반응형 설정

- 어긋남: 폰 서비스 · 앱 웹뷰인데 `data-platform="mobile"`(「앱 안」)이 없으면 버튼이 PC 높이(sm 32 · md 36 · lg 40)로 그려져 누르기 어렵다. 「앱 안」이 아니어도 입력 필드(md)은 「터치」에서, 고르기 · 메뉴 리스트 줄은 「터치」 · 「폰」에서 44 로 커진다. 버튼은 글자 버튼 · md 아이콘 버튼만 「터치」에서 누르는 면이 44 가 된다.
- 확인할 것:

| 항목 | 값 · 자리 |
| --- | --- |
| 모바일 크기 | `frontend/index.html` 의 `<html data-platform="mobile">` — 버튼 sm 36 · md 44 · lg 52 · 입력 필드 md 44 |
| 폰 창 | 확인 · 짧은 입력은 Modal(가운데 모달), 아래에서 올라오는 고르기는 BottomSheet |
| 상단 바 | PageHeader `largeTitle`(폰 큰 제목 → 스크롤하면 바 안 작은 제목) · `sticky` · `blur`(붙은 바 서리 유리 · 기본 불투명) |
| 아래 줄 | PageShell `bottom` — BottomBar(주 행동) · TabBar(화면 사이 이동) |
| 안전 영역 | `--safe-t` · `--safe-b` · `--safe-l` · `--safe-r`(10.3) |

### 13.4 버튼 variant 짝짓기

- 어긋남: 서비스 버튼 이름(`primary` · `secondary` …)을 DS variant 이름에 그대로 옮기면 모양이 달라진다. DS 의 `secondary` 는 대표색 옅은 면이다.
- 할 일: 이름이 아니라 보이는 역할로 짝짓고, 4.1 의 쓰임 제한(`contrast` 는 중단에만 · `danger-solid` 는 확인 모달 실행 버튼에만)을 함께 본다.

| 서비스 버튼이 보이는 모양 | DS variant |
| --- | --- |
| 대표색 채움(화면의 주 행동) | `primary` |
| 짙은 무채 채움 — 화면의 주 행동 | `primary` |
| 짙은 무채 채움 — 진행을 멈추는 버튼(중단) | `contrast` |
| 대표색 옅은 면 | `secondary` |
| 테두리만 · 옅은 회색 면 | `outline` |
| 면 · 테두리 없는 글 버튼 | `ghost` |
| 밑줄 작은 글자 버튼(주 버튼 아래) | `text` |
| 빨강 옅은 면 · 빨강 글 | `danger` |
| 빨강 채움 — 확인 모달의 실행 버튼(Modal `confirmTone="error"`) | `danger-solid` |
| 빨강 채움 — 그 밖의 위험 행동 | `danger` |

### 13.5 옛 CSS · 전역 클래스

- 어긋남: DS 컴포넌트로 바꾼 뒤에도 옛 버튼 · 창 · 칸 CSS 를 불러오면 전역 클래스(`.btn` · `.modal` · `.input`)가 DS 컴포넌트 위에 겹친다.
- 할 일: 바꾼 컴포넌트의 옛 CSS import 를 지우고, 전역 클래스가 남은 곳을 찾는다.

```bash
grep -rnE "import .*\.css|className=\"[^\"]*\b(btn|modal|input)\b" frontend/src
```

```powershell
# Windows(PowerShell)
Get-ChildItem frontend/src -Recurse -File | Select-String -Pattern 'import .*\.css|className="[^"]*\b(btn|modal|input)\b'
```

- 문서 기본 글: DS 진입(`design-system` 을 불러오면 함께 오는 `components.css` 의 `styles/base.css`)이 문서 바탕(`html` · `--color-bg-secondary`)과 `body` 의 글자색(`--color-text-primary`) · 글자 크기 · 줄 높이(14 · `--line-height-normal` · 「앱 안 · 폰」 15 / 22)를 명시도 0(`:where`)으로 정하고, `body` 바깥 여백을 0 으로 둔다. 서비스 CSS 의 `body` 규칙은 늘 이기므로, 같은 일을 하던 서비스 규칙은 지우고 다른 값이 필요할 때만 남긴다.
- 스크롤 바는 겹쳐 뜬다(9.6). 바 폭만큼 오른쪽 여백을 주던 서비스 규칙(`scrollbar-gutter` · `padding-right` 보정 · `overflow-y: scroll`)은 지운다. 서비스가 만든 세로 스크롤 칸은 ScrollArea 로 바꾼다.

### 13.6 선언형 API

- 어긋남: Table · Dropdown · Tabs 는 자식 마크업이 아니라 자료로 그린다(`columns` · `rows` · `options` · `items`). 서비스의 `<tr>` · `<option>` 마크업을 그대로 넘기면 그려지지 않는다.
- 할 일: 자료 배열로 옮긴다. 칸 안 다른 컴포넌트는 `columns[].render`, 불규칙한 표는 `<table className="ds-table ds-table--tint">` 를 직접 쓴다(9.3).

### 13.7 필수 prop · 기본값 차이

| 컴포넌트 | 차이 | 할 일 |
| --- | --- | --- |
| Loading | `loading` 필수 · 0.3초 안에 끝나면 보이지 않고 한번 보이면 최소 0.5초(9.5) | 「불러오는 중」 문구를 바로 띄우던 화면은 이 지연을 전제로 본다 |
| TextField | 값은 `onValueChange(v)` 로 받는다. `onChange` 는 이벤트 | `e.target.value` 를 읽던 처리기는 `onValueChange` 로 |
| Modal | `open` · `title` 필수 · 열고 닫기는 서비스가 제어 | `onClose` 에서 `open` 을 false 로 |
| Button · ButtonGroup · Tabs(Chip · Tag · CountBadge · AvatarGroup · Link 도 같음) | 격자 칸 · 세로 flex 칸 안에서도 내용 폭(1.4) — 칸 폭으로 늘어나지 않는다 | 칸을 채우던 버튼 · 묶음 · 탭에 `fullWidth`(묶음 · 탭은 `width` 도). 찾기: 화면을 연 채 개발 도구 콘솔에서 아래 줄을 돌리면 격자 · 세로 flex 바로 안의 버튼 · 묶음 · 탭이 빨간 테두리로 보인다 — 그중 칸을 채워야 할 것만 고친다 |

```js
document.querySelectorAll(".ds-btn, .ds-btn-group, .ds-tabs").forEach((el) => {
  const p = getComputedStyle(el.parentElement);
  const fills = p.display.includes("grid") || (p.display.includes("flex") && p.flexDirection.startsWith("column"));
  if (fills) el.style.outline = "2px solid red";
});
```

## 14. 컴포넌트 참조

컴포넌트마다 쓰임 · 가장 짧은 예 · props 표 · 데이터 모양 · 쓸 때 · 쓰지 않을 때 · 규칙. 이 절은 미리보기 스펙과 d.ts 에서 만든다(`npm run docs`) — 손으로 고치지 않는다.

<!-- 컴포넌트 참조 시작 -->

### 컴포넌트 · 입력

#### Button

행동 실행 버튼 — 화면의 주 행동은 하나(primary).

```jsx
import { LuChevronLeft, LuChevronRight } from "react-icons/lu";

<Button>
  새로 만들기
</Button>

<Button
  variant="text"
>
  요청 취소
</Button>

<ButtonGroup
  aria-label="기간 넘김"
>
  <Button
    icon={LuChevronLeft}
  >
    이전
  </Button>
  <Button>
    오늘
  </Button>
  <Button
    icon={LuChevronRight}
    iconPosition="end"
  >
    다음
  </Button>
</ButtonGroup>
```

| props | 값 | 기본값 | 타입 | 뜻 |
|---|---|---|---|---|
| `variant` | primary · secondary · outline · ghost · danger · danger-solid · contrast · text | primary | `ButtonVariant` | 쓰임 견본 참고 · contrast 는 중단에만 · text 는 12/600 밑줄 글자(size 와 상관없음 · 손가락 기기 누를 곳 44) · 묶음에는 ghost · text 를 쓰지 않음 |
| `size` | sm · md · lg · xl | md | `"sm" \| "md" \| "lg" \| "xl"` | 크기 표 |
| `shape` | corner · round | corner | `Shape` | 모서리 · 알약(아이콘만이면 동그라미) |
| `icon` |  |  | `Icon` | react-icons/lu 에서 골라 넘긴다 |
| `iconPosition` | start · end · only | start | `"start" \| "end" \| "only"` | start 뜻 · end 방향 · only 아이콘만(aria-label 필수) — only + ghost 가 배경 없는 아이콘 버튼 |
| `fullWidth` | true · false | false | `boolean` | 놓인 칸 채움 — 묶음 견본은 묶음이 채우고 칸이 폭을 똑같이 나눔 |
| `width` | 숫자 0 ~ 600 |  | `number \| string` | 묶음(ButtonGroup) 폭 px(0 = 내용 폭) — grow 칸이 남는 폭을 채우고, 없으면 글 칸이 똑같이 나눔 · 묶음 견본만 |
| `grow` | true · false | false | `boolean` | 묶음 · 가로 줄 안에서 남는 폭 채움 — 묶음 견본은 가운데 「오늘」이 채우고 양 끝은 내용 폭 |
| `disabled` | true · false | false | `boolean \| undefined` |  |
| `loading` | true · false | false | `boolean` | 폭 유지 · 다시 못 누름 · 기본 견본만 |
| `children` | 글 |  | `ReactNode \| undefined` | 버튼 글 · 기본 견본만 |
| `href` | true · false | false | `string` | 주면 링크(a) — 다른 화면 · 바깥 주소로 · 기본 견본만 |
| `aria-label` | 글 |  | `string \| undefined` | 아이콘만 있을 때 필수 · 묶음은 묶음 이름(필수) |
| `target` |  |  | `string` |  |
| `rel` |  |  | `string` |  |

쓸 때:

- primary — 화면의 주 행동 하나 · 목록 화면의 새로 만들기
- secondary — 카드 · 구역 안의 추가
- outline · ghost — 취소 · 닫기 · 보조 도구 · 약한 행동
- text — 주 버튼 아래 드문 되돌림 행동
- 묶음 — 누르는 순간 실행되는 이어진 행동(이전 · 오늘 · 다음)

쓰지 않을 때:

- 화면 이동 링크를 버튼으로 꾸미기
- 취소 · 닫기에 secondary
- 중단이 아닌 행동에 contrast(작업 줄 주 행동은 secondary sm)
- 자주 쓰는 행동 · 화면 이동에 text — 이동은 Link
- 쪽 넘김 — Pagination
- 여럿 중 하나를 골라 두는 것(보기 전환 · 기간 단위) — Tabs 세그먼트

규칙:

- variant 쓰임은 STYLE 4.1 · 표 · 필터 행동 줄의 주 행동 하나는 secondary sm(STYLE 4.2).
- text 는 12/600 · 보조 글 색 · 옅은 테두리 색 밑줄(쓰임 · 누르는 면은 STYLE 4.1). 화면 이동은 Link.
- 아이콘: icon + iconPosition(start 뜻 · end 방향 · only). 아이콘만 있는 버튼은 aria-label 필수 — ghost 면 배경 없는 꼴(IconButton), 그 밖의 variant 는 배경이 깔린다. 아이콘 크기 sm 16 · md 20(글과 함께면 14 · 16).
- 묶음(ButtonGroup)은 붙이기 · 사이 선 · 양 끝 모서리만 맡는다 — orientation 가로 · 세로 · 사이 선 1px 하나 · 묶음 이름(aria-label) 필수. 묶음 안 버튼은 저마다 icon · iconPosition · size 를 가진다(견본: 이전 start · 오늘 없음 · 다음 end). 칸 폭은 내용 폭이 기본 — 묶음 fullWidth · width 면 grow 칸이 남는 폭을 채우고, grow 칸이 없으면 똑같이 나눈다.
- round 는 폰 아래 행동 줄과 떠 있는 버튼에만(STYLE 4.3).

#### Link

글자 링크 — 문장 안 · 줄 끝에서 다른 화면 · 바깥 주소로. 버튼 모양 이동은 Button href.

```jsx
<Link
  href="#link"
>
  운영 정책
</Link>
```

| props | 값 | 기본값 | 타입 | 뜻 |
|---|---|---|---|---|
| `tone` | primary · neutral | primary | `Extract<Tone, "primary" \| "neutral">` | primary 링크 색 · neutral 둘레 글자색(줄 끝 · 표 칸처럼 자리로 드러날 때) |
| `external` | true · false | false | `boolean` | 새 창 — target · rel · 끝 아이콘 · 화면 읽기 「(새 창)」 |
| `underline` | true · false | false | `boolean` | 밑줄 늘 보임 — 없으면 올림 · 포커스 때만 |
| `children` (필수) | 글 |  | `ReactNode` |  |
| `href` (필수) |  |  | `string` |  |

쓸 때:

- 문장 안에서 다른 화면 · 문서로 보낼 때
- 표 칸 · 줄 끝의 짧은 이동

쓰지 않을 때:

- 화면의 행동(저장 · 보내기) — Button
- 버튼 모양 이동 — Button href

규칙:

- 밑줄은 올림 · 포커스 때만(underline 이면 늘 — 색만으로 링크가 드러나지 않는 곳). 링크 글은 갈 곳의 이름으로 쓴다(「여기」 · 「더 보기」 쓰지 않음).
- 바깥 주소는 external — 새 창으로 연다.

#### TextField

한 줄 · 여러 줄 글 입력 — 숫자 · 전화 · 메일 형식 · 검색 필드 · 단위.

```jsx
<TextField
  label="이름"
  value={value}
  onValueChange={onValueChange}
/>
```

| props | 값 | 기본값 | 타입 | 뜻 |
|---|---|---|---|---|
| `variant` | outline · underline · soft |  | `"outline" \| "underline" \| "soft"` | 관리 화면 outline(기본) · 직원 양식 underline · 필터 줄 soft(회색 면 · FilterBar 안에서는 기본) |
| `shape` | corner · round | corner | `Shape` | 모서리 · 알약(STYLE 4.3) |
| `size` | sm · md · lg · xl | md | `"sm" \| "md" \| "lg" \| "xl"` | sm 표 · 필터 · md 양식 · lg 큰 양식 · xl 로그인 · 가입 — 레이블 12 · 14 · 16 · 16 |
| `type` | text · search | text | `string` | search 면 찾기 꼴 — 돋보기 · 지우기 버튼 · 키보드 「검색」 키가 기본 |
| `icon` |  |  | `Icon` | react-icons/lu 에서 골라 넘긴다 |
| `iconPosition` | start · end | start | `"start" \| "end"` | 뒤 = 방향 · 상태 — 차례: 앞 아이콘 · prefix · 값 · suffix · 뒤 아이콘 · 지우기 |
| `filled` | true · false | false | `boolean` | 읽기 전용 회색 — 고르기 · 복사 됨 |
| `multiline` | true · false | false | `boolean` | 여러 줄 — 내용만큼 늘어남(3 ~ 12줄) |
| `required` | true · false | false | `boolean \| undefined` |  |
| `disabled` | true · false | false | `boolean \| undefined` |  |
| `label` | 글 |  | `ReactNode` |  |
| `placeholder` | 글 |  | `string \| undefined` |  |
| `hint` | 글 |  | `ReactNode` |  |
| `error` | 글 |  | `ReactNode` | 글이 있으면 오류 |
| `prefix` | 글 |  | `ReactNode` | 값 앞 글(₩ · +82) — suffix 와 짝 |
| `suffix` | 글 |  | `ReactNode` | 값 뒤 글(단위 원 · 명) |
| `clearable` | true · false | false | `boolean` | 값 있을 때 ✕ |
| `inputMode` | text · numeric · decimal · tel · email | text | `InputMode` | numeric · decimal · tel 은 자동 형식 — tel = 010-1234-5678 |
| `limit` | 숫자 1 ~ 9999 |  | `number` | 글자 수 한도 — 아래 오른쪽 n / limit · 넘으면 오류 모양 |
| `min` | 숫자 0 ~ 99999 |  | `number` | 숫자 칸 범위 — 칸을 벗어날 때 맞춤 |
| `max` | 숫자 0 ~ 99999 |  | `number` |  |
| `step` | 숫자 0.5 ~ 1000 |  | `number` | ↑↓ 키 · 증감 버튼 한 칸(없으면 1) |
| `stepper` | true · false | false | `boolean` | 끝 − · + 버튼 |
| `height` |  |  | `number \| string` | 여러 줄 칸 높이(숫자 = px · 글 = CSS 길이) — 칸(테두리 박스)이 처음부터 그 높이 · 넘치는 내용은 칸 안 스크롤 · 안 주면 내용만큼 늘어남(3 ~ 12줄) · multiline 일 때만 |
| `value` |  |  | `string` |  |
| `defaultValue` |  |  | `string` |  |
| `onValueChange` |  |  | `(v: string) => void` |  |

쓸 때:

- 한 줄 글 · 숫자 · 전화 · 찾기(type="search")
- 글자 수 한도는 limit · 여러 줄은 multiline · 단위는 suffix

쓰지 않을 때:

- 정해진 값에서 고르기 — Dropdown
- 파일 — FileField

규칙:

- filled(회색)는 읽을 수만 있는 값 — 고르기 · 복사 됨. 표준 readOnly 도 같은 모양 · 막힌 칸은 disabled(흐림).
- numeric · decimal · tel 은 입력하는 대로 형식이 붙는다(천 단위 쉼표 · 하이픈).
- 검색 필드는 type="search" — 자리 글 · 이름표 · 결과 목록은 STYLE 9.1.

#### OtpField

인증 번호 입력 — 칸마다 숫자 하나. 다음 칸으로 넘어가고, 붙여 넣으면 나눠 채운다.

```jsx
<OtpField
  value={value}
  onChange={onChange}
  label="인증 번호"
/>
```

| props | 값 | 기본값 | 타입 | 뜻 |
|---|---|---|---|---|
| `variant` | outline · underline | outline | `"outline" \| "underline"` | underline = 아래 선만 · 입력 대기 칸은 두 꼴 모두 2px 대표색(입력 필드 포커스 선과 같음) · 오류는 모든 칸 error |
| `length` | 숫자 4 ~ 8 | 6 | `number` | 자릿수 |
| `disabled` | true · false | false | `boolean` |  |
| `label` | 글 |  | `ReactNode` |  |
| `hint` | 글 |  | `ReactNode` |  |
| `error` | 글 |  | `ReactNode` | 글이 있으면 오류 |
| `value` |  |  | `string` | 채워진 숫자만 이은 글(예: "123456") — 가운데 칸만 지우고 고칠 수 있고, 빈칸이 있는 동안은 길이가 자릿수보다 짧다 |
| `onChange` |  |  | `(value: string) => void` |  |

쓸 때:

- 문자 · 메일로 받은 인증 번호

쓰지 않을 때:

- 비밀번호 · 긴 코드 — TextField

규칙:

- 문자로 온 인증 번호는 폰이 자동으로 채운다.
- 가운데 칸만 지우고 고칠 수 있다(뒤 숫자는 제자리). value 는 채워진 숫자만 이은 글 — 다 찼는지는 길이로 본다.

#### FileField

파일 올리기 — 누르면 파일 고르기, 넓은 화면은 끌어 놓기도 된다.

```jsx
<FileField
  label="첨부 파일"
  value={value}
  onChange={onChange}
/>
```

| props | 값 | 기본값 | 타입 | 뜻 |
|---|---|---|---|---|
| `variant` | field · drop | field | `"field" \| "drop"` | drop = 끌어 놓는 큰 칸 + 고른 파일 목록 |
| `size` | sm · md · lg | md | `"sm" \| "md" \| "lg"` | 크기 표 |
| `required` | true · false | false | `boolean` |  |
| `label` | 글 |  | `ReactNode` |  |
| `disabled` | true · false | false | `boolean` |  |
| `placeholder` | 글 | 파일 선택 | `string` | drop 은 「파일을 끌어 놓거나 눌러서 선택」 |
| `hint` | 글 |  | `ReactNode` |  |
| `error` | 글 |  | `ReactNode` | 글이 있으면 오류 |
| `multiple` | true · false | false | `boolean` | 여럿 — 「이름 외 n」 |
| `accept` | none · image/* · .xlsx,.csv · .pdf,image/* | none | `string` | 끌어 놓은 파일도 같은 조건으로 거름 · 기본 도움말 |
| `value` |  |  | `File[]` |  |
| `onChange` |  |  | `(files: File[]) => void` |  |
| `title` |  |  | `ReactNode` | 놓는 칸 안 제목(drop) — 아이콘 아래 굵은 한 줄(EmptyState 제목과 같은 글) · placeholder 는 그 아래 설명 · 화면 읽기 이름에 들어감(이름표 + 제목) · field 꼴은 입력 요소의 title 속성 |
| `height` |  |  | `number \| string` | 놓는 칸 높이(drop · 숫자 = px · 글 = CSS 길이) — 놓는 칸이 그 높이에 서고 아이콘 · 제목 · 설명은 가운데 · 안 주면 최소 132(내용만큼) · 폭은 감싸는 칸이 정함 · field 꼴은 받지 않음 |

데이터 모양:

- `value` 한 칸 — `{ lastModified: number; name: string; webkitRelativePath: string; size: number; type: string; arrayBuffer: Promise<ArrayBuffer>; bytes: Promise<Uint8Array<ArrayBuffer>>; slice: Blob; stream: ReadableStream<Uint8Array<ArrayBuffer>>; text: Promise<string> }`

쓸 때:

- 양식 안의 첨부 한 줄 — field
- 파일 올리기가 화면의 주 행동 — drop

쓰지 않을 때:

- 폰에서 drop 을 여러 개 — field 로 줄인다

규칙:

- field 는 양식 안의 한 줄, drop 은 파일 올리기가 화면의 주 행동일 때 쓰는 큰 칸.
- hint 를 비우면 accept 로 도움말을 만든다 — image/* 이미지 · .xlsx XLSX · multiple 이면 「 · 여러 개」.

#### FieldGroup

양식 칸 묶음 — 묶음 이름 · 설명 · 오류를 한 번 달고 칸을 놓는다.

```jsx
<FieldGroup
  label="대상자"
>
  <TextField
    label="이름"
    placeholder="홍길동"
  />
  <TextField
    label="메일"
    placeholder="kim@example.com"
    inputMode="email"
  />
</FieldGroup>
```

| props | 값 | 기본값 | 타입 | 뜻 |
|---|---|---|---|---|
| `orientation` | vertical · horizontal · inline | vertical | `"vertical" \| "horizontal" \| "inline"` | horizontal = 짧은 칸 짝 · inline = 이름표 왼쪽(639 이하는 세로) |
| `label` | 글 |  | `ReactNode` |  |
| `description` | 글 |  | `ReactNode` |  |
| `error` | 글 |  | `ReactNode` | 글이 있으면 묶음 오류 |
| `children` (필수) |  |  | `ReactNode` |  |

쓸 때:

- 주소 · 기간처럼 함께 적는 칸
- 관리 화면 긴 양식 — inline(이름표 왼쪽)

쓰지 않을 때:

- 칸 하나 — TextField 의 label · hint

규칙:

- 묶음 안 칸 사이 16 · 묶음 이름 ↔ 설명 8.

#### Dropdown

목록에서 하나 · 여럿 고르기 — 선택지가 많으면 찾기(searchable).

```jsx
const options = [
  { value: "a", label: "접수" },
  { value: "b", label: "검토 중" },
  { value: "c", label: "완료" },
];

<Dropdown
  label="상태"
  options={options}
  value={value}
  onChange={onChange}
/>

<Dropdown
  label="상태"
  options={options}
  value={value}
  onChange={onChange}
/>
```

| props | 값 | 기본값 | 타입 | 뜻 |
|---|---|---|---|---|
| `variant` | outline · soft |  | `"outline" \| "soft"` | 면 꼴 — outline 테두리(기본 · 양식) · soft 회색 면(필터 줄 · FilterBar 안에서는 기본) |
| `shape` | corner · round | corner | `Shape` | 모서리 · 알약(STYLE 4.3) |
| `size` | sm · md · lg · xl | md | `"sm" \| "md" \| "lg" \| "xl"` |  |
| `required` | true · false | false | `boolean` |  |
| `disabled` | true · false | false | `boolean` | 칸 바탕 회색 |
| `label` | 글 |  | `ReactNode` |  |
| `placeholder` | 글 | 선택 | `string` |  |
| `hint` | 글 |  | `ReactNode` |  |
| `error` | 글 |  | `ReactNode` | 글이 있으면 오류 |
| `allLabel` | 글 | 전체 | `string` | 여럿 고르기의 전체 줄 이름 · 모두 고르면 칸 글도 이것(「전체 부서」) · 일부면 「A 외 n」 |
| `searchable` | true · false | false | `boolean` | 검색 필드(Combobox) |
| `multiple` | true · false | false | `M` | 「A 외 n」 |
| `display` | summary · chips | summary | `"summary" \| "chips"` | 여러 개 고른 값 — 「A 외 n」 · 칸 안 칩 + × |
| `onClick` | true · false | false | `() => void` | 고르기 칸 — 목록 대신 이것을 부름(모달 · 시트는 서비스가 엶) · 칸 글은 value 그대로 |
| `clearable` | true · false | false | `boolean` | 고른 값 지우기 × |
| `options[].leading` | true · false | false | `ReactNode` | 항목 앞 칸(Avatar · 아이콘) |
| `options` (필수) | 자료 |  | `Option[]` | 선택지 — 설명 · 묶음은 비우면 없음 · searchable 을 바꾸면 견본 선택지로 돌아감 |
| `shortcut` | true · false | true | `boolean` | 여럿 고르기 적용 · 닫기 단축키 mod+Enter |
| `name` |  |  | `string` | 폼 제출 이름 — 고른 값을 숨은 입력으로 싣는다(여럿 고르기는 같은 이름 여러 값) |
| `value` |  |  | `DropdownValue<M>` |  |
| `defaultValue` |  |  | `DropdownValue<M>` |  |
| `onChange` |  |  | `(v: DropdownValue<M>) => void` |  |
| `aria-label` |  |  | `string` | label 이 없을 때의 이름 |

데이터 모양:

- `options` 한 칸 — `{ value: string; label: string; description?: string; leading?: ReactNode; group?: string; disabled?: boolean }` · 고를 것 — 고르기 칸(onClick)이면 빈 배열

쓸 때:

- 선택지 다섯 개 이상에서 하나 · 여럿 고르기
- 선택지가 많으면 찾기

쓰지 않을 때:

- 둘 ~ 넷 중 하나 — Tabs(segment) · Radio
- 켜고 끄기 — Switch

규칙:

- 폰도 칸 바로 아래에 열린다(STYLE 9.4).
- options 는 [{ value, label, description?, group?, disabled? }] · multiple 이면 value 는 배열.
- 여럿 고르기 패널 — 「전체」 줄과 아래 「선택 해제 · 적용」 줄은 제자리 · 항목만 그 사이에서 넘긴다. 「전체」 아래 선은 체크박스 왼끝부터 패널 오른쪽 여백까지(리스트 줄 선과 같은 들임) · 아래 버튼 줄 위에는 선 없음. 내리면 「전체」 줄 아래 그림자(--shadow-sm) · 아래로 남은 항목은 끝 흐림.

#### DatePicker

날짜 · 기간 · 주 · 달 · 분기 · 해 고르기 — 달력 · 기간 빠른 선택 · 앞뒤 넘김(nav).

품은 컴포넌트: PeriodNav

```jsx
<DatePicker
  label="요청일"
  value={value}
  onChange={onChange}
/>

<DatePicker
  label="요청일"
  value={value}
  onChange={onChange}
/>
```

| props | 값 | 기본값 | 타입 | 뜻 |
|---|---|---|---|---|
| `variant` | outline · soft |  | `"outline" \| "soft"` | 면 꼴 — outline 테두리(기본 · 양식) · soft 회색 면(필터 줄 · FilterBar 안에서는 기본) |
| `mode` | day · day-time · week · month · quarter · year · range · range-time | day | `Exclude<DateMode, "range" \| "range-time">` | 헤더를 누르면 위 단계(날짜 → 달 → 해) |
| `layout` | grid · list | grid | `"grid" \| "list"` | list = 이번 기간부터 거꾸로 ✓ 목록(조회 기간) |
| `opener` | field · button · text | field | `"field" \| "button" \| "text"` | 여는 꼴 — 입력 필드(끝 아이콘) · 테두리 버튼(앞 아이콘 + 값) · 테두리 없는 글(앞 아이콘) |
| `shape` | corner · round | corner | `Shape` | 모서리 · 알약 — 한 줄에 놓이는 칸 · 버튼 · 세그먼트는 같은 shape |
| `size` | sm · md · lg · xl | md | `"sm" \| "md" \| "lg" \| "xl"` | 크기 표 |
| `required` | true · false | false | `boolean` |  |
| `disabled` | true · false | false | `boolean` |  |
| `label` | 글 |  | `ReactNode` |  |
| `placeholder` | 글 |  | `string` |  |
| `hint` | 글 |  | `ReactNode` |  |
| `error` | 글 |  | `ReactNode` | 글이 있으면 오류 |
| `presets` | true · false | false | `boolean \| Preset[]` | 기간 빠른 선택 — 오늘 · 1주일 · 1개월 · 3개월 |
| `minuteStep` | 5 · 10 · 15 · 30 | 10 | `number` | 시각 휠 분 간격 |
| `nav` | true · false | false | `boolean` | 칸 양옆 이전 · 다음 — mode 의 한 단위만큼(trigger 와 함께면 그 양옆 · STYLE 9.2) |
| `weekStart` | sun · mon | sun | `"sun" \| "mon"` | 한 주의 시작 — 일 ~ 토(기본) · 월 ~ 일 |
| `weekendColor` | true · false | true | `boolean` | 일요일 빨강 · 토요일 파랑 — 끄면 주말도 검정(공휴일 빨강은 늘) |
| `trigger` | true · false | false | `(s: { open: boolean; text: string; toggle: () => void; ref: RefObject<HTMLElement \| null>; }) => ReactNode` | opener 셋에 없는 꼴 — 서비스 버튼으로 열기(STYLE 9.2) |
| `holidays` | true · false | false | `Holiday[]` | 공휴일 목록 — 서버가 넘김(useHolidays · STYLE 9.2) |
| `min` |  |  | `string` | 넘길 수 있는 앞 끝 · 기본 올해−5년 |
| `max` |  |  | `string` | 넘길 수 있는 뒤 끝 · 기본 올해+2년 |
| `needConfirm` | true · false |  | `boolean` | 「확인」으로 닫기 — 비우면 기간 · 시각 mode 만(STYLE 9.2) |
| `onViewChange` |  |  | `(year: number, month: number) => void` | 보는 달이 바뀔 때(year, month 1~12) — 그 해 공휴일을 불러올 때(useHolidays) · 달 · 분기 보기는 그 해 1월 · 해 보기(10년)는 부르지 않음 |
| `value` |  |  | `string` |  |
| `onChange` |  |  | `(v: string) => void` |  |

데이터 모양:

- `holidays` 한 칸 — `{ date: string; name: string }`

쓸 때:

- 날짜 · 기간 · 주 · 달 · 분기 · 해 고르기
- 조회 기간은 presets · layout="list"

쓰지 않을 때:

- 시각만 — TimePicker
- 선택지가 서너 개인 기간 — Tabs(segment)

규칙:

- 폰은 가운데 모달 · 넓은 화면은 칸 아래 팝업(STYLE 9.4).
- 확인으로 닫는 꼴(기간 · 시각)은 아래 줄이 [지우기] ··· [취소] [확인]. 닫힘 · 시각 다이얼 · 지우기 · 공휴일은 STYLE 9.2.

#### PeriodNav

기간 넘기기 — [‹ 기간 ›] 한 묶음 + 지금 기간으로 돌아가기. 날 · 주 · 달 · 분기 · 해.

DatePicker 쪽에 든다.

```jsx
// fullWidth — 놓인 칸의 폭을 채운다(폭은 감싼 칸이 정함)
<PeriodNav
  mode="week"
  value={value}
  onChange={onChange}
  label="주 선택"
/>

<PeriodNav
  mode="week"
  value={value}
  onChange={onChange}
  label="주 선택"
  fullWidth
/>
```

| props | 값 | 기본값 | 타입 | 뜻 |
|---|---|---|---|---|
| `mode` | day · week · month · quarter · year | day | `PeriodMode` | 한 칸의 단위 — 값 꼴은 DatePicker 와 같음 |
| `size` | sm · md | md | `"sm" \| "md"` | md 두 줄(기간 + 보조 글) · sm 한 줄(패널 헤더 · 도구 줄) |
| `fullWidth` | true · false | false | `boolean` | 줄 폭 채움 — 화살표 양 끝 · 기간과 보조 글 한 줄(폰 띠) |
| `relative` | true · false | true | `boolean` | 보조 글 — 이번 주 · 지난주 · 3주 전 |
| `weekStart` | sun · mon | sun | `"sun" \| "mon"` | 한 주의 시작 — 일 ~ 토(기본) · 월 ~ 일 |
| `disabled` | true · false | false | `boolean` |  |
| `today` | true · false | false | `boolean` | 다른 기간을 볼 때 지금 기간 버튼(오늘 · 이번 주 · 이번 달 …) |
| `picker` | true · false | true | `boolean` | 기간 이름을 누르면 DatePicker 팝업 |
| `options` | true · false | false | `string[]` | 넘길 수 있는 기간(오름차순) — 견본은 빈 기간 둘을 건너뜀 · 없으면 한 단위씩 |
| `format` |  |  | `(value: string) => ReactNode` | 기간 이름 바꾸기 — 없으면 11월 16일 – 22일 · 2026년 11월 |
| `min` |  |  | `string` | 이 날이 든 기간까지 |
| `max` |  |  | `string` |  |
| `value` (필수) |  |  | `string` | 지금 보는 기간 |
| `onChange` |  |  | `(value: string) => void` |  |
| `label` (필수) |  |  | `string` | 묶음 이름(aria-label) — 「주 선택」 · 「기준 기간」 |

쓸 때:

- 주간 일정 · 기준 기간처럼 한 기간씩 앞뒤로 넘겨 보는 화면
- 지금 기간으로 바로 돌아갈 버튼이 필요할 때

쓰지 않을 때:

- 기간을 시작 · 끝으로 고름 — DatePicker mode range
- 양식 칸 안의 날짜 — DatePicker(nav 로 앞뒤 버튼)

규칙:

- 화살표는 기간 이름 바로 옆에 둔다. 이름 칸 폭은 가장 긴 기간 이름이다.
- 끝(min · max · options 의 처음 · 끝)에서는 그쪽 화살표가 꺼진다. 데이터가 있는 기간만 오가면 options.
- 지금 기간 버튼(today)는 다른 기간을 볼 때만 보인다. 폰은 떠 있는 바로 가기(FloatDock)를 따로 두면 주지 않는다.
- 바뀌는 내용은 ViewSwitch(onPrev · onNext)로 감싼다.

#### TimePicker

시각 고르기 — 시 · 분 휠, 취소 · 확인.

```jsx
<TimePicker
  label="출발 시각"
  value={value}
  onChange={onChange}
/>

<TimePicker
  label="출발 시각"
  value={value}
  onChange={onChange}
/>
```

| props | 값 | 기본값 | 타입 | 뜻 |
|---|---|---|---|---|
| `variant` | outline · soft |  | `"outline" \| "soft"` | 면 꼴 — outline 테두리(기본 · 양식) · soft 회색 면(필터 줄 · FilterBar 안에서는 기본) |
| `opener` | field · button · text | field | `"field" \| "button" \| "text"` | 여는 꼴 — 입력 필드(끝 아이콘) · 테두리 버튼(앞 아이콘 + 값) · 테두리 없는 글(앞 아이콘) |
| `shape` | corner · round | corner | `Shape` | 모서리 · 알약 — 한 줄에 놓이는 칸 · 버튼 · 세그먼트는 같은 shape |
| `size` | sm · md · lg · xl | md | `"sm" \| "md" \| "lg" \| "xl"` |  |
| `required` | true · false | false | `boolean` |  |
| `disabled` | true · false | false | `boolean` |  |
| `label` | 글 |  | `ReactNode` |  |
| `placeholder` | 글 | 시각 선택 | `string` |  |
| `hint` | 글 |  | `ReactNode` |  |
| `error` | 글 |  | `ReactNode` | 글이 있으면 오류 |
| `minuteStep` | 5 · 10 · 15 · 30 | 10 | `number` | 분 간격 |
| `min` | none · 09:00 | none | `string` | 이보다 이른 시각 막음 |
| `value` |  |  | `string` | 'HH:MM'(24시간) |
| `onChange` |  |  | `(v: string) => void` |  |

쓸 때:

- 시각 하나(24시간 · 분 간격)

쓰지 않을 때:

- 날짜와 함께 — DatePicker mode="day-time"

규칙:

- 폰은 가운데 모달 · 넓은 화면은 칸 아래 팝업(STYLE 9.4). 24시간 · 분 간격.
- 고른 값은 휠 가운데 줄에만 보이고 그 숫자에 바로 친다 · 보이는 줄 수는 STYLE 9.2. 범위 밖은 가장 가까운 값으로 맞추고 휠 아래 한 줄로 알린다 · Esc 는 친 것만 취소(한 번 더 Esc 면 창 닫기).

#### Slider

범위 안 값 하나를 끌어서 고른다. 값은 이름 오른쪽에 숫자로.

```jsx
<Slider
  value={value}
  onChange={onChange}
  label="알림 소리"
/>
```

| props | 값 | 기본값 | 타입 | 뜻 |
|---|---|---|---|---|
| `step` | 숫자 1 ~ 50 | 1 | `number` |  |
| `disabled` | true · false | false | `boolean` |  |
| `label` | 글 |  | `ReactNode` |  |
| `unit` | 글 |  | `string` | 값 뒤 단위 |
| `min` | 숫자 0 ~ 1000 | 0 | `number` | 범위 아래 끝 |
| `max` | 숫자 1 ~ 1000 | 100 | `number` | 범위 위 끝 |
| `value` (필수) |  |  | `number` |  |
| `onChange` |  |  | `(value: number) => void` |  |

쓸 때:

- 소리 · 밝기처럼 대강 정하는 값

쓰지 않을 때:

- 정확한 숫자 — TextField

규칙:

- 정확한 값이 필요하면 TextField(numeric).

#### Chip

누르는 칩 — filter 는 조건 고르기, input 은 고른 값 표시(✕ 로 빼기).

```jsx
<Chip
  selected={selected}
  onClick={onClick}
>
  영업
</Chip>
```

| props | 값 | 기본값 | 타입 | 뜻 |
|---|---|---|---|---|
| `variant` | filter · input | filter | `"filter" \| "input"` |  |
| `icon` |  |  | `Icon` | react-icons/lu 에서 골라 넘긴다 |
| `iconPosition` | start · end | start | `"start" \| "end"` | 앞 = 뜻 · 뒤 = 방향 · 상태 |
| `size` | xs · sm · md | sm | `"xs" \| "sm" \| "md"` | 높이 · 글 · 좌우가 함께 |
| `disabled` | true · false | false | `boolean` | 누름 · 빼기(✕) 막음 |
| `selected` |  |  | `boolean` | filter 고른 칩 — 견본은 칩을 눌러 봄 |
| `check` | true · false | true | `boolean` | 고른 칩 앞 ✓ |
| `children` | 자료 |  | `ReactNode` | 칩 글 — 줄마다 칩 하나 · 견본 코드는 첫 칩 · input 칩은 ✕ 로 줄이 빠짐 |
| `onRemove` |  |  | `() => void` | input 칩 ✕ 빼기 |
| `onClick` |  |  | `() => void` |  |

쓸 때:

- filter — 목록 조건 고르기
- input — 고른 값 표시와 빼기

쓰지 않을 때:

- 누르지 않는 표시 — Tag · Status
- 보기 전환 — Tabs

규칙:

- 고른 칩은 --color-selected-bg · input 칩 바탕은 회색 채움(영역에 data-fill="solid" 면 불투명).
- 보여 주기만 하는 표시는 Tag · Status.

#### Checkbox

여럿 고르기 — 하나는 Checkbox, 묶음은 CheckboxGroup. 단계가 있는 고르기는 Tree multiple.

```jsx
const items = [
  { value: "p1", label: "홍길동", description: "과장" },
  { value: "p2", label: "김철수", description: "대리" },
  { value: "p3", label: "이영희", description: "차장" },
];

<CheckboxGroup
  items={items}
  value={value}
  onChange={onChange}
  aria-label="담당자"
/>
```

| props | 값 | 기본값 | 타입 | 뜻 |
|---|---|---|---|---|
| `line` | none · horizontal | none | `Exclude<Line, "vertical">` | horizontal 줄 사이 가로선(양쪽 여백 안 · 맨 위 · 맨 아래 없음) |
| `items[].leading` | true · false | false | `ReactNode` | 이름 앞 칸(Avatar) — 목록 꼴 선택 줄 |
| `disabled` | true · false | false | `boolean` |  |
| `items[].description` | true · false | true | `ReactNode` | 보조 줄 |
| `items` (필수) |  |  | `CheckboxGroupItem[]` |  |
| `value` |  |  | `string[]` | 고른 잎 값 |
| `onChange` |  |  | `(value: string[]) => void` |  |
| `label` |  |  | `ReactNode` |  |
| `aria-label` |  |  | `string` |  |

데이터 모양:

- `items` 한 칸 — `{ value: string; label: ReactNode; description?: ReactNode; leading?: ReactNode; disabled?: boolean }`

쓸 때:

- 여럿 고르기 · 동의

쓰지 않을 때:

- 바로 적용되는 설정 — Switch
- 선택지가 많을 때 — Dropdown
- 단계가 있는 고르기(부모 · 아래) — Tree multiple

규칙:

- 박스 20 · 박스 ↔ 제목 12 · 이름 ↔ 설명 4. 누르는 칸 · 면은 줄 전체(STYLE 3.3).
- 차례: 체크 · 앞 칸 · 제목.
- 레이블 없는 체크(Checkbox aria-label)는 표 줄 선택에만 쓴다.

#### Radio

하나 고르기. 서로 배타인 선택지를 모두 보일 때 쓴다.

```jsx
const options = [
  { value: "a", label: "홍길동" },
  { value: "b", label: "김철수" },
  { value: "c", label: "이영희" },
];

<RadioGroup
  value={value}
  onChange={onChange}
  options={options}
/>
```

| props | 값 | 기본값 | 타입 | 뜻 |
|---|---|---|---|---|
| `line` | none · horizontal | none | `Exclude<Line, "vertical">` | horizontal 줄 사이 가로선 |
| `options[].leading` | true · false | false | `ReactNode` | 이름 앞 칸(Avatar) — 목록 꼴 선택 줄 |
| `disabled` | true · false | false | `boolean` |  |
| `options[].description` | true · false | false | `ReactNode` | 보조 줄 — 글은 options 의 설명 칸 |
| `options` (필수) | 자료 |  | `{ value: string; label: ReactNode; description?: ReactNode; leading?: ReactNode; disabled?: boolean; }[]` | 선택지 |
| `label` |  |  | `ReactNode` |  |
| `value` |  |  | `string` |  |
| `onChange` |  |  | `(v: string) => void` |  |

데이터 모양:

- `options` 한 칸 — `{ value: string; label: ReactNode; description?: ReactNode; leading?: ReactNode; disabled?: boolean }`

쓸 때:

- 서로 배타인 선택지를 모두 보일 때

쓰지 않을 때:

- 선택지가 많을 때 — Dropdown
- 둘 ~ 넷 보기 전환 — Tabs

규칙:

- 원 20 · 이름과 설명 사이 4. 누를 곳은 줄 전체.

#### Switch

바로 적용되는 켜기 · 끄기. 이름 왼쪽 · 스위치 오른쪽.

```jsx
<Switch
  label="결재 알림 받기"
  checked={checked}
  onChange={onChange}
/>
```

| props | 값 | 기본값 | 타입 | 뜻 |
|---|---|---|---|---|
| `checked` | true · false | true | `boolean` |  |
| `disabled` | true · false | false | `boolean` |  |
| `label` | 글 |  | `ReactNode` | 비우면 aria-label 만(줄 안에 스위치만 둘 때) |
| `description` | 글 |  | `ReactNode` | 보조 줄 |
| `aria-label` | 글 |  | `string` | label 이 없을 때 화면 읽기 이름 |
| `onChange` |  |  | `(checked: boolean, e: ChangeEvent<HTMLInputElement>) => void` |  |

쓸 때:

- 누르면 바로 적용되는 켜기 · 끄기

쓰지 않을 때:

- 저장을 눌러야 적용되는 양식 값 — Checkbox

규칙:

- 한 크기만 둔다. 줄 안에 스위치만 둘 때는 aria-label.
- 이름 있는 스위치 줄은 줄 어디를 눌러도 켜진다 — 줄 면은 STYLE 3.3.

### 컴포넌트 · 데이터 표시

#### Tree

나무 — 부서 · 폴더 고르기. 줄 면 하나 = 동작 하나(셰브런까지 — 누르면 고르기 + 펼치기 · 고른 줄을 다시 누르면 접기) · 줄 32 · 한 단 24 · 깊이 한도 없음 · 선 넷 · 하위 줄 묶음은 높이만 열림.

```jsx
const items = [
  {
    id: "c",
    label: "본사",
    meta: 128,
    children: [
      {
        id: "a",
        label: "경영지원본부",
        meta: 42,
        children: [
          {
            id: "a1",
            label: "인사실",
            meta: 12,
            children: [
              { id: "a11", label: "인사기획팀", meta: 6 },
              { id: "a12", label: "보상팀", meta: 6 },
            ],
          },
          { id: "a2", label: "재무실", meta: 9 },
        ],
      },
      {
        id: "b",
        label: "영업본부",
        meta: 61,
        children: [{ id: "b1", label: "영업1팀", meta: 20 }],
      },
      { id: "d", label: "연구소", meta: 25 },
    ],
  },
];
const expanded = ["c", "a", "a1", "b"];

<Tree
  label="조직도"
  items={items}
  value={value}
  onChange={onChange}
  expanded={expanded}
  onExpandedChange={onExpandedChange}
/>
```

| props | 값 | 기본값 | 타입 | 뜻 |
|---|---|---|---|---|
| `line` | none · vertical · elbow · horizontal | none | `TreeLine` | none 들여쓰기만 · vertical 위 단 셰브런 가운데 세로선 · elbow 세로선 + 줄마다 가로 가지 · horizontal 줄 사이 선 — 줄 면 박스 · 이름 자리는 같음 |
| `multiple` | true · false | false | `M` | 체크박스(셰브런 바로 뒤 하나뿐) — 위를 고르면 아래 끝 마디 전부 · 일부면 일부 · 하위가 있는 줄은 줄 누름 = 펼침 · 박스 누름 = 고르기 |
| `icon` |  |  | `Icon` | 앞 아이콘(모든 줄) — 셰브런 → 박스 → 아이콘 → 이름 · 칸 폭 고정 · 줄마다 바꾸려면 마디 icon |
| `stickyPath` | true · false | false | `boolean` | 스크롤 칸 안에서 내리면 위에 경로 한 줄(지나온 위 단 · 넷을 넘으면 처음 · ⋯ · 끝 둘 · 누르면 그 줄로) |
| `items` (필수) |  |  | `TreeNode[]` |  |
| `value` |  |  | `TreeValue<M>` | 고른 마디 id · multiple 이면 고른 끝 마디 id 배열 |
| `onChange` |  |  | `(value: TreeValue<M>, node: TreeNode) => void` | 하나 고르기: 줄을 누르면(고르기) — 하위가 있으면 함께 펼침 · 이미 고른 줄을 누르면 펼침 · 접힘만 바뀌고 부르지 않음. multiple: 고른 끝 마디 id 배열 · 누른 마디 |
| `active` |  |  | `TreeActive<M>` | 체크(multiple)와 함께 쓰는 지금 줄 — 옆 패널에 보이는 줄 하나(고른 줄 면 · 화면 읽기 aria-current). 주면(또는 onActiveChange) 줄 누름 · Enter = 지금 줄(하위가 있으면 함께 펼침 · 지금 줄을 다시 누르면 펼침 · 접힘) · 셰브런 누름 = 펼침 · 접힘 · 박스 누름 · Space = 체크(셰브런 · 박스는 제 면). 주지 않으면 체크만 |
| `onActiveChange` |  |  | `TreeActiveChange<M>` | 지금 줄이 바뀔 때 — 누른 마디 id · 마디(하나 고르기 onChange 와 같은 꼴) · 지금 줄을 다시 누르면 펼침 · 접힘만 바뀌고 부르지 않음 |
| `expanded` |  |  | `(string \| number)[]` | 펼친 마디 id(바깥이 가질 때) |
| `defaultExpanded` |  |  | `(string \| number)[]` | 처음 펼친 마디 id(안에서 가질 때) |
| `onExpandedChange` |  |  | `(ids: (string \| number)[]) => void` |  |
| `label` (필수) |  |  | `string` | 화면 읽기 이름 |

데이터 모양:

- `items` 한 칸 — `{ id: string | number; label: ReactNode; meta?: ReactNode; icon?: Icon | null; children?: TreeNode[]; disabled?: boolean }`

쓸 때:

- 조직도 · 폴더처럼 단이 깊은 고르기(넓은 화면 옆 칸)

쓰지 않을 때:

- 단이 한둘인 목록 — List · ListItem
- 폰에서 조직 고르기 — OrgPicker(카드에 들어가는 꼴)

규칙:

- 줄 32 · 한 단 24(셰브런 칸 = 한 단) · 손가락 기기는 줄만 44. 줄 면은 셰브런 칸부터 칸 오른쪽 끝까지 하나(줄 안 위 2 · 아래 1 을 비운 높이 29 — 이웃 면 사이 3) — 그 안 어디를 눌러도 고르기 + 펼치기 · 포커스 테두리도 그 면.
- 선(line)은 넷 — none(기본) · vertical(위 단 셰브런 가운데 · 아래 단 면과 9 · 첫 자식 줄 위 2 아래에서 시작 · 마지막 자식 줄에서 끝) · elbow(세로선은 마지막 자식 줄 가운데까지 + 줄마다 가로 가지 — 펼친 셰브런 그림 4 앞 · 끝 마디 이름 4 앞) · horizontal(줄 사이 선 · 면과 위아래 1 · 맨 위 줄 위에는 없음 · 위 · 아래 두 줄 가운데 덜 들여쓴 줄의 셰브런 칸에서 시작). 꼴과 관계없이 줄 면 박스 · 이름 자리는 같다.
- 깊이 한도 없음 — 단마다 24 를 들이고 이름은 한 줄 「…」(잘렸을 때만 팝오버) · 이름이 최소 폭 72 에 닿으면 나무 안에서 가로로 스크롤 · 표지(인원 수)는 줄 오른쪽 끝 · 폭 · 높이는 놓인 칸을 따른다.
- 체크박스(multiple)는 셰브런 바로 뒤 하나뿐 — 위를 고르면 아래 끝 마디 전부 · 일부면 일부 표시(꺼진 마디 빼고) · 값은 고른 끝 마디 id. 하위가 있는 줄은 줄 누름 = 펼침 · 접힘 · 박스 누름 = 고르기(박스가 제 면) · 끝 마디는 줄 누름도 고르기.
- 앞 아이콘(icon)은 트리 단위로 켠다 — 차례 셰브런 → 박스 → 아이콘 → 이름 · 칸 폭은 고정 — 아이콘이 없는 줄도 칸을 비워 이름 시작선이 같다. 박스와 아이콘을 함께 넣으면 이름 앞 76 · 칸은 320 이상.
- 경로 한 줄(stickyPath) — 스크롤 칸 안에서 내리면 맨 위에 보이는 줄의 지나온 위 단이 한 줄로 겹쳐 붙는다(높이 = 줄 하나 · 자리를 차지하지 않음 · 넷을 넘으면 처음 · ⋯ · 끝 둘 · 칸마다 「…」 · 누르면 그 줄이 경로 줄 바로 아래로). 여러 줄로 쌓지 않는다.

#### List

ListItem 묶음 — 목록은 List 가 그리는 제 카드 안(card 한 카드 · cards 줄마다 카드) · 카드에는 줄만 · 제목 · 행동은 카드 밖 위(또는 카드 안 헤더 띠) · 세그먼트 · 찾기 · 추가는 카드 밖 위 · 더 보기 · 페이지 번호는 카드 밖 아래.

품은 컴포넌트: ListItem

```jsx
<List
  title="보낸 내역"
  empty={
    <EmptyState
      size="sm"
      title="대상자가 없습니다"
      description="추가 버튼으로 대상자를 고릅니다."
    />
  }
>
  <ListItem
    title="전 직원 외 119명"
    meta="10:05"
    subtitle="전산 점검 안내 — 11월 22일 02시 ~ 06시 접속 제한"
    subMeta={
      <Tag
        tone="teal"
        size="sm"
      >
        보내는 중
      </Tag>
    }
    onClick={onClick}
  />
  <ListItem
    title="홍길동"
    meta="09:30"
    subtitle="출장 신청 승인 — 11월 27일 부산 출장"
    subMeta={
      <Tag
        tone="green"
        size="sm"
      >
        보냄 1
      </Tag>
    }
    onClick={onClick}
  />
  <ListItem
    title="전 직원 외 449명"
    meta="08:50"
    subtitle="11월 급여 명세 안내 — 사내 포털에서 확인"
    subMeta={
      <Tag
        tone="red"
        size="sm"
      >
        실패 3
      </Tag>
    }
    onClick={onClick}
  />
  <ListItem
    title="성춘향 외 2명"
    meta="어제"
    subtitle="회의실 예약 확인 — 2층 소회의실 15시"
    subMeta={
      <Tag
        tone="amber"
        size="sm"
      >
        대상 없음 1
      </Tag>
    }
    onClick={onClick}
  />
</List>
```

| props | 값 | 기본값 | 타입 | 뜻 |
|---|---|---|---|---|
| `variant` | card · cards · plain | card | `V` | card 한 카드(같은 꼴 짧은 줄 · 설정 · 고르기) · cards 줄마다 카드(건마다 독립된 기록 · 사이 8 · 선 없음) · plain 카드 없음(놓인 면 끝에서 끝 · 시트 · 모달 몸통 안 · 좁은 패널 안) — 한 화면 한 꼴 |
| `titlePosition` | outside · inside | outside | `"outside" \| "inside"` | outside 카드 밖 위(글 시작 = 카드 안 줄 글 시작선) · inside 카드 안 헤더 띠(card 만) |
| `header` | tint · plain | tint | `"tint" \| "plain"` | 카드 안 헤더 띠 — tint 옅은 면(표 헤더와 같은 면) + 아래 선 · plain 아래 선만 |
| `line` | horizontal · none · vertical |  | `ListLine<V>` | card 는 안 주면 horizontal(글 시작선부터 오른쪽 줄 여백 앞까지) · none 이면 선 없이(줄 여백은 같음) · cards 는 늘 선 없음 |
| `title` | 글 |  | `ReactNode` | 목록 제목 · 날짜 · 부서 같은 묶음 이름 |
| `actions` |  |  | `ReactNode` | 제목 줄 오른쪽 행동(추가 · 전체 선택 · 전체 보기) |
| `empty` |  |  | `ReactNode` | 줄이 없을 때 카드 안에 보일 것(EmptyState) |
| `note` | 글 |  | `ReactNode` | 카드 아래 설명(card · cards) — 카드 밖 아래 · 글 시작은 줄 글 시작선 |
| `children` |  |  | `ReactNode` | ListItem 줄들 |
| `size` |  |  | `"md" \| "lg"` |  |

쓸 때:

- 내역 · 사람 · 설정처럼 줄이 여럿인 목록
- 날짜 · 부서로 나눈 묶음 여럿(묶음마다 List + title)

쓰지 않을 때:

- Card 안에 List — List variant 로
- 칸이 여럿인 비교 — Table
- 조직도에서 고르기 — OrgPicker

규칙:

- 카드는 List variant card · cards 가 그린다(Card 로 감싸지 않음 · STYLE 6.1). 줄의 뒤 칸 하나(셰브런 · 스위치 · 태그 · 시각)는 줄의 일부다.
- 줄 값 — 폰 좌우 16 · 위아래 8 · 한 줄 52 · 앞 칸 44 / PC 좌우 24 · 위아래 10 · 한 줄 44 · 앞 칸 36 · 앞 칸 ↔ 글 12(STYLE 6.2 · 6.3).
- 제목은 카드 밖 위가 기본 · 카드 안이면 헤더 띠(titlePosition inside · header)(STYLE 6.1).
- 줄 사이 선은 STYLE 6.4. line none 이어도 줄 여백은 같다.
- 한 화면에는 한 꼴(STYLE 6.1).

#### ListItem

리스트 줄 — 줄 하나에 슬롯(앞 칸 · 제목 · meta · 부제 · 아래 칸 · 뒤 칸 · 셰브런)을 켜고 끄며 쌓는다. 줄이 여럿이면 List 로 묶는다. 조직도 고르기는 OrgPicker.

List 쪽에 든다.

```jsx
<ListItem
  title={
    <Component>
      홍길동
      <small>
        과장
      </small>
    </Component>
  }
  onClick={onClick}
/>
```

| props | 값 | 기본값 | 타입 | 뜻 |
|---|---|---|---|---|
| `line` | none · horizontal · vertical |  | `ListLine<V>` | 묶음(List)의 선 — 하위 줄도 따름 · 안 주면 놓인 꼴의 기본(한 카드 · 패널 밖 카드 없음 horizontal · 옆 여백 목록 · 줄마다 카드 없음) · vertical 은 하위 줄 왼쪽 세로선(위 줄 가로선 없음) · 줄마다 카드는 none · vertical |
| `leading` | none · icon · avatar · check | none | `ReactNode` | 앞 칸 — icon 은 icon props(아이콘 원) · avatar · check 는 leading 에 컴포넌트 |
| `icon` |  | LuBuilding2 | `Icon` | 앞 칸 아이콘 원 — react-icons/lu 에서 골라 넘긴다 |
| `trailing` | none · text · tag · button | none | `ReactNode` | 뒤 칸 — 글 · 태그 · 버튼(눌러도 줄 누름으로 번지지 않음) |
| `chevron` | true · false | false | `boolean` | 뒤 셰브런 — 다른 화면으로 |
| `action` | none · primary · danger | none | `"primary" \| "danger"` | 행동 줄 — 줄 전체가 행동 · 제목 · 앞 칸 아이콘이 그 색(primary 추가 · 열기 · danger 나가기 · 지우기) |
| `selected` | true · false | false | `boolean` | 고른 줄 — 고름 층 8 · 올리면 10 · 누르면 12 |
| `meta` | 글 |  | `ReactNode` | 제목 오른쪽 위 작은 글(시각) |
| `subtitle` | 글 |  | `ReactNode` | 부제 — 두 줄 「…」 |
| `subMeta` | true · false | false | `ReactNode` | 부제 줄 오른쪽 끝(시각 아래 결과 태그 · 배지 — 셰브런이 있는 줄은 trailing) — 부제는 한 줄 「…」 |
| `children` | true · false | false | `ReactNode` | 부제 아래 칸(태그 줄) |
| `title` (필수) | 글 |  | `ReactNode` | 첫 줄 제목 — 긴 글은 한 줄 「…」 |
| `expanded` |  |  | `boolean` |  |
| `depth` |  |  | `number` |  |
| `size` |  |  | `"md" \| "lg"` |  |
| `onClick` |  |  | `( e: MouseEvent<HTMLDivElement> \| KeyboardEvent<HTMLDivElement>, ) => void` |  |

쓸 때:

- 내역 · 사람 · 고른 값 목록
- 단계가 있는 목록

쓰지 않을 때:

- 칸이 여럿인 비교 — Table
- 조직도에서 고르기 — OrgPicker

규칙:

- 줄 하나 + 슬롯 — 견본이 따로 있지 않고 슬롯을 채워 짠다(내역 = 제목 · meta · 부제 · 아래 칸, 사람 = avatar · 제목 small · 부제 · 뒤 칸 태그, 고른 목록 = icon · 뒤 칸 버튼).
- 앞 칸 아이콘 원은 icon props — 클래스를 직접 쓰지 않는다.
- 앞 · 뒤 칸의 버튼 · 체크는 줄 누름과 따로 눌린다.
- 리스트 줄은 List 의 리스트 카드(variant card · cards) 안에 둔다. 줄 여백 · 높이 · 앞 칸은 놓인 곳과 관계없이 하나다(STYLE 6.1 · 6.2).
- 단계 들여쓰기는 32(폰 24) 하나(STYLE 6.4).
- 조직도에서 고르기는 OrgPicker, 둘러보기 나무는 depth · expanded + Collapse.

#### SectionTitle

구역 제목 — 카드 밖 위 제목 줄(제목 · 옆 보조 글 · 오른쪽 행동). 카드 격자 · 여러 카드 위에 두고 글 시작은 아래 카드 안 글 시작선 · List 의 카드 밖 제목과 같은 줄.

```jsx
<SectionTitle
  title="진행 중"
/>
```

| props | 값 | 기본값 | 타입 | 뜻 |
|---|---|---|---|---|
| `title` (필수) | 글 |  | `ReactNode` | 제목 요소 h2 · 14 · 600 · 보조 글색 · 길면 줄바꿈 |
| `meta` | 글 |  | `ReactNode` | 제목 옆 보조 글 — 개수 · 날짜 · 상태 Tag(12 · 제목 기준선) |
| `actions` |  |  | `ReactNode` | 오른쪽 행동 — 「추가」 · 「전체 보기」 버튼(sm) · 링크 |

쓸 때:

- 카드 격자 · 여러 카드(Card · Stat) 위 구역 이름

쓰지 않을 때:

- 목록 위 제목 — List title(같은 줄을 List 가 그림)
- 카드 안 제목 — Card title · List 헤더 띠(titlePosition inside)

규칙:

- 구역 = 구역 제목 + 카드(STYLE 1.1) — 구역 제목 ↔ 카드 8 은 바깥 ds-stack--item 이 둔다.
- 글 시작은 아래 카드 안 글 시작선(카드 테두리 1 + 폰 16 · PC 24) · 행동은 오른쪽 끝 — List 의 카드 밖 제목과 같은 줄(STYLE 6.1).
- 제목 14 · 600 · 보조 글색 · 길면 줄바꿈 · 옆 보조 글(meta) 12 · 제목 기준선 · 제목과 8.

#### Table

표 — 헤더 · 정렬 · 줄 고르기 · 좁으면 표 안 가로 스크롤.

```jsx
const columns = [
  { label: "등록 일시", key: "at", width: "9em" },
  { label: "파일", key: "file" },
  { label: "지역", key: "campus" },
  { label: "줄 수", key: "n", render: () => {}, align: "right" },
  { label: "결과", render: () => {} },
];
const rows = [
  {
    id: 1,
    at: "11.14 (금) 16:20",
    file: "보고서_3.xlsx",
    campus: "서울 · 부산",
    by: "홍길동",
    n: 1208,
  },
  {
    id: 2,
    at: "11.07 (금) 15:02",
    file: "보고서_2.xlsx",
    campus: "서울",
    by: "성춘향",
    n: 312,
  },
  {
    id: 3,
    at: "10.31 (금) 17:45",
    file: "보고서_1(고침).xlsx",
    campus: "부산",
    by: "홍길동",
    n: 0,
  },
];

<Table
  label="업로드 기록"
  columns={columns}
  rows={rows}
/>
```

| props | 값 | 기본값 | 타입 | 뜻 |
|---|---|---|---|---|
| `line` | horizontal · grid · none | horizontal | `TableLine` | grid = 가로선 + 칸 사이 세로선(vertical 은 같은 꼴의 다른 이름) · 선은 줄 높이 · 칸 폭을 바꾸지 않음 |
| `surface` | card · none | card | `"card" \| "none"` | 화면 위 — card 놓인 면 바탕 · 모서리 · none 바탕 없음 · 패널 안 — 둘 다 바탕 없이 둘레 테두리(놓인 자리가 정함) |
| `header` | tint · plain | tint | `"plain" \| "tint"` | tint = 헤더 줄 면 bg-table-head · plain = 헤더 글자만 |
| `empty` | 글 | 없음 | `ReactNode` | 빈 표 한 줄 |
| `label` | 글 |  | `string` | 표 이름(화면 읽기 · 가로 스크롤 영역) |
| `rows` (필수) | 자료 |  | `R[]` | 줄 — 없으면 빈 표(empty 글) |
| `columns[].sortable` | true · false | false | `boolean` | 헤더를 눌러 정렬(오름 → 내림 → 처음) |
| `selected` | true · false | false | `(string \| number)[]` | 줄 선택 — 앞 칸 체크 · 헤더 체크는 전부 · 일부 |
| `selectionActions` | true · false | false | `ReactNode` | 고른 줄이 있으면 표 위 작업 줄 — [고른 수 · 「선택 해제」] ··· [넘겨받은 버튼] · 버튼은 sm outline · 주 행동 하나는 secondary |
| `stickyHeader` | true · false | false | `boolean` | 헤더 줄 고정 — 표가 세로 스크롤 칸이 됨(높이 상한: 화면 높이 · style maxHeight · 높이를 정한 칸) |
| `style.maxHeight` | 숫자 0 ~ 800 |  | `Property.MaxHeight<TLength> \| undefined` | 높이 상한 px(0 = 없음) — stickyHeader 와 함께면 넘는 줄은 표 안 세로 스크롤 · 헤더 줄 고정 · 넘지 않으면 내용 높이 |
| `hover` | true · false | true | `boolean` | 마우스 기기에서 본문 줄 올림 면 — false 면 누르는 줄(onRowClick)에만 |
| `onRowClick` | true · false | false | `(row: R) => void` | 줄을 누르면 상세 — 올림 · 눌림 · Enter |
| `columns[].align` | left · center · right | right | `"left" \| "center" \| "right"` | 수량 right · 글 left · 가운데는 짧은 기호 · 상태 칸(STYLE 9.3) |
| `columns` (필수) |  |  | `TableColumn<R>[]` | 칸 정의 — align 은 칸마다 |
| `rowKey` |  |  | `(row: R, i: number) => string \| number` |  |
| `sort` |  |  | `{ key: string; dir: "asc" \| "desc" } \| null` | 정렬 — 주면 바깥에서 정함 · 없으면 표가 기억 · 같은 값은 원래 차례(내림에서도) · 글 칸은 숫자 순서(「2층」 < 「10층」) |
| `onSort` |  |  | `(sort: { key: string; dir: "asc" \| "desc" } \| null) => void` | 정렬이 바뀔 때 — 주면 줄은 그대로 두고 알리기만(서버 정렬) |
| `onSelectChange` |  |  | `(keys: (string \| number)[]) => void` |  |

데이터 모양:

- `columns` 한 칸 — `{ label: ReactNode; key?: string; render?: (row: R) => ReactNode; width?: string; align?: "left" | "center" | "right"; wrap?: boolean; sortable?: boolean }`
- `sort` 한 칸 — `{ key: string; dir: "asc" | "desc" }` · 정렬 — 주면 바깥에서 정함 · 없으면 표가 기억 · 같은 값은 원래 차례(내림에서도) · 글 칸은 숫자 순서(「2층」 < 「10층」)

쓸 때:

- 칸이 여럿인 기록 비교

쓰지 않을 때:

- 한 줄에 한 항목 — ListItem

규칙:

- 정렬은 칸마다 — 글 · 상태 왼쪽 · 수량 오른쪽(STYLE 9.3).
- 칸 안에 다른 컴포넌트(Tag · Avatar · 버튼)은 columns[].render 로 넣는다 — 칸 안 버튼은 sm · 줄 누름(onRowClick)과 따로 눌린다.
- 고른 줄 작업 줄은 [고른 수 · 「선택 해제」] ··· [행동 버튼] — 행동은 Button sm outline, 주 행동 하나는 secondary. FilterBar 행동과 같은 자리 · 같은 꼴.
- 묶음 헤더 · 칸 합치기 같은 불규칙한 표는 <table className="ds-table ds-table--tint"> 를 직접 쓴다(STYLE 9.3).

#### DescriptionList

상세 화면의 「이름표 : 값」 묶음 — 이름표는 보조 글자, 값은 본문 글자.

```jsx
const items = [
  { label: "신청인", value: "홍길동" },
  { label: "부서", value: "영업1팀" },
  { label: "연락처", value: "010-1234-5678" },
];

<DescriptionList
  items={items}
/>
```

| props | 값 | 기본값 | 타입 | 뜻 |
|---|---|---|---|---|
| `orientation` | horizontal · vertical | horizontal | `"horizontal" \| "vertical"` | horizontal 이름표 옆(이름표 칸 폭 STYLE 9.1) · vertical 이름표 위 |
| `columns` | 숫자 1 ~ 3 | 1 | `1 \| 2 \| 3` | 최대 단 수 — 실제 단 수는 놓인 칸 폭으로(한 단 최소 280 · STYLE 9.1) |
| `line` | none · horizontal | none | `Extract<Line, "none" \| "horizontal">` | horizontal 줄 사이 가로선 |
| `items` (필수) | 자료 |  | `DescriptionListItem[]` | 이름표 · 값 — 긴 값은 칸 안에서 줄바꿈 |

데이터 모양:

- `items` 한 칸 — `{ label: ReactNode; value: ReactNode }`

쓸 때:

- 상세 · 확인 화면의 항목과 값
- 시트 · 창 안의 짧은 정보 묶음

쓰지 않을 때:

- 줄이 많고 정렬 · 고르기가 필요한 자료 — Table
- 누르는 줄 — ListItem

규칙:

- 값이 비면 「없음」 · 「–」 처럼 비어 있음을 글로 적는다(줄을 빼지 않음).
- 긴 값은 줄을 바꿔 칸 안에 둔다 — 이름표는 같은 세로선.

#### Stat

숫자 요약 칸 하나 — 이름표 · 큰 숫자 · 단위 · 증감.

```jsx
<Stat
  label="이번 달 방문자"
  value="1,284"
/>
```

| props | 값 | 기본값 | 타입 | 뜻 |
|---|---|---|---|---|
| `size` | md · lg | md | `"md" \| "lg"` | 숫자 24 · 30(폰 20 · 22) |
| `label` (필수) | 글 |  | `ReactNode` |  |
| `value` (필수) | 글 |  | `ReactNode` | 큰 숫자(글) |
| `unit` | 글 |  | `ReactNode` | 값 뒤 단위 |
| `delta` | none · up · down · flat | none | `StatDelta` | 증감 — ▲ upTone(빨강) · ▼ downTone(파랑) · 변동 없음 회색 |
| `upTone` | none · primary · secondary · neutral · success · warning · error · info · red · amber · green · teal · blue · purple · pink · gray | none | `Tone` | ▲ 증가 색 — none 은 --color-chart-up(빨강) |
| `downTone` | none · primary · secondary · neutral · success · warning · error · info · red · amber · green · teal · blue · purple · pink · gray | none | `Tone` | ▼ 감소 색 — none 은 --color-chart-down(파랑) |
| `delta.tone` | none · primary · secondary · neutral · success · warning · error · info · red · amber · green · teal · blue · purple · pink · gray | none | `Tone` | 결과 색(success 좋음 · error 나쁨) — 없으면 방향 색 |
| `delta.value` (필수) | 글 |  | `ReactNode` |  |

데이터 모양:

- `delta` 한 칸 — `{ value: ReactNode; direction: "up" | "down" | "flat"; tone?: Tone }`

쓸 때:

- 관리 화면 · 통계 맨 위 요약 숫자

쓰지 않을 때:

- 숫자 여럿의 흐름 — 차트
- 표 안 값 — Table

규칙:

- 숫자는 같은 폭(tabular-nums · STYLE 1.3).
- 증감의 좋고 나쁨이 방향과 다르면(오류 건수 ▲ = 나쁨) tone 을 준다.

#### Card

패널 — 회색 화면 위 흰 면(테두리 없이 면 대비) · 제목과 오른쪽 행동 자리. 그림자 없음.

```jsx
<Card
  title="이번 주 일정"
>
  회의 3건 · 마감 2건 · 휴가 1명
</Card>
```

| props | 값 | 기본값 | 타입 | 뜻 |
|---|---|---|---|---|
| `width` | 숫자 0 ~ 1200 |  | `number \| string` | 패널 폭 px(0 = 놓인 칸을 채움) |
| `height` | 숫자 0 ~ 800 |  | `number \| string` | 고정 높이 px(0 = 내용만큼) — 넘치면 패널 안 스크롤 |
| `variant` | plain · subtle | plain | `"plain" \| "subtle" \| "outline"` | plain 흰 패널(테두리 없음) · subtle = 패널 안의 패널(bg-subtle 면) · outline 은 plain 의 옛 이름(같은 모습) |
| `flush` | true · false | false | `boolean` | 폰에서 화면 폭을 채우는 패널 — 모서리 없이 화면 끝까지 |
| `title` | 글 |  | `ReactNode` |  |
| `description` | 글 |  | `ReactNode` |  |
| `children` | 글 |  | `ReactNode \| undefined` | 패널 내용 |
| `actions` | 글 |  | `ReactNode` | 헤더 줄 오른쪽 버튼 |

쓸 때:

- 회색 화면 위 내용 묶음(요약 · 목록 · 차트)

쓰지 않을 때:

- 떠 있는 것 — Modal · BottomSheet

규칙:

- 패널은 흰 면 --color-bg-primary · 테두리 · 그림자 없이 화면 바탕과 면 대비로 구분(STYLE 2.1).
- 패널 안의 패널은 --color-bg-subtle(STYLE 2.1). 폰에서 화면 폭을 채우는 패널은 모서리 없이 화면 끝까지.

#### Accordion

긴 내용을 제목만 보이게 접고 편다. 접힌 상태에서 오른쪽에 요약.

```jsx
const items = [
  {
    id: "a",
    title: "처리 안내",
    summary: "3단계",
    content: <div
      className="ds-stack"
    >
      <p
        style={{ margin: 0 }}
      >
        요청 후 2 ~ 3일 안에 처리하고, 끝나면 알림으로 안내합니다. 첨부가 많은 요청은 하루 더 걸립니다.
      </p>
      <TextField
        label="처리 메모"
        placeholder="메모를 적으세요"
      />
      <Table
        label="처리 단계"
        columns={[{ key: "step", label: "단계" }, { key: "days", label: "기간" }]}
        rows={[
          { step: "접수", days: "당일" },
          { step: "검토", days: "1 ~ 2일" },
          { step: "완료", days: "알림" },
        ]}
      />
    </div>,
  },
  {
    id: "b",
    title: "유의 사항",
    summary: "4개",
    content: "승인 후 7일 안에 확인하지 않으면 요청이 닫힙니다. 부서 대리 확인은 불가합니다.",
  },
  {
    id: "c",
    title: "문의",
    summary: "총무팀",
    content: "총무팀 내선 1234 또는 관리자에게 문의하시기 바랍니다.",
  },
];

<Accordion
  items={items}
/>
```

| props | 값 | 기본값 | 타입 | 뜻 |
|---|---|---|---|---|
| `variant` | contained · flush | contained | `"contained" \| "flush"` |  |
| `size` | md · lg | md | `"md" \| "lg"` | 48 · 56 |
| `multiple` | true · false | false | `boolean` | 여럿 펼침 |
| `items[].icon` | true · false | false | `Icon` | 제목 앞 아이콘 |
| `defaultOpen` | [] · ["a"] | [] | `string[]` | 처음 펼친 칸 id |
| `items` (필수) | 자료 |  | `{ id: string; title: ReactNode; summary?: ReactNode; icon?: Icon; content: ReactNode; }[]` | 칸 — 요약은 접힌 상태 오른쪽 글(비우면 없음) |

데이터 모양:

- `items` 한 칸 — `{ id: string; title: ReactNode; summary?: ReactNode; icon?: Icon; content: ReactNode }`

쓸 때:

- 자주 묻는 질문 · 안내처럼 긴 내용

쓰지 않을 때:

- 칸 하나를 보이고 숨기기 — Collapse

규칙:

- 제목 줄 전체가 누르는 곳 · 셰브런은 오른쪽.

#### Timeline

지나간 기록 줄 — 시각 · 제목 · 설명을 점과 이음선으로 잇는다.

```jsx
const items = [
  { time: "11.18 14:02", title: "권한 변경", description: "홍길동 · 보기 → 편집" },
  { time: "11.18 10:47", title: "설정 변경", description: "알림 수신 해제" },
  { time: "11.17 16:30", title: "사용자 추가", description: "김철수(20260002)" },
  { time: "11.17 09:05", title: "로그인", description: "PC · 웹" },
];

<Timeline
  items={items}
/>
```

| props | 값 | 기본값 | 타입 | 뜻 |
|---|---|---|---|---|
| `size` | sm · md | md | `"sm" \| "md"` | 설명 12 · 14 / 줄 사이 16 · 24 |
| `items[].tone` | false · true | false | `Tone` | 점 색 — 색 이름(Tone) · 없으면 gray |
| `items[].icon` | false · true | false | `Icon` | 점 대신 아이콘 원 |
| `items[].description` | true · false | true | `ReactNode` |  |
| `items` (필수) | 자료 |  | `TimelineItem[]` | 기록 — 시각 · 제목 · 설명 · 점 색(색 이름) |

데이터 모양:

- `items` 한 칸 — `{ time: ReactNode; title: ReactNode; description?: ReactNode; tone?: Tone; icon?: Icon }` · 지난 것부터 또는 최근 것부터 — 차례는 쓰는 쪽이 정함

쓸 때:

- 변경 기록 · 처리 이력 · 활동 기록

쓰지 않을 때:

- 앞으로 할 단계 · 지금 단계 — Stepper
- 칸이 많고 정렬 · 찾기가 필요한 기록 — Table

규칙:

- 목록은 <ol> — 차례(최근 것부터 · 지난 것부터)는 쓰는 쪽이 정한다.
- 이음선은 점 아래부터 다음 점 위까지 — 설명이 여러 줄이어도 끊기지 않는다.
- 점 색은 상태 색(Tag · Status 와 같은 이름) · 색만으로 뜻을 전하지 않게 제목에 무엇인지 적는다.
- 시각은 같은 폭 숫자 · 꼴(「11.18 14:02」)은 쓰는 쪽이 맞춘다.

#### Gallery

그림 몇 장 넘겨 보기 — 화살표 · 점 · 폰은 좌우 쓸기 · 패널 비율 ratio.

```jsx
const images = [
  { src: "/src/preview/glass-scene.jpg", alt: "사진 1" },
  {
    src: "data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%204%203%22%3E%3Cdefs%3E%3ClinearGradient%20id%3D%22g%22%3E%3Cstop%20offset%3D%220%22%20stop-color%3D%22%234da0ff%22%2F%3E%3Cstop%20offset%3D%221%22%20stop-color%3D%22%231d4ed8%22%2F%3E%3C%2FlinearGradient%3E%3C%2Fdefs%3E%3Crect%20width%3D%224%22%20height%3D%223%22%20fill%3D%22url(%23g)%22%2F%3E%3C%2Fsvg%3E",
    alt: "사진 2",
  },
  {
    src: "data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%204%203%22%3E%3Cdefs%3E%3ClinearGradient%20id%3D%22g%22%3E%3Cstop%20offset%3D%220%22%20stop-color%3D%22%2334d399%22%2F%3E%3Cstop%20offset%3D%221%22%20stop-color%3D%22%23047857%22%2F%3E%3C%2FlinearGradient%3E%3C%2Fdefs%3E%3Crect%20width%3D%224%22%20height%3D%223%22%20fill%3D%22url(%23g)%22%2F%3E%3C%2Fsvg%3E",
    alt: "사진 3",
  },
];

<Gallery
  images={images}
  index={index}
  onIndexChange={onIndexChange}
/>

<Gallery
  images={images}
  index={index}
  onIndexChange={onIndexChange}
/>
```

| props | 값 | 기본값 | 타입 | 뜻 |
|---|---|---|---|---|
| `ratio` | 1:1 · 4:3 · 16:9 · 3:4 | 1:1 | `"1:1" \| "4:3" \| "16:9" \| "3:4"` | 패널 비율 가로:세로 — 폭은 놓는 칸 · 높이는 비율 |
| `onOpen` | true · false | false | `(index: number) => void` | 그림을 누르면(Enter 도) — 크게 보기는 쓰는 쪽이 Modal 로 |
| `images` (필수) | 자료 |  | `GalleryImage[]` | 그림 — 일곱 장부터 점 대신 「n / 전체」 |
| `index` |  |  | `number` | 지금 장(0 부터) — 주면 바깥에서 정함 · 없으면 스스로 기억 |
| `onIndexChange` |  |  | `(index: number) => void` |  |

데이터 모양:

- `images` 한 칸 — `{ src: string; alt: string }`

쓸 때:

- 장소 · 시설 · 행사처럼 그림 몇 장을 한 자리에서 넘겨 볼 때

쓰지 않을 때:

- 그림 한 장 — img
- 썸네일 목록 · 자동 넘김 — 서비스 화면

규칙:

- 한 장이면 화살표 · 점이 없다. 처음 · 끝에서는 그쪽 화살표가 사라진다. 여섯 장 넘으면 점 대신 「n / 전체」.
- 패널 비율은 ratio(기본 1:1) · 그림은 잘라 채운다(cover). 폭은 놓는 칸이 정한다 — 줄이려면 칸 폭이나 className 의 max-width.
- 그림마다 alt 를 적는다. 불러오는 동안은 뼈대 면 · 실패하면 회색 면 + 아이콘.

#### CodeBlock

코드 · 설정 글을 보여 주고 복사하는 박스 — 접기 · 언어 고르기 · 고치기.

```jsx
<CodeBlock
  value={value}
  language="jsx"
  onLanguageChange={onLanguageChange}
/>
```

| props | 값 | 기본값 | 타입 | 뜻 |
|---|---|---|---|---|
| `editable` | true · false | false | `boolean` | 고칠 수 있는 칸 — Tab 들여쓰기 · Esc 다음 Tab 은 빠져나감 |
| `collapsible` | true · false | false | `boolean` | 헤더 버튼으로 접고 펴기 |
| `defaultOpen` | true · false | true | `boolean` | collapsible 일 때 처음 펼침 |
| `languages` | true · false | false | `CodeLanguage[]` | 헤더 오른쪽 언어 고르기(Dropdown sm) |
| `copyable` | true · false | true | `boolean` | 복사 버튼 — 거부되면 글을 골라 두고 알림 |
| `wrap` | true · false | false | `boolean` | 긴 줄을 칸 안에서 줄바꿈(기본은 가로 스크롤) |
| `title` | 글 |  | `ReactNode` | 헤더 왼쪽 이름 |
| `label` | 글 |  | `string` | 수정 칸 · 복사 버튼 이름(없으면 title · 「코드」) |
| `highlight` |  |  | `(code: string, language?: string) => ReactNode \| string` | 색칠을 직접 — 주면 DS 안 강조기 대신 이것(다른 강조기 · 넣지 않은 언어) · 글을 돌려주면 HTML 로 넣음 |
| `value` |  |  | `string` | 코드 글(제어) · defaultValue 는 처음 글 |
| `defaultValue` |  |  | `string` | 처음 글(제어하지 않을 때) |
| `onValueChange` |  |  | `(value: string) => void` | 고친 글 |
| `language` |  |  | `string` | 지금 언어(제어) — 주면 그 문법으로 색칠 · languages 의 value |
| `open` |  |  | `boolean` | 펼침(제어) · defaultOpen 은 처음 펼침 |
| `onOpenChange` |  |  | `(open: boolean) => void` | 접기 · 펼치기 |
| `onLanguageChange` |  |  | `(language: string) => void` |  |
| `onCopy` |  |  | `(ok: boolean) => void` | 복사 결과 |

쓸 때:

- 설치 명령 · 설정 글 · API 예 · 붙여 넣을 코드

쓰지 않을 때:

- 한 줄 값(사번 · 주소) 복사 — TextField readOnly
- 글 안 짧은 이름 — `<code>` 글자

규칙:

- 글꼴은 본문 글꼴 + tabular-nums — DS 는 고정폭 글꼴을 두지 않는다. 들여쓰기 한 단은 공백 둘(tab-size 2).
- 문법 강조는 DS 안에 들어 있다 — language 만 준다(STYLE 9.7).
- 되는 언어(별칭): markup(html · xml · svg) · css · scss · javascript(js) · jsx · typescript(ts) · tsx · json · bash(sh · shell) · powershell · python(py) · java · kotlin(kt) · c · cpp · csharp(cs) · go · rust · swift · dart · ruby(rb) · php · sql · yaml(yml) · toml · markdown(md) · graphql · diff · docker(dockerfile). 목록에 없는 언어는 색 없이 글자 그대로다.
- 다른 강조기 · 넣지 않은 언어는 highlight 자리에 넘긴다(주면 DS 안 강조기보다 먼저). Prism · highlight.js 결과도 CodeBlock 코드 색으로 칠한다 — 강조기 테마 CSS 는 넣지 않는다.
- 언어 고르기는 헤더의 언어 이름 칸(회색 면 sm) — 언어가 8개를 넘으면 목록에 검색 필드가 생긴다.
- 복사가 거부되면(보안 맥락 아님 · 권한 없음) 글을 골라 두고 「선택된 글을 직접 복사」를 알린다.

#### Tag · Status

누르지 않는 표시 — Tag 는 색 바탕 알약, Status 는 점 + 글.

```jsx
<Tag>
  검토 중
</Tag>
```

| props | 값 | 기본값 | 타입 | 뜻 |
|---|---|---|---|---|
| `size` | sm · md | md | `"sm" \| "md"` | 20 · 12 · 좌우 6 / 24 · 12 · 좌우 8 |
| `tone` | primary · secondary · neutral · success · warning · error · info · red · amber · green · teal · blue · purple · pink · gray | gray | `Tone` | 색 하나 — 값마다 색이 정해지면 tone={statusTone(표, 값)}(표에 없는 값은 gray) |
| `icon` |  |  | `Icon` | react-icons/lu 에서 골라 넘긴다 |
| `iconPosition` | start · end | start | `"start" \| "end"` | 앞 = 뜻 · 뒤 = 방향 · 상태 |
| `children` | 자료 |  | `ReactNode` | 표시 글 |

쓸 때:

- 분류 · 상태를 보여 주기만 — Tag
- 표 칸 · 리스트 줄의 가벼운 상태 — Status

쓰지 않을 때:

- 누르는 칩 — Chip

규칙:

- 색은 tone 하나다. 값마다 색이 정해진 상태는 서비스가 값 → 색 표를 한 번 만들고 tone={statusTone(표, 값)} 으로 넣는다(표에 없는 값은 gray).

#### CountBadge

아이콘 · 메뉴 옆 숫자(안 읽은 수 등) — 0 이면 숨고 max 를 넘으면 「max+」.

```jsx
<CountBadge
  count={128}
/>
```

| props | 값 | 기본값 | 타입 | 뜻 |
|---|---|---|---|---|
| `count` (필수) | 숫자 0 ~ 99999 |  | `number` | 0 이면 숨음 |
| `max` | 숫자 1 ~ 999 | 99 | `number` | 넘으면 「max+」 |

쓸 때:

- 안 읽은 수 · 대기 건수

쓰지 않을 때:

- 상태 이름 — Tag · Status

규칙:

- 0 이면 그리지 않는다.

#### Avatar · AvatarGroup

사람 표시 — 사진, 없으면 성 첫 글자(initial given 이면 이름 두 글자). 여럿은 AvatarGroup 으로 겹쳐 보기.

```jsx
<Avatar
  name="홍길동"
/>
```

| props | 값 | 기본값 | 타입 | 뜻 |
|---|---|---|---|---|
| `size` | xs · sm · md · lg · xl | md | `AvatarSize` | sm 32 · md 36 · lg 40 · xl 44(조작 크기 단계 · 목록 앞 칸 아이콘 원과 같은 단계) · xs 24 작은 표시 |
| `status` | none · online · away · offline | none | `"none" \| "online" \| "away" \| "offline"` |  |
| `icon` |  |  | `Icon` | 사람이 아닌 것(부서 · 모임)의 아이콘 원 — 사진이 없을 때 이름 글자 대신 · react-icons/lu 에서 골라 넘긴다(예 LuBuilding2) |
| `onClick` | true · false | false | `MouseEventHandler<T> \| undefined` | 누름 — 그룹이 버튼(올림 · 누름 면 · 포커스) · 고른 사람 목록 열기 |
| `children` | 글 |  | `ReactNode \| undefined` | 아바타 뒤 글(「12명」) — 누름 면 안 |
| `name` | 글 |  | `string` | 원 안 글자(initial) — 없으면 아이콘 |
| `initial` | family · given | family | `"family" \| "given"` | 사진이 없을 때 글자 — family 성 첫 글자(홍길동 → 홍) · given 성을 뺀 이름 두 글자(홍길동 → 길동 · 남궁민수 → 민수 · 외자는 한 글자 · 한글이 아니면 첫 글자 · 글자 한 단계 작게) |
| `max` | 숫자 1 ~ 10 | 3 | `number` | 넘으면 +n |
| `people` (필수) | 자료 |  | `{ name?: string; src?: string; icon?: Icon; initial?: "family" \| "given"; }[]` | 겹쳐 보일 사람들 |
| `src` |  |  | `string` | 사진 주소(blob · data URL 도 됨) — 주면 사진 · 못 받으면 이름 첫 글자 |

데이터 모양:

- `AvatarGroup people` 한 칸 — `{ name?: string; src?: string; icon?: Icon; initial?: "family" | "given" }`

쓸 때:

- 사람 · 작성자 · 담당자 표시
- 참여자 여럿 — AvatarGroup

쓰지 않을 때:

- 사람 목록을 읽어야 할 때 — ListItem

규칙:

- 사진(src)이 먼저다 — 사진이 없거나 못 받으면 이름 글자(initial — 성 첫 글자 · given 이면 이름 두 글자), 이름도 없으면 아이콘.
- 상태 점은 아래 오른쪽. AvatarGroup 은 올리면 이름 · +n 에 올리면 나머지 이름.
- 부서 · 모임은 icon(아이콘 원 · 무채색)으로 사람 아바타와 구분한다.
- AvatarGroup 을 누르게 할 때는 onClick — 감싼 버튼을 따로 만들지 않는다. 뒤 글(「12명」)은 children.
- 아바타 지름은 조작 크기 단계와 같은 값(sm 32 · md 36 · lg 40 · xl 44)이고 목록 앞 칸 아이콘 원(ListItem icon)도 같은 단계다 — 아이콘 그림은 지름의 절반 · 이름 글자 12 · 14 · 14 · 16.
- AvatarGroup 묶음 꼴은 size 를 따른다 — 겹침 xs 4 · sm 6 · md · lg 8 · xl 10 · 뒤 글 xs 12 · sm · md · lg 14 · xl 16 · 아바타 ↔ 글 xs 6 · sm · md · lg 8 · xl 10.

### 컴포넌트 · 피드백

#### Banner

머무는 안내 — 화면 · 영역 위에 남아 사라지지 않아야 하는 내용.

```jsx
<Banner
  title="운영 시간 변경"
/>
```

| props | 값 | 기본값 | 타입 | 뜻 |
|---|---|---|---|---|
| `tone` | primary · secondary · neutral · success · warning · error · info · red · amber · green · teal · blue · purple · pink · gray | info | `Tone` | info · success · warning · error 는 아이콘이 붙는다 |
| `title` (필수) | 글 |  | `ReactNode` |  |
| `description` | 글 |  | `ReactNode` | 설명 한 줄 |
| `action.label` (필수) | 글 |  | `string` |  |
| `action` | none · href · onClick · detail | none | `{ label: string; href?: string; onClick?: () => void; detail?: ReactNode; }` | 넣은 키로 동작 — href 링크 ↗ · onClick 누름(창 열기) · detail 아래로 펼침(자세히 ↔ 접기) |
| `onDismiss` | true · false | false | `() => void` | 주면 ✕ |
| `icon` | tone · none | tone | `Icon \| false` | 앞 아이콘 — tone 아이콘 · none = icon={false}(아이콘 컴포넌트를 주면 그것) |

데이터 모양:

- `action` 한 칸 — `{ label: string; href?: string; onClick?: () => void; detail?: ReactNode }` · 넣은 키로 동작 — href 링크 · onClick 누름 · detail 배너 아래로 펼침(「자세히」 ↔ 「접기」)

쓸 때:

- 반드시 읽어야 하는 안내 · 오류 요약

쓰지 않을 때:

- 방금 한 일의 결과 — Toast
- 답을 받아야 하는 물음 — Modal

규칙:

- 닫을 수 있는 안내만 onDismiss 를 준다. 반드시 읽어야 하는 안내는 닫지 못하게 둔다.
- 행동은 오른쪽 — 넓으면 글 옆 한 줄 · 좁으면(440 이하) 설명 있는 배너만 글 아래 줄 오른쪽(STYLE 6.3). 왼쪽 시작(아이콘)은 배너 왼끝 12 로 놓인 양식의 입력 필드 글 시작선과 같은 선이다.

#### Toast

잠깐 뜨는 알림 — 저장 · 실패처럼 방금 한 일의 결과. useToast() 로 띄운다(앱에 ToastProvider 하나).

```jsx
<ToastItem
  message="저장했습니다"
  onDone={onDone}
/>
```

| props | 값 | 기본값 | 타입 | 뜻 |
|---|---|---|---|---|
| `tone` | primary · secondary · neutral · success · warning · error · info · red · amber · green · teal · blue · purple · pink · gray | success | `Tone` | success · error · warning 만 아이콘 |
| `message` (필수) | 글 |  | `ReactNode` |  |
| `action.label` (필수) | 글 |  | `string` |  |
| `action` | true · false | false | `{ label: string; onClick?: () => void; }` | 되돌리기 · 다시 시도 |
| `duration` | 4000 | 4000 | `number` | ms · 고정 — 행동이 있으면 10000 · 올리면 멈춤 |
| `onDone` |  |  | `() => void` |  |
| `persist` |  |  | `boolean` |  |

데이터 모양:

- `action` 한 칸 — `{ label: string; onClick?: () => void }`

쓸 때:

- 저장 · 삭제 · 실패처럼 방금 한 일의 결과
- 되돌리기 · 다시 시도 한 가지 행동

쓰지 않을 때:

- 반드시 읽어야 하는 안내 — Banner
- 답을 받아야 하는 물음 — Modal

규칙:

- 한 번에 하나. 쓸어서 닫는다(옆으로 60px).

#### Tooltip

아이콘 버튼 이름 · 짧은 도움말 풍선 — 마우스 올림 · 키보드 포커스에 뜬다.

```jsx
import { LuCircleHelp } from "react-icons/lu";

<Tooltip
  content="결재선은 부서 설정에서 바꿉니다"
>
  <IconButton
    icon={LuCircleHelp}
    label="도움말"
  />
</Tooltip>
```

| props | 값 | 기본값 | 타입 | 뜻 |
|---|---|---|---|---|
| `placement` | top · bottom · left · right | top | `"top" \| "bottom" \| "left" \| "right"` | 화면 밖이면 반대쪽 |
| `content` (필수) | 글 |  | `ReactNode` |  |
| `children` (필수) |  |  | `ReactNode` |  |

쓸 때:

- 아이콘 버튼의 이름 · 칸 옆 짧은 설명

쓰지 않을 때:

- 꼭 읽어야 하는 안내 — Banner · 칸 hint

규칙:

- 짧게 한 줄. 꼭 알아야 하는 내용은 넣지 않는다.

#### EmptyState

빈 화면 · 오류 · 완료 — 왜 비었는지(무엇을 마쳤는지) 한 줄 + 할 수 있는 일 버튼.

```jsx
<EmptyState />
```

| props | 값 | 기본값 | 타입 | 뜻 |
|---|---|---|---|---|
| `kind` | empty · no-result · error · forbidden · login · desktop · offline · success | empty | `EmptyKind` | success = 완료 화면(초록 체크) · login = 로그인 필요 · desktop = PC 화면 필요 |
| `size` | sm · md | md | `"sm" \| "md"` | 카드 · 표 안은 sm |
| `fullScreen` | true · false | false | `boolean` | 화면 전체 — 창 높이 가운데 · 화면 바탕 · 안전 영역(PageShell 밖) · 견본은 높이 420 |
| `tone` | primary · secondary · neutral · success · warning · error · info · red · amber · green · teal · blue · purple · pink · gray | success | `Tone` | 완료 아이콘 원 색 — kind=success 일 때만(다른 kind 는 무채색) |
| `icon` |  |  | `Icon` | 아이콘 — 비우면 kind 기본(박스 · 돋보기 · 느낌표 · 자물쇠 · 와이파이 · 체크) · react-icons/lu 에서 골라 넘긴다 |
| `title` | 글 |  | `ReactNode` |  |
| `description` | 글 |  | `ReactNode \| false` |  |
| `action.label` (필수) | 글 |  | `string` |  |
| `action` | true · false | false | `{ label: string; onClick?: () => void; variant?: ButtonVariant; icon?: Icon; }` |  |

데이터 모양:

- `action` 한 칸 — `{ label: string; onClick?: () => void; variant?: ButtonVariant; icon?: Icon }`

쓸 때:

- 목록이 비었을 때 · 찾기 결과 없음 · 권한 없음 · 연결 끊김
- 신청 · 제출을 마친 화면(success)
- 로그인이 안 됐거나 오류 · 좁은 화면으로 화면 전체를 막을 때(fullScreen)

쓰지 않을 때:

- 잠깐 알림 — Toast

규칙:

- 화면을 막는 꼴(로그인 필요 · 이용할 수 없는 계정 · 서버 오류 · PC 화면 필요)은 PageShell 대신 EmptyState fullScreen 하나 — 제목은 「~습니다」, 설명은 명사형(포털 로그인 후 다시 접속 필요), 행동은 하나(포털로 이동 · 다시 시도 · 다른 화면으로 이동).
- 빈 화면 · 오류 제목만 「~습니다」. 버튼은 할 수 있는 일 하나 — 버튼 크기는 size 를 따름.
- 아이콘 원은 무채색(회색 채움 · 글 primary) · 완료(success)만 tone 으로 칠한다(STYLE 9.5).

#### Loading · Spinner · Skeleton

불러오는 중 표시 — 화면 · 구역은 Loading, 버튼 · 줄 안은 Spinner, 맞춤 뼈대는 Skeleton.

```jsx
<Loading
  loading
>
  <div>
    <p>
      <b>
        11월 급여 명세
      </b>
       · 11.14 홍길동
    </p>
    <p>
      <b>
        연말정산 안내
      </b>
       · 11.14 홍길동
    </p>
    <p>
      <b>
        복리후생 신청
      </b>
       · 11.14 홍길동
    </p>
  </div>
</Loading>
```

| props | 값 | 기본값 | 타입 | 뜻 |
|---|---|---|---|---|
| `type` | spinner · skeleton · overlay | skeleton | `"spinner" \| "skeleton" \| "overlay"` |  |
| `size` | sm · md · lg | md | `"sm" \| "md" \| "lg"` | 16 · 24 · 36 |
| `preset` | list · card · text | list | `"list" \| "card" \| "text"` |  |
| `rows` | 숫자 1 ~ 12 | 3 | `number` |  |
| `width` | 100% · 160 · 40 | 100% | `number \| string` |  |
| `height` | 숫자 4 ~ 200 | 12 | `number \| string` | px |
| `circle` | true · false | false | `boolean` |  |
| `label` | 글 | 불러오는 중 | `string` |  |
| `loading` (필수) |  |  | `boolean` |  |
| `children` |  |  | `ReactNode` |  |

쓸 때:

- 0.3초 넘게 걸릴 수 있는 불러오기

쓰지 않을 때:

- 진행 정도를 아는 일 — Progress

규칙:

- 화면 · 구역 = Loading — 목록은 type skeleton · 화면 덮개는 overlay(STYLE 9.5).
- 버튼 안 · 줄 안 = Spinner — 버튼의 loading 은 이것을 쓴다.
- 맞춤 모양 뼈대 = Skeleton — Loading 의 preset 으로 안 될 때만 직접 짠다.

#### Progress

진행 정도 바 — 퍼센트, 끝을 모르면 indeterminate.

```jsx
<Progress
  value={70}
  label="파일 업로드"
/>
```

| props | 값 | 기본값 | 타입 | 뜻 |
|---|---|---|---|---|
| `size` | sm · md | md | `"sm" \| "md"` | 굵기 4 · 8 |
| `tone` | primary · secondary · neutral · success · warning · error · info · red · amber · green · teal · blue · purple · pink · gray | primary | `Tone` |  |
| `indeterminate` | true · false | false | `boolean` | 끝을 모를 때 |
| `label` | 글 |  | `ReactNode` |  |
| `caption` | 글 |  | `ReactNode` | 아래 작은 글(남은 시간) |
| `value` | 숫자 0 ~ 100 |  | `number` | 0 ~ 100 |

쓸 때:

- 업로드 · 내려받기처럼 진행 정도를 아는 일

쓰지 않을 때:

- 정도를 모르는 짧은 기다림 — Spinner

규칙:

- 값은 0 ~ 100. 끝나면 success 로 바꾸거나 바를 치운다.

### 컴포넌트 · 내비게이션

#### Tabs

보기 전환 — segment 는 같은 내용의 보기 바꾸기, underline 은 화면 안 구역 나눔.

```jsx
const items = [
  { value: "all", label: "전체" },
  { value: "mine", label: "본인 요청" },
  { value: "wait", label: "결재 대기" },
];

<Tabs
  items={items}
  value={value}
  onChange={onChange}
/>
```

| props | 값 | 기본값 | 타입 | 뜻 |
|---|---|---|---|---|
| `variant` | segment · underline | segment | `"segment" \| "underline"` |  |
| `shape` | corner · round | corner | `Shape` | 모서리 · 알약(STYLE 4.3) |
| `size` | sm · md · lg | md | `"sm" \| "md" \| "lg"` | 양식 안 짧은 고르기는 sm |
| `fullWidth` | true · false | false | `boolean` |  |
| `width` | 숫자 0 ~ 800 |  | `number \| string` | 묶음 폭 px(0 = 내용 폭) — 칸 나눔은 fullWidth 와 같음 |
| `items[].grow` | true · false | false | `boolean` | 남는 폭을 이 칸이 채움(fullWidth · width 일 때) — 견본은 첫 칸 |
| `label` | 글 | 보기 | `string` | 화면 읽기 이름(tablist) |
| `items[].icon` | true · false | false | `Icon` | 항목 아이콘 |
| `iconPosition` | start · end | start | `"start" \| "end"` | 항목 아이콘 자리 |
| `items` (필수) | 자료 |  | `TabItem<V>[]` | 칸 — 옆 숫자는 비우면 없음 · 칸이 넘치면 가장자리 흐림 |
| `value` (필수) |  |  | `V \| null` |  |
| `onChange` |  |  | `(v: V) => void` |  |

데이터 모양:

- `items` 한 칸 — `{ value: V; label: ReactNode; count?: number; icon?: Icon; grow?: boolean }`

쓸 때:

- segment — 같은 내용의 보기 전환(둘 ~ 다섯)
- underline — 한 화면 안 구역 나눔

쓰지 않을 때:

- 화면 사이 이동 — Sidebar · TabBar
- 조건 여럿 고르기 — Chip

규칙:

- 고른 칸이 미끄러져 온다.
- 옆으로 넘치면 가장자리 흐림(STYLE 5.2).

#### FilterBar

표 · 목록 위 한 줄 — 검색 필드 · 조건 칸 · 오른쪽 행동. 좁으면 조건이 다음 줄로.

```jsx
const items = [
  { value: "month", label: "월" },
  { value: "quarter", label: "분기" },
  { value: "year", label: "연" },
];
const options = [
  { value: "all", label: "전체 부서" },
  { value: "a", label: "영업1팀" },
];
const options2 = [
  { value: "all", label: "전체 상태" },
  { value: "on", label: "진행 중" },
  { value: "done", label: "완료" },
];

<FilterBar>
  <Tabs
    label="단위"
    items={items}
    value={value}
    onChange={onChange}
  />
  <DatePicker
    mode="month"
    nav
    aria-label="기준 달"
    value={value}
    onChange={onChange}
  />
  <Dropdown
    aria-label="부서"
    options={options}
    value={value}
    onChange={onChange}
  />
  <Dropdown
    aria-label="상태"
    options={options2}
    value={value}
    onChange={onChange}
  />
</FilterBar>
```

| props | 값 | 기본값 | 타입 | 뜻 |
|---|---|---|---|---|
| `size` | sm · md | sm | `"sm" \| "md"` | 안의 칸 · 버튼 크기 하나 — 자리에 바로 놓인 칸 · 버튼에 넣음(제 size 를 줘도 이 값) |
| `search` | true · false | false | `ReactNode` | 검색 필드(TextField type=search) |
| `children` | true · false | true | `ReactNode` | 조건 칸 — 세그먼트 · 날짜 · 드롭다운(칸은 회색 면이 기본) |
| `actions` | true · false | false | `ReactNode` | 오른쪽 행동(Button outline) |

쓸 때:

- 관리 화면의 표 · 목록 위 찾기 · 조건 줄

쓰지 않을 때:

- 양식 칸 묶음 — FieldGroup
- 화면 제목 줄의 행동 — PageHeader actions

규칙:

- 안의 칸 · 버튼 크기는 FilterBar size 하나(기본 sm · STYLE 1.4 — 표 · 필터 줄) — 칸마다 size 를 주지 않는다(줘도 FilterBar 값).
- 행동은 오른쪽 끝 — 조건이 다음 줄로 접혀도 그대로. 꼴은 Button sm outline · 주 행동 하나는 secondary(STYLE 4.2).
- 안의 입력 필드(TextField · Dropdown · DatePicker · TimePicker)은 설정 없이 회색 면(variant="soft" · STYLE 9.1). 칸에 variant 를 주면 그것이 이긴다.

#### Breadcrumb

지금 화면의 위치 — 위 단계로 가는 링크 줄.

```jsx
const items = [
  { label: "홈", href: "#" },
  { label: "2026년 하반기 정기 점검 결과 보고서", href: "#" },
  { label: "요청 2401" },
];

<Breadcrumb
  items={items}
/>
```

| props | 값 | 기본값 | 타입 | 뜻 |
|---|---|---|---|---|
| `maxItems` | 숫자 2 ~ 10 |  | `number` | 넘으면 가운데를 「…」로 접음 |
| `items` (필수) | 자료 |  | `Crumb[]` | 마지막은 지금 화면(주소 비움) |

데이터 모양:

- `items` 한 칸 — `{ label: ReactNode; href?: string; onClick?: () => void }`

쓸 때:

- 단계가 셋 이상인 화면의 위치

쓰지 않을 때:

- 폰 화면 — 뒤로 버튼

규칙:

- 넓은 화면 상단 바(AppHeader) · 쪽 헤더에 둔다.

#### Pagination

표 · 목록 쪽 넘김 — 페이지 번호 · 앞뒤 묶음 · 처음 · 끝.

```jsx
<Pagination
  page={13}
  total={236}
  onChange={onChange}
  onPageSizeChange={onPageSizeChange}
/>
```

| props | 값 | 기본값 | 타입 | 뜻 |
|---|---|---|---|---|
| `size` | sm · md | sm | `"sm" \| "md"` | sm 32(터치 36) · md 36(터치 44) — 페이지 번호 · 화살표 · 쪽 크기 고르기에 물려줌(쪽 크기 고르기 설정은 pageSizeProps) |
| `shape` | corner · round | corner | `Shape` | 모서리 · 알약(STYLE 4.3) |
| `variant` | primary · secondary | primary | `"primary" \| "secondary"` | 지금 쪽 — primary 진한 채움 · secondary 옅은 무채색 면 |
| `group` | 숫자 1 ~ 10 | 5 | `number` | 한 묶음 쪽 수 |
| `total` (필수) | 숫자 0 ~ 100000 |  | `number` | 전체 건수 — 쪽 수 = total ÷ pageSize |
| `pageSize` | 10 · 20 · 50 | 10 | `number` |  |
| `pageSizeSelect` | true · false | true | `boolean` |  |
| `showTotal` | true · false | true | `boolean` | 전체 건수 |
| `pageSizeOptions` |  |  | `number[]` | 쪽당 줄 수 고르기 목록 · 기본 [10, 20, 50] |
| `pageSizeProps` |  |  | `Omit< Partial<DropdownProps>, "value" \| "onChange" \| "options" >` | 쪽 크기 고르기(Dropdown) 설정 — 바깥 size · shape 를 따르고 객체가 이김 |
| `page` (필수) |  |  | `number` |  |
| `onChange` |  |  | `(page: number) => void` |  |
| `onPageSizeChange` |  |  | `(size: number) => void` |  |

쓸 때:

- 표 · 목록을 쪽으로 나눌 때

쓰지 않을 때:

- 끝없이 이어 보는 목록 — 더 보기 · 끝까지 내리면 불러오기

규칙:

- 폰에서는 묶음 쪽 수를 줄여 한 줄에 둔다.

#### Stepper

차례가 정해진 일(결재 · 신청)의 단계 — 지난 단계 · 지금 단계 · 반려 표시.

```jsx
const steps = [
  { label: "신청", description: "11.12 홍길동" },
  { label: "팀장 결재", description: "김철수" },
  { label: "완료" },
];

<Stepper
  steps={steps}
  current={2}
/>
```

| props | 값 | 기본값 | 타입 | 뜻 |
|---|---|---|---|---|
| `marker` | number · dot | number | `"number" \| "dot"` | dot = 작은 점 |
| `orientation` | horizontal · vertical · auto | horizontal | `"horizontal" \| "vertical" \| "auto"` | 5단계↑ · 좁은 폭은 vertical · auto = 폰 세로 · 넓은 화면 가로 |
| `error` | true · false | false | `boolean` | 지금 단계 반려 |
| `steps` (필수) | 자료 |  | `{ label: ReactNode; description?: ReactNode; }[]` | 단계 — 아래 작은 글은 비우면 없음 |
| `current` | 숫자 1 ~ 20 |  | `number` | 지금 단계(1부터) — 단계 수보다 크면 끝 단계 |

데이터 모양:

- `steps` 한 칸 — `{ label: ReactNode; description?: ReactNode }`

쓸 때:

- 결재 · 신청처럼 차례가 정해진 단계

쓰지 않을 때:

- 진행 퍼센트 — Progress

규칙:

- 지난 단계 ✓ · 지금 단계 강조 · 반려는 error.

#### Menu

⋯ 더 보기처럼 버튼을 누르면 뜨는 행동 목록 — 화살표 · Enter · Esc 로도 쓴다.

```jsx
import { LuCopy, LuEllipsis, LuPencil, LuTrash2 } from "react-icons/lu";

const items = [
  { label: "수정", icon: LuPencil, onClick: () => {} },
  { label: "복제", icon: LuCopy, onClick: () => {} },
  { label: "삭제", icon: LuTrash2, danger: true, onClick: () => {} },
];

<Menu
  trigger={
    <IconButton
      icon={LuEllipsis}
      label="더 보기"
    />
  }
  items={items}
/>
```

| props | 값 | 기본값 | 타입 | 뜻 |
|---|---|---|---|---|
| `items[].icon` | true · false | true | `Icon` | 행동 앞 아이콘 |
| `items[].danger` | true · false | true | `boolean` | 지우기 · 끊기 — 오류 색 |
| `items[].disabled` | true · false | false | `boolean` | 견본은 「복제」 |
| `items` (필수) | 자료 |  | `MenuItem[]` | 행동 — 아이콘은 견본이 차례로 · danger 는 끝 줄 · disabled 는 둘째 줄 |
| `trigger` (필수) |  |  | `ReactElement` | 여는 버튼(Button · IconButton) |

데이터 모양:

- `items` 한 칸 — `{ label: string; icon?: Icon; onClick?: () => void; danger?: boolean; disabled?: boolean }`

쓸 때:

- ⋯ 더 보기 · 줄마다 붙는 보조 행동

쓰지 않을 때:

- 값 고르기 — Dropdown
- 화면 사이 이동 — Sidebar · TabBar

규칙:

- 팝업 목록과 같은 패널 · 줄 높이 --size-item. 위험 행동은 맨 아래.

### 컴포넌트 · 오버레이

#### Popover

버튼을 누르면 옆에 뜨는 작은 패널 — 짧은 설명 · 칸 두세 개짜리 양식.

```jsx
<Popover
  title="결재선"
  trigger={
    <Button
      variant="outline"
    >
      결재선 안내
    </Button>
  }
>
  기안자 → 팀장 → 부서장 순서로 결재합니다. 부서 설정에서 바꿉니다.
</Popover>
```

| props | 값 | 기본값 | 타입 | 뜻 |
|---|---|---|---|---|
| `width` | 숫자 0 ~ 800 |  | `number \| string` | 패널 폭 px(0 = 내용 폭 · 상한 400) |
| `maxHeight` | 숫자 0 ~ 800 |  | `number \| string` | 높이 상한 px(0 = 480) |
| `placement` | bottom · top · left · right | bottom | `"top" \| "bottom" \| "left" \| "right"` | 모자라면 반대쪽 · 좌우가 둘 다 모자라면 아래 |
| `title` | 글 |  | `ReactNode` | 패널 맨 위 제목 |
| `children` (필수) | 글 |  | `ReactNode \| ((api: { close: () => void }) => ReactNode)` | 패널 내용 |
| `trigger` (필수) |  |  | `ReactElement` | 여는 버튼(글자 있는 Button · IconButton) |
| `grouped` |  |  | `boolean` | 카드(Card · List 카드 · Accordion contained · 카드 면 표)를 품으면 한 단 낮은 바탕(--color-bg-grouped) — 안 주면 품은 카드를 보고 자동 · false 면 떠 있는 패널 면 그대로 · true 면 늘 낮은 바탕 |

쓸 때:

- 아이콘 버튼으로 여는 짧은 설명 · 칸 두세 개짜리 작은 양식

쓰지 않을 때:

- 글 한 줄 · 올림 도움말 — Tooltip
- 행동 목록 — Menu
- 안의 양식이 길면 — Modal

규칙:

- 팝업 목록과 같은 패널 · 폭은 내용만큼(최대 400). 폰에서도 기준 옆 · 화면 안으로 민다.
- 열면 패널로 포커스 · Esc 로 닫으면 연 버튼으로 돌아간다.
- 안의 버튼으로 닫으려면 children 을 ({ close }) => 내용 으로 준다.

#### Modal

가운데 확인 모달 · 짧은 입력.

```jsx
<Modal
  open={open}
  onClose={onClose}
  onConfirm={onConfirm}
  title="변경 사항을 저장하시겠습니까?"
/>
```

| props | 값 | 기본값 | 타입 | 뜻 |
|---|---|---|---|---|
| `size` | sm · md · lg · xl | sm | `"sm" \| "md" \| "lg" \| "xl"` | PC 400 · 560 · 800 · 960 — 폰 280 · 400(lg · xl 도 400 · 전체 화면 꼴 없음) |
| `width` | 숫자 0 ~ 1400 |  | `number \| string` | 상한 폭 px(0 = size 대로) — 폰은 무시하고 화면 폭 |
| `height` | 숫자 0 ~ 1000 |  | `number \| string` | 고정 높이 px(0 = 내용만큼) — 넘치면 본문 스크롤 |
| `maxHeight` | 숫자 0 ~ 1000 |  | `number \| string` | 높이 상한 px(0 = 화면 높이 − 위아래 여백) |
| `actions` | 1 · 2 | 2 | `1 \| 2` | 1 = 확인만 · 2 = 취소 · 확인 |
| `confirmTone` | primary · error | primary | `Extract<Tone, "primary" \| "error">` | 실행 버튼 색 |
| `icon` | true · false | false | `boolean` | 제목 앞 톤 아이콘 |
| `confirmProps.disabled` | true · false | false | `boolean \| undefined` | 실행 버튼을 막음(입력 전 등) · mod+Enter 도 막힘 |
| `dirty` | true · false | false | `boolean` | true 인 채 닫으면 확인 — 견본은 입력한 뒤 |
| `title` (필수) | 글 |  | `ReactNode` |  |
| `description` | 글 |  | `ReactNode` | 내용 문단 |
| `confirmProps.children` | 글 | 확인 | `ReactNode \| undefined` | 실행 버튼 글 |
| `cancelProps.children` | 글 | 취소 | `ReactNode \| undefined` |  |
| `note` | 글 |  | `ReactNode` | 아래 줄 메모 — 폰은 버튼 위 한 줄 · 640↑ 버튼 왼쪽 |
| `shortcut` | true · false | true | `boolean` | 확인 단축키 mod+Enter(⌘↵ · Ctrl+Enter) — 입력 필드 안에서도 · 맨 위 창만 |
| `confirmProps` |  |  | `Omit<ButtonProps, "onClick">` | 확인 버튼 설정(onClick 뺌) — children 글 · disabled 막음 |
| `cancelProps` |  |  | `Omit<ButtonProps, "onClick">` | 취소 버튼 설정(onClick 뺌) — children 글 |
| `open` (필수) |  |  | `boolean` |  |
| `onClose` |  |  | `(why: string) => void` |  |
| `children` |  |  | `ReactNode` |  |
| `onConfirm` |  |  | `() => void` |  |
| `trail` |  |  | `ReactNode` | 제목 줄 오른쪽 칸 — × 앞에 직접 넣는 것(스위치 · 작은 버튼 · PageHeader · AppHeader `trail` 과 같은 이름) · 제목 요소 밖 · 폰 가운데 모달은 × 와 함께 오른쪽 칸 |
| `grouped` |  |  | `boolean` | 카드(Card · List 카드 · Accordion contained · 카드 면 표)를 품으면 한 단 낮은 바탕(--color-bg-grouped) — 안 주면 품은 카드를 보고 자동 · false 면 떠 있는 패널 면 그대로 · true 면 늘 낮은 바탕 |

쓸 때:

- 지우기 · 나가기처럼 되돌릴 수 없는 일의 확인
- 칸 한두 개짜리 짧은 입력

쓰지 않을 때:

- 긴 양식 · 목록 고르기 — 화면 또는 BottomSheet
- 결과 알림 — Toast

규칙:

- 버튼 둘이면 취소 · 확인(실행이 오른쪽) · 같은 폭. 한 줄 확인(sm)과 폰은 창 폭을 나눠 채우고, 640px 이상의 md 는 버튼 제 폭(최소 88) · 오른쪽 정렬.
- 버튼 옆 안내 글은 `note` — 폰은 버튼 위 한 줄, 640px 이상은 버튼 왼쪽.
- Esc · 막 누름 · ✕ · 취소는 같은 닫기 시도 — dirty 면 「작성 중인 내용이 있습니다」 확인.
- 폰은 가운데 모달 280(md 400) · 화면 키보드 위로 올림(STYLE 1.4 · 9.4).

#### BottomSheet

폰에서 아래에서 올라오는 창 — 정렬 · 필터 고르기 · 짧은 작업. 640 이상에서는 가운데 모달.

```jsx
const options = [
  { value: "new", label: "최신순" },
  { value: "old", label: "오래된순" },
  { value: "name", label: "이름순" },
];

<BottomSheet
  open={open}
  onClose={onClose}
  title="정렬"
>
  <RadioGroup
    value={value}
    onChange={onChange}
    options={options}
  />
</BottomSheet>
```

| props | 값 | 기본값 | 타입 | 뜻 |
|---|---|---|---|---|
| `width` | 숫자 0 ~ 1200 |  | `number \| string` | 640 이상 가운데 모달 폭 px(0 = 480 · wide 800) — 폰은 화면 폭 |
| `height` | fit · full | fit | `"fit" \| "full" \| number \| string` | fit = 내용만큼(88%까지) |
| `wide` | true · false | false | `boolean` | 640px↑ 가운데 모달 폭 넓게(800 · 표 · 조직도) — 폰은 그대로 |
| `dirty` | true · false | false | `boolean` | true 인 채 닫으려 하면 확인 — 저장한 뒤에는 내리고 닫음 |
| `title` (필수) | 글 |  | `ReactNode` |  |
| `footer` | true · false | false | `ReactNode` | 아래 버튼 줄 |
| `note` | 글 |  | `ReactNode` | 아래 줄 메모 — 폰은 버튼 위 한 줄 · 640↑ 버튼 왼쪽 |
| `shortcut` | true · false | true | `boolean` | 주 버튼 단축키 mod+Enter — footer 의 채운 버튼을 누름 |
| `open` (필수) |  |  | `boolean` |  |
| `onClose` |  |  | `(why: string) => void` |  |
| `children` |  |  | `ReactNode` |  |
| `grouped` |  |  | `boolean` | 카드(Card · List 카드 · Accordion contained · 카드 면 표)를 품으면 한 단 낮은 바탕(--color-bg-grouped) — 안 주면 품은 카드를 보고 자동 · false 면 떠 있는 패널 면 그대로 · true 면 늘 낮은 바탕 |

쓸 때:

- 폰에서 목록 고르기 · 짧은 작업
- 작성 중 닫기 확인이 필요하면 dirty

쓰지 않을 때:

- 되돌릴 수 없는 일의 확인 — Modal
- 긴 양식 — 화면

규칙:

- 폰은 아래에서 올라오고 핸들을 끌어 닫는다(80px 넘게 또는 빠르게).
- 아래 버튼 줄은 폰에서 폭을 나눠 채우고, 640px 이상(가운데 모달)에서는 버튼 제 폭(최소 88) · 오른쪽 정렬이다.
- 버튼 옆 안내 글(남은 개수 등)은 `note` — 폰은 버튼 위 한 줄, 640px 이상은 버튼 왼쪽.
- 패널(리스트 카드 · Card · 표)을 품은 시트는 묶음 바탕 · 글 · 고르기만 담은 시트는 그대로(STYLE 2.1).

#### Drawer

넓은 화면 오른쪽 패널 — 목록을 둔 채 상세 · 편집. 폰에서는 BottomSheet 로 뜬다.

```jsx
<Drawer
  open={open}
  onClose={onClose}
  title="사용자 정보"
>
  <div
    className="ds-stack"
  >
    <TextField
      label="이름"
      defaultValue="홍길동"
    />
    <TextField
      label="부서"
      defaultValue="총무팀"
    />
  </div>
</Drawer>
```

| props | 값 | 기본값 | 타입 | 뜻 |
|---|---|---|---|---|
| `width` | 숫자 0 ~ 1400 |  | `number \| string` | 패널 폭 px(0 = size 대로) · 폰에서는 무시 |
| `size` | sm · md · lg | md | `"sm" \| "md" \| "lg"` | 패널 폭 400 · 560 · 800 |
| `modal` | true · false | true | `boolean` | false = 스크림 없이 뒤 목록을 계속 씀 |
| `dirty` | true · false | false | `boolean` | true 인 채 닫으려 하면 확인 |
| `title` (필수) | 글 |  | `ReactNode` |  |
| `footer` | true · false | false | `ReactNode` | 아래 버튼 줄 |
| `open` (필수) |  |  | `boolean` |  |
| `onClose` |  |  | `(why: string) => void` |  |
| `children` |  |  | `ReactNode` |  |
| `grouped` |  |  | `boolean` | 카드(Card · List 카드 · Accordion contained · 카드 면 표)를 품으면 한 단 낮은 바탕(--color-bg-grouped) — 안 주면 품은 카드를 보고 자동 · false 면 떠 있는 패널 면 그대로 · true 면 늘 낮은 바탕 |

쓸 때:

- 리스트 줄을 누르면 여는 상세 · 편집 패널

쓰지 않을 때:

- 확인 · 짧은 입력 — Modal
- 폰 고르기 — BottomSheet
- 화면 사이 이동 — Sidebar

규칙:

- 오른쪽에서만 · 화면 높이. 폭은 size 셋.
- modal 은 스크림 · 스크롤 잠금 · 포커스 가둠. false 는 뒤 목록을 누르며 패널을 바꿔 볼 때.
- 폰(639 이하)은 BottomSheet(full)로 — 같은 props.

### 컴포넌트 · 레이아웃

#### PageShell

화면 틀 — 상단 바 · 왼쪽 메뉴 · 본문 · 본문 아래 문구 · 아래 줄을 한 틀로. 본문 폭은 wide(기본 600 · table 1200 · dashboard 1440).

```jsx
<PageShell
  header={
    <AppHeader
      title="전자 결재"
    />
  }
  bottom={
    <BottomBar>
      <Button>
        제출
      </Button>
    </BottomBar>
  }
>
  <PageHeader
    title="신청서 작성"
  />
  <div
    className="ds-stack"
  >
    <Button
      variant="outline"
      size="sm"
      onClick={onClick}
    >
      들어가기 — 상세 화면
    </Button>
    <Body
      n={6}
    />
  </div>
</PageShell>
```

| props | 값 | 기본값 | 타입 | 뜻 |
|---|---|---|---|---|
| `wide` | table · dashboard |  | `"table" \| "dashboard" \| boolean \| number` | 본문 단 상한 — 없으면 양식 600 · table 목록 · 표 1200 · dashboard 대시보드 1440(창이 좁으면 창 폭 — 폰 · 태블릿은 차이 없음 · PC 1440 에서 갈림) |
| `bottom` | true · false | true | `ReactNode` | BottomBar |
| `motion` | auto · false | auto | `"auto" \| false` | 화면이 바뀔 때 본문 들어옴 — 견본은 본문 위 버튼으로 들어감 · 뒤로(폰 옆 · PC 아래에서 옅게) |
| `footer` | 글 |  | `ReactNode` | 본문 아래 문구 — 짧은 화면에서도 맨 아래 |
| `header` |  |  | `ReactNode` |  |
| `sidebar` |  |  | `ReactNode` | 왼쪽 칸(Sidebar) — 창 위에서 아래까지 한 칸(따로 스크롤) · 상단 바는 그 오른쪽부터. 「사이드바가 먼저 · 상단 바는 그 옆」 화면 틀은 이 자리로만 만든다(AppHeader 를 PageShell 밖 위에 따로 두면 상단 바 아래 사이드바 꼴이 된다) |
| `aside` |  |  | `ReactNode` | 옆 칸 — 1024 이상 본문 옆에 붙는 칸(상단 바 아래에 붙고 넘치면 칸 안 스크롤) · 1024 미만은 한 칸(asidePosition end 는 본문 아래 · start 는 본문 위) · 본문 ↔ 옆 칸은 구역 사이(--spacing-2xl) · wide 는 두 칸을 합친 줄의 상한(안 주면 본문 단 600 + 옆 칸 + 사이) |
| `asideWidth` |  |  | `number` | 옆 칸 폭(px) — 기본 320 |
| `asidePosition` |  |  | `"end" \| "start"` | 옆 칸 자리 — end(기본) 본문 오른쪽 · start 본문 왼쪽(1024 미만은 본문 위) |
| `sticky` |  |  | `boolean` |  |
| `scrollRef` |  |  | `RefObject<HTMLElement \| null>` |  |
| `screenKey` |  |  | `string \| number` | PageShell 을 화면마다 새로 그리지 않고 레이아웃에 한 번 둘 때 — 화면 열쇠(React Router location.key) |
| `children` |  |  | `ReactNode` |  |

쓸 때:

- 모든 화면의 틀 — 넓은 화면은 header(AppHeader) · sidebar(Sidebar) · 본문, 폰은 header(PageHeader) · 본문 · bottom(BottomBar · TabBar)
- 목록 · 표 화면은 wide="table" · 대시보드는 wide="dashboard"

쓰지 않을 때:

- 화면 일부의 패널 · 묶음 — Card
- AppHeader 를 PageShell 밖 위에 따로 두기 — header 자리에 넣는다(STYLE 10.2)

규칙:

- 사이드바는 창 위에서 아래까지 왼쪽 · 상단 바는 그 옆 — sidebar 자리로 만든다(STYLE 10.2).
- 안의 위 바(AppHeader · 폰 PageHeader)는 늘 붙는다 — 위 바가 필요 없는 화면은 header 를 비운다 · 스크롤 기준(scrollRef)은 PageShell 에 한 번(STYLE 10.2).
- 아래 줄(bottom)은 화면 아래에 붙어 본문을 가리지 않는다. 넓은 화면에서는 본문 끝 오른쪽 버튼 줄.
- 화면이 바뀌면 본문이 들어온다(motion) — 들어간 화면은 폰 옆 · PC 아래에서 옅게, 뒤로는 반대쪽. iOS 뒤로(쓸기 · 버튼)는 움직이지 않는다. 처음 열 때 · 같은 층(replace) · 동작 줄이기는 움직임 없음.
- 방향은 React Router 기록 순번을 따른다. PageShell 을 레이아웃에 한 번만 두면 screenKey={location.key} 를 준다.

#### AppHeader

넓은 화면 맨 위 서비스 바(높이 56) — 화면 이름 · 경로 · 찾기 · 알림 · 내 정보. 앱에 하나.

품은 컴포넌트: PageHeader

```jsx
<AppHeader
  title="문서 검토"
/>
```

| props | 값 | 기본값 | 타입 | 뜻 |
|---|---|---|---|---|
| `lift` | shadow · fade · none | shadow | `"shadow" \| "fade" \| "none"` | 내용이 바 밑으로 지나갈 때의 표시 — shadow 아래 선 + 그림자(폰은 그림자만 · 다크는 폰도 선 + 그림자) / fade 바 아래로 옅어짐 / none |
| `title` | 글 |  | `ReactNode` |  |
| `breadcrumb` | true · false | false | `Crumb[]` |  |
| `onBack` | true · false | false | `() => void` | 뒤로 ‹ |
| `onSearch` | true · false | false | `() => void` | 검색 필드 · 폰은 아이콘 |
| `user` | true · false | false | `{ name: string; src?: string; onClick?: () => void; }` | 오른쪽 끝 내 정보 |
| `user.name` (필수) | 글 |  | `string` |  |
| `actions` | 숫자 0 ~ 3 | 0 | `HeaderAction[]` | 아이콘 버튼 수 — 견본은 셋까지 |
| `sticky` | true · false | true | `boolean` | PageShell 밖에서 쓸 때만 — 고정 바도 불투명(bg-primary) |
| `scrollRef` |  |  | `RefObject<HTMLElement \| null>` | PageShell 밖에서 쓸 때만 — 스크롤하는 요소(없으면 창) |
| `panel` | true · false | false | `ReactNode` | 펼침 패널 — 헤더 아래 화면 폭(PC 메가 메뉴 · 폰 바 펼침) · 본문을 덮음 · 열린 동안 바도 불투명 |
| `panelTrigger` | none · title · header | none | `"none" \| "title" \| "header"` | 여는 쪽 — none 은 헤더 안 요소에 useHeaderPanel().toggleProps(견본은 ≡ 버튼) · title 제목 옆 ⌄ · header 바 빈 곳 누름도 |
| `closeOnNavigate` | true · false | true | `boolean` | 패널 안 링크 · [data-close] 누르면 닫음 |
| `panelLabel` | 글 |  | `string` | 패널 이름 — 없으면 「제목 메뉴」 |
| `open` |  |  | `boolean` | 펼침(제어) · defaultOpen 은 false |
| `onOpenChange` |  |  | `(open: boolean, reason: HeaderPanelReason) => void` | reason toggle · esc · outside · focus(포커스가 밖으로) · navigate |
| `shortcut` | true · false | true | `boolean` | 찾기 단축키 mod+K · /(입력 필드 밖) · 버튼 표기 ⌘K · Ctrl+K |
| `trail` |  |  | `ReactNode` | 오른쪽 칸 — 찾기 · 버튼 앞에 직접 넣는 것(작은 세그먼트 등) |
| `onMore` |  |  | `() => void` |  |
| `defaultOpen` |  |  | `boolean` |  |

데이터 모양:

- `breadcrumb` 한 칸 — `{ label: ReactNode; href?: string; onClick?: () => void }`
- `actions` 한 칸 — `{ label: string; icon?: Icon; variant?: ButtonVariant; badge?: number; onClick?: () => void }`
- `user` 한 칸 — `{ name: string; src?: string; onClick?: () => void }`

쓸 때:

- 640 이상 화면의 맨 위

쓰지 않을 때:

- 폰 화면 — PageHeader
- 화면 사이 이동 — Sidebar · TabBar

규칙:

- 바 안에 화면 사이 메뉴를 늘어놓지 않는다 — Sidebar · TabBar(STYLE 10.1).
- 헤더 아래 화면 폭 패널(메가 메뉴 · 폰 바 메뉴)은 panel — 바 안 한 칸 아래 작은 패널은 Popover · Menu.
- 펼침 패널 움직임 — 열 때 `--transition-sheet` · 닫을 때 `--transition-normal`(STYLE 10.2).

#### PageHeader

화면 제목 — 넓은 화면은 AppHeader(하나뿐인 위 바) 아래 본문 맨 위 제목 덩어리(화면 바탕 위 · 붙지 않음), 폰은 이것이 상단 바(뒤로 · 제목 · 주 버튼).

AppHeader 쪽에 든다.

```jsx
<PageHeader
  title="요청 2401"
/>
```

| props | 값 | 기본값 | 타입 | 뜻 |
|---|---|---|---|---|
| `surface` | card · none |  | `"card" \| "none"` | 바탕 — 비우면 넓은 화면 none(화면 바탕 위 제목 덩어리) · 폰 바 card(카드 면). 폰 바에 none 이면 화면 바탕 색 바 · 들림 fade |
| `lift` | shadow · fade · none |  | `"shadow" \| "fade" \| "none"` | 내용이 바 밑으로 지나갈 때의 표시 — shadow 아래 선 + 그림자(폰은 그림자만 · 다크는 폰도 선 + 그림자) / fade 바 아래로 옅어짐 / none · 비우면 surface 를 따름(선으로 나뉜 card 는 shadow · 화면 바탕과 이어진 none 은 fade) |
| `largeTitle` | true · false | false | `boolean` | 폰 큰 제목 → 바 안 작은 제목 |
| `title` (필수) | 글 |  | `ReactNode` |  |
| `description` | 글 |  | `ReactNode` | 넓은 화면 제목 아래 한 줄 |
| `trail` | true · false | false | `ReactNode` | 오른쪽 칸 — 버튼 앞에 직접 넣는 것(작은 세그먼트 등) |
| `onBack` | true · false | false | `() => void` | 뒤로 ‹ |
| `lead` | true · false | false | `ReactNode` | 왼쪽 칸 — 메뉴 ≡ · 닫기 ✕(주면 뒤로 대신) |
| `onHome` | true · false | false | `() => void` | 홈 버튼 — 폰 · 앱 안 오른쪽 끝 |
| `atHome` | true · false | false | `boolean` | 서비스 첫 화면 — 앱 안이면 앱 홈으로 · 앱 밖이면 감춤 |
| `homeSide` | end · start | end | `"end" \| "start"` | 홈 버튼 자리 — 오른쪽 끝 · 왼쪽(뒤로 옆) |
| `actions` | 숫자 0 ~ 3 | 0 | `Action[]` | 버튼 수(첫 번째가 주 버튼) — 견본은 셋까지 |
| `sticky` | true · false | true | `boolean` | PageShell 밖에서 쓸 때만 — 폰 바가 붙음(넓은 화면 제목 덩어리는 붙지 않음) |
| `blur` | true · false | false | `boolean` | 붙은 바를 서리 유리로(뒤가 비침) — 기본은 불투명 · 내용이 바 밑으로 지나가는 폰 화면에서만 |
| `panel` | true · false | false | `ReactNode` | 펼침 패널 — 헤더 아래 화면 폭(PC 메가 메뉴 · 폰 바 펼침) · 본문을 덮음 · 열린 동안 바도 불투명 |
| `panelTrigger` | none · title · header | none | `"none" \| "title" \| "header"` | 여는 쪽 — none 은 헤더 안 요소에 useHeaderPanel().toggleProps(견본은 ≡ 버튼) · title 제목 옆 ⌄ · header 바 빈 곳 누름도 |
| `closeOnNavigate` | true · false | true | `boolean` | 패널 안 링크 · [data-close] 누르면 닫음 |
| `panelLabel` | 글 |  | `string` | 패널 이름 — 없으면 「제목 메뉴」 |
| `open` |  |  | `boolean` | 펼침(제어) · defaultOpen 은 false |
| `onOpenChange` |  |  | `(open: boolean, reason: HeaderPanelReason) => void` | reason toggle · esc · outside · focus(포커스가 밖으로) · navigate |
| `scrollRef` |  |  | `RefObject<HTMLElement \| null>` | PageShell 밖에서 쓸 때만 — 스크롤하는 요소(없으면 창) |
| `onMore` |  |  | `() => void` |  |
| `defaultOpen` |  |  | `boolean` |  |

데이터 모양:

- `actions` 한 칸 — `{ label: string; icon?: Icon; variant?: ButtonVariant; badge?: number; onClick?: () => void }`

쓸 때:

- 폰 화면 맨 위
- 넓은 화면 본문 제목 줄

쓰지 않을 때:

- 넓은 화면 맨 상단 바 — AppHeader

규칙:

- 폰 바 버튼은 주 버튼 하나 + ⋯(나머지).
- 헤더 아래 화면 폭 패널(폰 바 메뉴)은 panel — 바 안 한 칸 아래 작은 패널은 Popover · Menu.
- 펼침 패널 움직임 — 열 때 `--transition-sheet` · 닫을 때 `--transition-normal`(STYLE 10.2).

#### Sidebar

넓은 화면(1024 이상) 왼쪽 메뉴 — 화면 사이 이동. 좁은 화면에서는 같은 메뉴를 드로어로(open).

```jsx
import { LuArchive, LuCalendarDays, LuClipboardList, LuFileCheck, LuFileText, LuLayoutDashboard, LuSettings, LuSparkles, LuStar, LuUsers, LuWrench } from "react-icons/lu";

const brand = { name: "업무 보드", icon: LuSparkles };
const items = [
  { id: "dashboard", label: "대시보드", icon: LuLayoutDashboard },
  { id: "work", label: "업무", icon: LuClipboardList, badge: 3 },
  { id: "setting", label: "설정", icon: LuSettings },
];
const sections = [
  {
    title: "즐겨찾기",
    icon: LuStar,
    items: [
      { id: "f1", label: "영업팀 주간 회의" },
      { id: "f2", label: "홍길동 업무 메모" },
    ],
    collapsible: true,
  },
  {
    title: "문서",
    icon: LuFileText,
    items: [
      { id: "d1", label: "월간 보고서", icon: LuFileText },
      { id: "d2", label: "결재 대기", icon: LuFileCheck, badge: 5 },
      { id: "d3", label: "보관함", icon: LuArchive },
    ],
    collapsible: true,
  },
  {
    title: "팀",
    items: [
      { id: "t1", label: "팀원", icon: LuUsers },
      { id: "t2", label: "팀 일정", icon: LuCalendarDays },
    ],
  },
];
const bottomItems = [{ id: "admin", label: "관리", icon: LuWrench }];
const recent = {
  title: "최근 프로젝트",
  items: [
    { label: "2026 사무실 이전", tone: "blue" },
    { label: "문서 검토 자동화", tone: "green" },
  ],
};
const user = {
  name: "홍길동",
  workspace: "개발팀 워크스페이스",
  onProfile: () => {},
  onLogout: () => {},
};

<Sidebar
  brand={brand}
  items={items}
  sections={sections}
  bottomItems={bottomItems}
  current="work"
  onNavigate={onNavigate}
  recent={recent}
  user={user}
  open={open}
  onClose={onClose}
  onOpen={onOpen}
/>
```

| props | 값 | 기본값 | 타입 | 뜻 |
|---|---|---|---|---|
| `line` | none · horizontal · vertical | none | `Line` | 접는 묶음 하위 줄 — vertical 헤더 아이콘 가운데 세로선 |
| `icons` | true · false | true | `boolean` | 줄 아이콘 — false 면 글 줄(줄 들여씀 12 · 묶음 하위 줄 16) · 접기 없음 |
| `collapsible` | true · false |  | `boolean` | 접기 버튼(헤더 줄 · mod+B · 드로어에서는 닫기) — 비우면 아이콘 줄은 켬 · 글 줄(icons false)은 끔(주면 접힘에서 펼치기 버튼만 남은 띠) |
| `items` | 자료 |  | `SidebarItem[]` | 위 줄 — 아이콘은 견본이 차례로 · 숫자는 비우면 없음 |
| `brand` | true · false | true | `{ name: string; /** 표 칸 아이콘 — 칸 바탕 · 색은 대표색 묶음(--gradient-primary) */ icon?: Icon; /** 표 칸을 통째로 — 로고 그림 · 제 바탕을 가진 조각. 칸 크기 · 모서리 안에 맞춤(넘치면 잘림) · icon 보다 이김 */ mark?: ReactNode; /** 헤더를 누르면 서비스 첫 화면으로(라우터 이동은 서비스가 줌) — 주면 헤더가 버튼(「이름 · 홈으로」) */ onHome?: () => void; /** 지금이 서비스 첫 화면 — 누르면 앱 안은 앱 홈(헤더 바 홈 버튼과 같음) · 앱 밖은 homeHref(없으면 누를 수 없는 헤더) */ atHome?: boolean; /** 첫 화면에서 누를 때 갈 주소(포털 등) — 앱 밖은 링크 · 앱 안은 앱 홈을 부르지 못할 때만 */ homeHref?: string; }` | 맨 위 서비스 이름 · 표 |
| `brand.name` (필수) | 글 |  | `string` |  |
| `brand.icon` | true · false | true | `Icon` | 서비스 아이콘 — 없으면 박스도 없음 |
| `brand.mark` | true · false | false | `ReactNode` | 표 칸을 통째로(로고 · 제 바탕을 가진 조각) — icon 보다 이김 |
| `sections` | true · false | true | `SidebarSection[]` | 묶음 — 아이콘 줄 아래 · 최근 위 · 접힘에서는 묶음마다 버튼 하나 |
| `sections[].collapsible` | true · false | true | `boolean` | 헤더 줄을 눌러 접었다 펴기 — 하위 줄은 글 줄 · 접은 묶음 기억 |
| `recent` | true · false | true | `{ title: string; items: { label: string; tone?: Tone; onClick?: () => void; }[]; }` | 최근 항목 — 드로어에서는 보이지 않음 |
| `bottomItems` | true · false | true | `SidebarItem[]` | 사용자 줄 위에 붙는 줄 — 관리 · 설정처럼 성격이 다른 줄 |
| `user` | true · false | true | `{ name: string; src?: string; workspace?: string; /** 메뉴 「사용자 정보」 줄 — 넘기면 줄이 생김 */ onProfile?: () => void; /** 메뉴 「로그아웃」 줄 — 넘기면 줄이 생김 */ onLogout?: () => void; /** 메뉴 줄 바꾸기 — 주면 「사용자 정보」 · 「로그아웃」 대신 이 줄들(Menu items 와 같은 꼴) */ menu?: MenuItem[]; /** 칸 통째로 — 사용자 줄 버튼을 감쌈(Popover 의 trigger 등 · 기준점 · 누름 · aria 는 그쪽이 붙임) · row 대신 제 요소를 돌려줘도 됨 · 주면 메뉴 줄보다 이김 */ wrap?: (row: ReactElement) => ReactElement; /** 누름 — 메뉴 대신 창(Modal)을 띄울 때 · 메뉴 줄이 있으면 메뉴가 이김 */ onClick?: () => void; /** onClick 으로 창을 띄울 때 넘기는 aria — 메뉴 · wrap 은 그쪽이 붙임 */ "aria-haspopup"?: "menu" \| "dialog" \| boolean; "aria-expanded"?: boolean; }` | 맨 아래 사용자 줄 |
| `user.name` (필수) | 글 |  | `string` |  |
| `user.workspace` | 글 |  | `string` |  |
| `user.onProfile` | true · false | true | `() => void` | 메뉴 「사용자 정보」 줄 — 넘기면 줄이 생김 · 메뉴 줄이 하나도 없으면 셰브런 없는 글 줄 |
| `user.onLogout` | true · false | true | `() => void` | 메뉴 「로그아웃」 줄 — 넘기면 줄이 생김 |
| `user.menu` | true · false | false | `MenuItem[]` | 메뉴 줄 바꾸기 — 「사용자 정보」 · 「로그아웃」 대신 이 줄들(Menu items 꼴) · 견본은 환경 설정을 더함 |
| `open` | true · false | false | `boolean` | 1024 미만 드로어(폭 320 · 오른쪽 스크림 56 · 줄 44) — 스크림 · Esc · 줄 누름으로 onClose · 1024 이상에서는 무시 |
| `swipeOpen` | true · false | false | `boolean` | 1024 미만 드로어 꼴에서 화면 가운데를 오른쪽으로 쓸면 열림(onOpen 이 있을 때) — iOS 왼쪽 끝 40px · 입력칸 · 옆으로 넘치는 칸 · 차트 그림 · 떠 있는 패널이 열린 동안은 안 받음 |
| `shortcut` | true · false | true | `boolean` | 단축키 mod+B(⌘B · Ctrl+B) — 넓은 화면 접기 · 펴기 · 드로어 열기(onOpen) · 닫기 · contenteditable 안에서만 양보 |
| `search` |  |  | `ReactNode` | 헤더(서비스 표 · 이름) 바로 아래 제자리 칸 — 메뉴 검색 필드(TextField size="sm" type="search") 등 · 메뉴 영역만 넘기고 이 칸은 움직이지 않음 · 접힘에서는 숨기고 펼쳐 보기 · 드로어에서는 보임 |
| `current` |  |  | `string` |  |
| `onNavigate` |  |  | `(id: string) => void` |  |
| `storageKey` |  |  | `string` |  |
| `onClose` |  |  | `(why: "scrim" \| "esc" \| "navigate" \| "button" \| "shortcut") => void` | 드로어를 닫을 때 — 스크림 · Esc · 줄 누름 · 닫기 버튼 · 단축키(mod+B) |
| `onOpen` |  |  | `() => void` | 드로어를 단축키(mod+B)로 열 때 — 없으면 드로어 열기 단축키는 꺼짐 |

데이터 모양:

- `brand` 한 칸 — `{ name: string; icon?: Icon; mark?: ReactNode; onHome?: () => void; atHome?: boolean; homeHref?: string }`
- `items` 한 칸 — `{ id: string; label: string; icon: Icon; badge?: number }` · 아이콘 줄 — 없으면 sections 만(문서 차례처럼 글 줄 묶음)
- `sections` 한 칸 — `{ title: string; icon?: Icon; collapsible?: boolean; defaultOpen?: boolean; items: SidebarSectionItem[] }` · 아이콘 줄 아래 · 최근 위 묶음 — 아이콘 없는 줄은 글만 · 접힘에서는 묶음마다 버튼 하나(title 이 그 버튼 이름)
- `bottomItems` 한 칸 — `{ id: string; label: string; icon: Icon; badge?: number }` · 메뉴 영역 맨 아래 · 사용자 줄 위에 붙는 줄 — 관리 · 설정처럼 본 메뉴와 성격이 다른 줄
- `recent` 한 칸 — `{ title: string; items: { label: string; tone?: Tone; onClick?: () => void; }[] }` · 드로어에서는 보이지 않음
- `user` 한 칸 — `{ name: string; src?: string; workspace?: string; onProfile?: () => void; onLogout?: () => void; menu?: MenuItem[]; wrap?: (row: ReactElement) => ReactElement; onClick?: () => void; aria-haspopup?: "menu" | "dialog" | boolean; aria-expanded?: boolean }` · 맨 아래 사용자 줄 — 메뉴 줄 · wrap · onClick 가운데 하나가 있으면 버튼(role button · Enter/Space · 포커스 링 · 마우스 올림 면 · 오른쪽 위아래 셰브런) · 아무것도 없으면 셰브런 없는 글 줄. 접힘 · 드로어에서도 같은 버튼

쓸 때:

- 1024 이상 화면 사이 이동
- 1024 미만 메뉴가 다섯을 넘거나 묶음이 있으면 드로어

쓰지 않을 때:

- 폰 3 ~ 5개 이동 — TabBar

규칙:

- 펼침 248 ↔ 접힘 68 · 접힘에서 묶음 · 최근에 올리면 잠시 펼쳐 보기 · 상태 기억. 맨 위 표 줄은 AppHeader 와 높이 56 이 같다(배치는 STYLE 10.2).

#### TabBar

폰 · 좁은 화면 아래 메뉴(3 ~ 5개) — 화면 사이 이동. 1024 이상에서는 숨는다.

```jsx
import { LuClipboardList, LuEllipsis, LuHouse } from "react-icons/lu";

const items = [
  { id: "home", label: "홈", icon: LuHouse },
  { id: "work", label: "업무", icon: LuClipboardList },
  { id: "more", label: "더 보기", icon: LuEllipsis },
];

<TabBar
  items={items}
  current="home"
  onNavigate={onNavigate}
/>
```

| props | 값 | 기본값 | 타입 | 뜻 |
|---|---|---|---|---|
| `variant` | capsule · docked | capsule | `"capsule" \| "docked" \| "pill"` | capsule 떠 있는 유리 캡슐 · docked 아래 붙음 |
| `fill` | glass · solid | glass | `"glass" \| "solid"` | capsule 면 — glass 유리 · solid 흰 면 + 테두리 + 그림자 |
| `hideOnScroll` | true · false | true | `boolean` | 아래로 스크롤하면 숨김 |
| `items` (필수) | 자료 |  | `{ id: string; label: string; icon: Icon; badge?: number; }[]` | 메뉴 3 ~ 5개 — 아이콘은 견본이 차례로 · 숫자는 비우면 없음 |
| `scrollRef` |  |  | `RefObject<HTMLElement \| null>` | PageShell 밖에서 쓸 때만 — 숨김을 재는 스크롤 요소(없으면 창) |
| `current` |  |  | `string` |  |
| `onNavigate` |  |  | `(id: string) => void` |  |

데이터 모양:

- `items` 한 칸 — `{ id: string; label: string; icon: Icon; badge?: number }` · 메뉴 3 ~ 5개

쓸 때:

- 폰에서 화면 3 ~ 5개 사이 이동

쓰지 않을 때:

- 한 화면 안 보기 전환 — Tabs
- 메뉴가 다섯을 넘을 때 — Sidebar 드로어

규칙:

- 토스트 · 떠 있는 버튼은 이 바 위에 뜬다.

#### BottomBar

화면의 주 행동(저장 · 제출) 한두 개를 두는 아래 행동 줄 — 폰은 화면 아래 띠, 넓은 화면은 본문 끝 오른쪽.

```jsx
<BottomBar>
  <Button>
    제출
  </Button>
</BottomBar>
```

| props | 값 | 기본값 | 타입 | 뜻 |
|---|---|---|---|---|
| `tone` | neutral · warning | neutral | `Extract<Tone, "neutral" \| "warning">` | note 색 — warning 은 다른 컴포넌트의 주의 색과 같음 |
| `icon` | true · false | true | `boolean` | warning note 앞 「!」 |
| `note` | 글 |  | `ReactNode` | 버튼 위 한 줄 |
| `children` |  |  | `ReactNode` |  |

쓸 때:

- 양식 · 상세 화면의 주 행동

쓰지 않을 때:

- 화면 사이 이동 — TabBar

규칙:

- 화면 키보드가 올라오면 그 위로 온다. PageShell 의 bottom 에 넣는다.

#### FloatDock

화면 오른쪽 아래 떠 있는 바로 가기 버튼 — 아래 줄 · 화면 키보드가 있으면 그 위에 뜬다.

```jsx
import { LuCalendarDays, LuInbox } from "react-icons/lu";

<FloatDock>
  <FloatButton
    icon={LuCalendarDays}
    label="오늘"
    onClick={onClick}
  />
  <FloatButton
    primary
    icon={LuInbox}
    label="내역"
    onClick={onClick}
  />
</FloatDock>
```

| props | 값 | 기본값 | 타입 | 뜻 |
|---|---|---|---|---|
| `FloatButton show` |  |  | `boolean` | 필요할 때만 보임(「오늘」로 돌아가기) — 견본은 「내역」을 눌러 봄 |
| `FloatButton primary` |  |  | `boolean` | 주 버튼 |
| `children` |  |  | `ReactNode` |  |

쓸 때:

- 오늘로 돌아가기 · 내역 열기 같은 바로 가기

쓰지 않을 때:

- 화면의 주 행동 — BottomBar

규칙:

- 화면 사이 이동에는 쓰지 않는다 — TabBar.

### 패턴

#### OrgPicker

조직도에서 고르기 — 지금 부서 카드(헤더 띠 경로 · 전체 선택 + 사람 줄 · 아래 부서 줄)에서 들어가며 고른다. 넓은 꼴은 조직도 · 카드 · 고른 사람 세 칸. 값은 끝 줄 id.

```jsx
const nodes = [
  {
    id: "c",
    name: "본사",
    people: [{ id: "p0", name: "김민준", description: "대표" }],
    children: [
      {
        id: "b1",
        name: "생산본부",
        people: [
          { id: "p1", name: "이서윤", description: "본부장" },
          { id: "p2", name: "박지호", description: "사원", note: "휴직 중" },
          { id: "p3", name: "최하윤", description: "사원", disabled: true, note: "등록된 관리자" },
        ],
        children: [/* 공장 › 팀 › 파트 › 조 — 같은 꼴 */],
      },
    ],
  },
];

<OrgPicker
  nodes={nodes}
  value={value}
  onChange={onChange}
  fill
/>
```

| props | 값 | 기본값 | 타입 | 뜻 |
|---|---|---|---|---|
| `multiple` | true · false | true | `M` | false 면 한 사람 — 사람 줄 끝 라디오 · 「전체 선택」 · 고른 것 띠 없음 · 값은 사람 id 또는 null |
| `searchable` | true · false | true | `boolean` | 검색 필드(기본 켬 · false 면 끔) — 이름 · 직위 · 소속 조직 이름으로 찾아 평평한 목록(부서 줄 → 이름 맞은 사람 → 소속만 맞은 사람 · 줄 아래 소속 경로) · 넓은 꼴은 지금 부서 아래 · 좁은 꼴은 전체 조직 · 칸 설정은 searchProps |
| `summary` | true · false | true | `boolean` | 고른 것 띠(좁은 꼴 · 여럿) — 다섯 칸까지 하나씩 · 넘으면 요약 줄(겹친 아바타 + n명) → 고른 목록 · 비면 접힘 |
| `layout` | wide · auto · narrow | wide | `"wide" \| "auto" \| "narrow"` | wide 세 칸(조직도 · 지금 부서 카드 · 고른 사람 — 같은 폭 · 칸 최소 240 · 큰 모달 1032 에서 320 · 세 칸 높이 같음) — 놓인 칸 752 미만 · 폰이면 좁은 꼴 · auto 놓인 칸 992 이상일 때만 세 칸 · narrow 찾기 · 고른 것 띠 · 카드 |
| `fill` | true · false | false | `boolean` | 놓인 곳 높이를 채우고 카드 몸만 스크롤 — 견본은 폰 화면 본문(아래 띠 위까지) · PC 큰 모달(높이 min(640px, 80vh)) 몸통 |
| `disabled` | true · false | false | `boolean` |  |
| `nodes` (필수) |  |  | `OrgNode[]` | 조직도 — 쓰는 쪽이 불러와 넘긴다 |
| `value` |  |  | `OrgPickerValue<M>` | 고른 id — 여럿: 끝 줄 id(사람 · 사람도 아래 부서도 없는 끝 부서) · 「전체 선택」은 그 부서 아래 끝 줄 모두(disabled 사람 빼고) · 한 사람: 사람 id 또는 null |
| `onChange` |  |  | `(value: OrgPickerValue<M>) => void` |  |
| `searchProps` |  |  | `Omit< Partial<TextFieldProps>, "value" \| "defaultValue" \| "onChange" \| "onValueChange" >` | 검색 필드(TextField) 설정 — 칸 크기(size) 등 · value · onChange 는 OrgPicker 몫 |
| `size` |  |  | `"md" \| "lg"` |  |
| `detail` |  |  | `( person: OrgPerson & { path: string }, place: { variant: "card" \| "plain" }, ) => ReactNode` | 한 사람의 상세(한 사람 고르기 multiple={false} 에서만) — 고른 사람(소속 경로 글 path 를 붙임)과 놓인 꼴(place.variant)을 받아 그릴 것. 넓은 꼴은 셋째 칸(세 칸 1 : 1 : 1.5 · 고른 사람 칸 대신 · 고르기 전은 「사람을 고르세요」 · variant card), 좁은 꼴은 사람 줄 끝이 셰브런이 되고 누르면 그 사람을 고르며 같은 카드 안에 밀어 넣는 보기(push · variant plain · fill 이면 카드 몸은 스크롤하지 않고 상세가 남는 높이를 채움 — AccessPanel 은 헤더 · 도구 줄 제자리 · 줄 칸만 스크롤 · 위 검색 필드는 접음 · 뒤로 = 헤더 「‹ 조직도」 · 오른쪽 쓸기 · ←). 예: detail={(p, place) => <AccessPanel {...place} person={p} items={items} value={allowed} onChange={save} />} |
| `label` |  |  | `ReactNode` | 묶음 이름 — 목록의 접근성 이름 |
| `line` |  |  | `Line` |  |
| `defaultExpanded` |  |  | `string[]` |  |
| `sticky` |  |  | `boolean` |  |

데이터 모양:

- `nodes` 한 칸 — `{ id: string; name: string; children?: OrgNode[]; people?: OrgPerson[] }` · 조직도 — 쓰는 쪽이 불러와 넘긴다

쓸 때:

- 대상자 · 볼 사람 · 범위를 조직도에서 고를 때

쓰지 않을 때:

- 정해진 값 몇 개에서 고르기 — Dropdown · CheckboxGroup
- 이름을 알고 한 사람 찾기 — TextField + 목록

규칙:

- 지금 부서 카드 하나 — 헤더 띠 왼쪽 [경로(지금 부서 굵게) + 사람 수] · 오른쪽 [전체 선택 + 박스](박스 오른끝 = 아래 줄 끝 선). 경로가 셋 이상이면 「… / 지금 부서」 — 「…」를 누르면 그 칸 안에서 가로로 넘긴다(끝 맞춤 · 부서를 옮기면 다시 접힘). 맨 위 부서가 하나면 그 부서가 시작 부서.
- 사람 줄은 줄 전체가 고름(끝 체크 · 한 사람 고르기는 라디오 — 상태를 보이는 모양만) · 부서 줄은 줄 전체가 들어가기(둘째 줄 「41명 · 3명 선택」 · 끝 셰브런). 줄 오른쪽에는 체크와 셰브런 가운데 하나만.
- 줄은 리스트 카드 값 — PC 앞 칸 36 · 줄 60(그림 위아래 12) · 폰 앞 칸 44 · 줄 64. 부서 줄도 두 줄(사람 수 · 고른 수) · 사람 줄과 같은 높이(STYLE 6.2).
- 부서 통째 고르기는 그 부서에 들어가 헤더 「전체 선택」(STYLE 8) — 부서 줄에는 고르기 칸이 없다(사람이 없는 끝 부서 · 부서만 있는 조직도도 같음).
- 들어가면 카드 몸만 옆으로 밀린다(--transition-sheet · 같은 단 이동 · 찾기는 옅게 — STYLE 3.4) — 위 칸 · 헤더 띠는 자리를 지키고 글만 바뀐다. fill 이면 새 부서는 맨 위부터 · 돌아오면 앞 자리.
- 좁은 꼴 위 칸 — 찾기 + 고른 것 띠(고른 차례 · 아바타 40 · 다섯 칸까지 하나씩 · 누르면 빠짐 · 넘으면 요약 줄 → 고른 목록: 부서 전체 묶음은 펼쳐 일부 제외 · 개별 선택 제외 · 전체 해제). 띠는 비면 접히고 첫 사람을 고르면 펼친다(아래 카드가 함께 밀림 · 띠 · 요약 줄 높이 같음). 고른 수는 바뀔 때마다 화면 읽기에 알린다. 바깥에 고른 목록이 따로 있으면 summary={false}.
- 넓은 꼴(layout wide 기본 — 놓인 칸 752 미만 · 폰이면 좁은 꼴 · auto 는 놓인 칸 992 이상일 때만 · 화면 폭이 아님 · 세 칸 높이 같음 — 짧은 칸도 가장 긴 칸까지 카드 면) — 세 칸 같은 폭(칸 최소 240 · 큰 모달 1032 에서 320 · 자리가 줄면 함께 줆): 조직도(Tree 세로선 · 부서만 · 누르면 그 부서 카드 · 고른 줄을 다시 누르면 접힘 · fill 이면 경로 한 줄) · 지금 부서 카드 · 고른 사람(「선택 n명」 · 전체 해제 · 묶음 줄 · 빼기는 STYLE 8). 큰 모달(Modal `width={1032}` · height)에 fill 로 두고 [취소][완료] 는 모달 버튼.
- fill — 놓인 곳 높이를 채우고 카드 몸만 스크롤(문서는 스크롤되지 않음): 모달 · 시트 · 드로어 · 팝오버 몸통 · 높이를 정한 칸 · 화면 본문(화면 아래 끝 · 붙은 아래 띠 위). 한 사람 고르기 팝오버는 높이를 정한 칸 안에 layout="narrow" · fill.
- 고른 수는 위 띠(넓은 꼴은 고른 사람 칸 헤더)에만 둔다 — 아래 띠의 「완료」 버튼 옆에 「n명」을 두지 않는다(summary={false} 면 수를 어디에 보일지는 서비스 몫).
- 키보드 — ↑↓ 줄 옮기기 · → 부서 줄이면 들어가기 · ← 한 단 위 · Enter · Space 누름. 경로의 위 단 글은 버튼(손가락 기기에서 누르는 영역 위아래 44).
- 찾기는 평평한 목록 — 부서 줄(이름 맞음 · 누르면 그 부서로) → 사람(이름 · 직위 맞음) → 사람(소속 조직 이름만 맞음 — 「생산본부」면 그 아래 사람 모두). 사람 줄 둘째 줄은 직위 · 소속 끝 두 단. 검색 필드 설정은 searchProps(TextField).
- 찾기 범위 — 넓은 꼴은 지금 부서 아래다. 조직도 칸에서 부서를 누르면 찾는 글은 남고 결과가 그 아래로 좁혀진다(헤더 띠 「<부서> 안 · 결과 n」 · 「전체에서」 — 범위를 맨 위로 · 글은 남김 · 범위 안 결과가 없으면 빈 상태에 「전체에서 찾기」). 범위 부서 자신 · 그 위 부서 이름은 맞추지 않는다. 맨 위 부서면 「검색 결과 n」. 좁은 꼴은 늘 전체 조직에서 찾는다.
- 한 사람의 상세(detail) — 한 사람 고르기에서만. 넓은 꼴은 셋째 칸(세 칸 1 : 1 : 1.5 · 고른 사람 칸 대신 · 고르기 전은 「사람을 고르세요」 · detail 에 variant card). 좁은 꼴은 사람 줄 끝이 셰브런 · 누르면 그 사람을 고르고 같은 카드 안에 상세가 밀려 들어온다(push · variant plain · 위 검색 필드는 접음). 뒤로는 헤더 「‹ 조직도」 · 오른쪽 쓸기 · ←. 쪽 안에 두는 꼴(사람별 권한 — AccessPanel).
- 고를 수 없는 사람은 people[].disabled + note(부제 뒤 까닭) — 줄은 보이고 누를 수 없으며 「전체 선택」에서 빠진다. note 는 고를 수 있는 사람의 표시(「휴직 중」)에도 쓴다.

#### OrgPickerModal

조직도에서 고르는 창 — PC 큰 모달(세 칸 · [취소][완료]) · 폰 꽉 찬 시트(아래 「완료」). 「완료」 때만 값을 넘긴다.

```jsx
const nodes = [
  {
    id: "c",
    name: "본사",
    people: [{ id: "p0", name: "김민준", description: "대표" }],
    children: [
      {
        id: "b1",
        name: "생산본부",
        people: [
          { id: "p1", name: "이서윤", description: "본부장" },
          { id: "p2", name: "박지호", description: "사원", note: "휴직 중" },
          { id: "p3", name: "최하윤", description: "사원", disabled: true, note: "등록된 관리자" },
        ],
        children: [/* 공장 › 팀 › 파트 › 조 — 같은 꼴 */],
      },
    ],
  },
];

<OrgPickerModal
  open={open}
  onClose={onClose}
  onConfirm={onConfirm}
  title="대상자"
  nodes={nodes}
  value={value}
/>
```

| props | 값 | 기본값 | 타입 | 뜻 |
|---|---|---|---|---|
| `multiple` | true · false | true | `M` | false 면 한 사람 — 값은 사람 id 또는 null |
| `open` (필수) |  |  | `boolean` |  |
| `onClose` |  |  | `(why: string) => void` | 닫을 때 — 취소 · ✕ · 바탕 · Esc(값 그대로) · 「완료」 뒤("confirm") |
| `onConfirm` |  |  | `(value: OrgPickerValue<M>) => void` | 「완료」 — 안에서 고른 값 · 받은 뒤 창은 닫힘(onClose "confirm") |
| `title` (필수) |  |  | `ReactNode` |  |
| `value` |  |  | `OrgPickerValue<M>` | 열 때의 값 — 안에서는 따로 고치고 「완료」 때만 onConfirm 으로 넘김 · 바꾼 채 닫으려 하면 확인 모달 |
| `nodes` |  |  | `OrgNode[]` | 조직도 — 불러오는 동안 undefined(목록 뼈대) |
| `label` |  |  | `ReactNode` | 묶음 이름 — 목록의 접근성 이름 |
| `summary` |  |  | `boolean` | 고른 것 띠(좁은 꼴 · 여럿 고르기 · 고른 차례) — 다섯 칸까지 하나씩(누르면 빠짐) · 넘으면 요약 줄(겹친 아바타 + n명 → 고른 목록) · 비면 접히고 첫 사람을 고르면 펼침 · 바깥에 고른 목록이 따로 있으면 false(기본 true) |
| `line` |  |  | `Line` |  |
| `size` |  |  | `"md" \| "lg"` |  |
| `disabled` |  |  | `boolean` |  |
| `searchable` |  |  | `boolean` | 위에 검색 필드(기본 true · false 면 끔) — 이름 · 직위 · 소속 조직 이름으로 찾아 평평한 목록(부서 줄 → 이름 맞은 사람 → 소속만 맞은 사람 · 줄 아래 소속 경로) · 넓은 꼴은 지금 부서 아래(조직도 칸에서 고른 부서 · 헤더 띠 「<부서> 안 · 결과 n」 · 「전체에서」) · 좁은 꼴은 전체 조직 |
| `layout` |  |  | `"wide" \| "auto" \| "narrow"` | 꼴 — wide(기본) 세 칸(조직도 Tree · 지금 부서 카드 · 고른 사람 — 같은 폭 · 칸 최소 240 · 자리가 줄면 세 칸이 함께 줆 · 세 칸 높이 같음 · 큰 모달은 Modal width 1032 — 칸 320) · 놓인 칸이 752 보다 좁거나(창 sm · md · 드로어 md · PageShell 기본 단) 폰이면 좁은 꼴 · auto 놓인 칸 992 이상(칸을 줄이지 않는 폭)일 때만 세 칸 · narrow 늘 찾기 · 고른 것 띠 · 지금 부서 카드(폰 화면 · 시트 · 좁은 팝오버). 폭은 화면이 아니라 놓인 칸 |
| `sticky` |  |  | `boolean` |  |
| `searchProps` |  |  | `Omit< Partial<TextFieldProps>, "value" \| "defaultValue" \| "onChange" \| "onValueChange" >` | 검색 필드(TextField) 설정 — 칸 크기(size) 등 · value · onChange 는 OrgPicker 몫 |
| `detail` |  |  | `( person: OrgPerson & { path: string }, place: { variant: "card" \| "plain" }, ) => ReactNode` | 한 사람의 상세(한 사람 고르기 multiple={false} 에서만) — 고른 사람(소속 경로 글 path 를 붙임)과 놓인 꼴(place.variant)을 받아 그릴 것. 넓은 꼴은 셋째 칸(세 칸 1 : 1 : 1.5 · 고른 사람 칸 대신 · 고르기 전은 「사람을 고르세요」 · variant card), 좁은 꼴은 사람 줄 끝이 셰브런이 되고 누르면 그 사람을 고르며 같은 카드 안에 밀어 넣는 보기(push · variant plain · fill 이면 카드 몸은 스크롤하지 않고 상세가 남는 높이를 채움 — AccessPanel 은 헤더 · 도구 줄 제자리 · 줄 칸만 스크롤 · 위 검색 필드는 접음 · 뒤로 = 헤더 「‹ 조직도」 · 오른쪽 쓸기 · ←). 예: detail={(p, place) => <AccessPanel {...place} person={p} items={items} value={allowed} onChange={save} />} |
| `defaultExpanded` |  |  | `string[]` |  |

데이터 모양:

- `nodes` 한 칸 — `{ id: string; name: string; children?: OrgNode[]; people?: OrgPerson[] }` · 조직도 — 불러오는 동안 undefined(목록 뼈대)

쓸 때:

- 받는 사람 · 관리자 · 대상자를 조직도에서 골라 화면에 붙일 때

쓰지 않을 때:

- 고르는 칸이 화면 자체인 곳(폰 대상자 화면 · 옆 패널) — OrgPicker

규칙:

- PC(640 이상) 큰 모달 — 폭 1032 · 높이 min(640px, 80vh) · 안은 OrgPicker 세 칸(fill) · [취소][완료]. 폰(639 이하) 꽉 찬 시트 — 좁은 꼴 · 아래 「완료」(줄 폭).
- 안에서 고른 값은 「완료」 때만 onConfirm 으로 넘기고 닫는다. 취소 · ✕ · 바탕 · Esc 는 값을 그대로 두고 닫는다 — 바꾼 채 닫으려 하면 「작성 중인 내용」 확인 모달.
- 열 때마다 받은 value 에서 시작한다. nodes 를 불러오는 동안(undefined)은 목록 뼈대.
- 찾기 · 여럿 고르기 · 고른 것 띠는 OrgPicker 그대로 — OrgPicker props(searchable · searchProps · summary · layout · disabled · label)는 그대로 넘긴다.

#### AccessPanel

한 사람에게 줄 권한 패널 — 헤더 사람 · 「n / N 접근 가능」 · 찾기 · 세그먼트(전체 · 허용 · 미허용) · 켜고 끄는 줄.

```jsx
const person = { name: "김민준", description: "과장", path: "생산본부 › 생산1팀 · 20260002" };
const items = [
  { id: "c1", label: "월별 생산량", description: "ID 1001" },
  { id: "c2", label: "불량률 추이", description: "ID 1002" },
  // …
];

<AccessPanel
  person={person}
  items={items}
  value={value}
  onChange={onChange}
  label="차트 권한"
/>
```

| props | 값 | 기본값 | 타입 | 뜻 |
|---|---|---|---|---|
| `searchable` | true · false | true | `boolean` | 검색 필드(이름 · 부제) |
| `disabled` | true · false | false | `boolean` |  |
| `variant` |  |  | `"card" \| "plain"` | 놓인 꼴 — card(기본) 리스트 카드 하나(네 모서리 · 카드 밖에 홀로 놓일 때) · plain 끝에서 끝(모서리 · 테두리 없음 — 시트 · 모달 몸통 · 폰 상세처럼 폭 전체) · List variant 와 같은 이름 · 뜻 |
| `person` |  |  | `AccessPerson` | 헤더의 사람 — 없으면 헤더에 「n / N 접근 가능」만 |
| `items` |  |  | `AccessItem[]` | 권한 줄 — 불러오는 동안 undefined(목록 뼈대) |
| `value` |  |  | `string[]` | 허용한 id |
| `onChange` |  |  | `(value: string[], change: { id: string; on: boolean }) => void` | 줄 하나를 켜고 끌 때마다 — 바뀐 값 전체와 바뀐 줄(id · on). 저장 버튼은 없다(줄마다 바로 저장하는 서비스는 change 를 쓴다) |
| `searchProps` |  |  | `Omit< Partial<TextFieldProps>, "value" \| "defaultValue" \| "onChange" \| "onValueChange" >` | 검색 필드(TextField) 설정 — value · onChange 는 AccessPanel 몫 |
| `label` |  |  | `string` | 목록의 접근성 이름 |

데이터 모양:

- `person` 한 칸 — `{ name: string; description?: string; src?: string; path?: string }` · 헤더의 사람 — 없으면 헤더에 「n / N 접근 가능」만
- `items` 한 칸 — `{ id: string; label: string; description?: string; disabled?: boolean }` · 권한 줄 — 불러오는 동안 undefined(목록 뼈대)

쓸 때:

- 한 사람에게 서비스 · 화면 · 차트 접근 권한을 켜고 끌 때

쓰지 않을 때:

- 양식 안에서 저장으로 적용하는 설정 몇 개 — 이름 있는 Switch 줄
- 여러 사람을 고르기 — OrgPicker · OrgPickerModal

규칙:

- 리스트 카드 하나 — 헤더 왼쪽 아바타 · 이름 직위(굵게) · 아래 줄(소속 · 사번), 오른쪽 「n / N 접근 가능」(허용 수 크게 · 나머지 보조 글).
- 도구 줄 — 검색 필드(이름 · 부제) 왼쪽 · 세그먼트(전체 · 허용 · 미허용 · 수는 늘 전체 기준) 오른쪽. 폭이 모자라면 세그먼트가 아래 줄로.
- 줄은 이름 · 부제 · 끝 Switch — 줄 어디를 눌러도 켜고 끈다(STYLE 3.3). 줄 사이 선은 없다.
- 놓인 곳에 높이가 있으면 채우고 줄 칸만 스크롤(넘친 쪽 흐림). 높이가 없으면 줄만큼.
- 켜고 끌 때마다 onChange(값 전체, { id, on }) — 저장 버튼은 없다. 불러오는 동안(items undefined)은 목록 뼈대.
- OrgPicker detail(한 사람 고르기의 상세)에 넣거나 따로 쓴다.

#### 목록 화면

목록 하나가 주인공인 화면 — 세그먼트 · 찾기 · 양식 · 요약 값은 리스트 카드 밖 위에 둔다(묶음 안 8 · 묶음 사이 16). 리스트 줄 · 카드 꼴은 List.

```jsx
<List
  title="보낸 내역"
>
  <ListItem
    title="전 직원 외 119명"
    meta="10:05"
    subtitle="전산 점검 안내 — 11월 22일 02시 ~ 06시 접속 제한"
    subMeta={
      <Tag
        tone="teal"
        size="sm"
      >
        보내는 중
      </Tag>
    }
    onClick={onClick}
  />
  <ListItem
    title="홍길동"
    meta="09:30"
    subtitle="출장 신청 승인 — 11월 27일 부산 출장"
    subMeta={
      <Tag
        tone="green"
        size="sm"
      >
        보냄 1
      </Tag>
    }
    onClick={onClick}
  />
  <ListItem
    title="전 직원 외 449명"
    meta="08:50"
    subtitle="11월 급여 명세 안내 — 사내 포털에서 확인"
    subMeta={
      <Tag
        tone="red"
        size="sm"
      >
        실패 3
      </Tag>
    }
    onClick={onClick}
  />
  <ListItem
    title="성춘향 외 2명"
    meta="어제"
    subtitle="회의실 예약 확인 — 2층 소회의실 15시"
    subMeta={
      <Tag
        tone="amber"
        size="sm"
      >
        대상 없음 1
      </Tag>
    }
    onClick={onClick}
  />
</List>
```

props 는 List 절.

쓸 때:

- 내역 화면 위에 보기 바꾸기 · 찾기
- 양식 · 요약 값 아래에 목록

쓰지 않을 때:

- 리스트 카드 안에 세그먼트 · 입력 · 버튼 줄 — 카드 밖에

규칙:

- 리스트 카드 밖에 둔 것과의 간격 — 묶음 안 8(ds-stack--item) · 묶음 사이 16(ds-stack). 자리는 STYLE 6.1.
- 세그먼트 · 찾기 · 추가는 카드 밖 위 · 더 보기 · 페이지 번호는 카드 밖 아래(List 쪽 견본).

### 데이터 시각화

#### LineChart

기간에 따른 값의 흐름. 점을 곧은 선으로 잇는다.

```jsx
const categories = ["1월", "2월", "3월", "4월", "5월", "6월"];
const series = [
  { name: "달성률", data: [54.1, 49.1, 46.2, 46.5, 35.6, 30.1] },
];

<LineChart
  categories={categories}
  series={series}
  label="월별 달성률"
/>
```

| props | 값 | 기본값 | 타입 | 뜻 |
|---|---|---|---|---|
| `area` | none · solid · gradient | gradient | `"none" \| "solid" \| "gradient"` | 선 아래 면 — 선만 · 반투명 · 위 진함 → 바닥 투명 |
| `values` | tooltip · hover · none | tooltip | `"tooltip" \| "hover" \| "none"` | 올린 칸 툴팁 · 올린 칸만 숫자 · 안 띄움 |
| `legend` | top · bottom · none | bottom | `"top" \| "bottom" \| "none"` |  |
| `legendAlign` | start · center · end | center | `"start" \| "center" \| "end"` | 범례 줄 정렬 |
| `grid` | y · x · both · none | y | `"y" \| "x" \| "both" \| "none"` |  |
| `xAxis` | true · false | true | `boolean` |  |
| `yAxis` | true · false | true | `boolean` |  |
| `height` | sm · md · lg | md | `"sm" \| "md" \| "lg" \| number` | 200 · 240 · 280 — 숫자를 주면 그 px |
| `markLast` | true · false | false | `boolean` | 마지막 칸 이름 또렷하게(올린 칸이 없을 때) |
| `rightUnit` | 글 |  | `string` | 오른쪽 축(series[].axis right) 단위 — 없으면 unit |
| `active` |  |  | `number \| null` | 밖에서 정한 지금 칸 — 띠 · 굵은 이름 · 툴팁(여러 카드 맞추기) |
| `onActiveChange` |  |  | `(index: number \| null) => void` |  |
| `onPick` |  |  | `(index: number) => void` | 칸 누름 · Enter · Space |
| `unit` | 글 |  | `string` |  |
| `label` (필수) | 글 | 월별 달성률 | `string` | role="img" 요약 이름 |
| `categories` (필수) |  |  | `string[]` | 칸 이름 |
| `series` (필수) |  |  | `ChartSeries[]` |  |
| `reference` |  |  | `ChartReference \| ChartReference[]` | 기준선 하나 또는 여럿 — 축은 기준선까지 담는다 |

데이터 모양:

- `series` 한 칸 — `{ name: string; data: (number | null)[]; color?: string; dash?: boolean; stack?: string; mark?: "plan" | "target"; axis?: "left" | "right"; defaultHidden?: boolean }`

쓸 때:

- 기간에 따른 흐름 · 여러 계열의 추세 비교

쓰지 않을 때:

- 칸끼리 크기 비교 — BarChart
- 전체 중 몫 — PieChart

규칙:

- 칸 고르기(눌러 고정 · 여러 카드가 같은 칸)는 서비스가 active 를 가진다 — onActiveChange 로 올린 칸을 받고, 고정한 동안은 무시 · onPick 으로 고정하고 푼다.
- 계열이 둘 이상이면 범례를 눌러 끄고 켠다 — 마지막 하나는 끄지 않는다.
- 기준선(reference) — 점선 하나와 이름 · 축은 기준선까지 담는다.
- 선은 늘 곧게 잇는다(곡선 보간 없음) · 굵기 1.5.
- 계열 색 차례 blue · green · purple · amber · teal · red — 일곱째부터 같은 차례를 패널 색과 섞어 연하게.
- 그라디언트 면은 위 30%(여럿 22%) → 바닥 0 · 단색 면은 그 0.6배.
- y 축은 값 근처부터(폭은 가장 큰 값의 20% 이상) — 0 부터 그리지 않는다.
- 지금 칸 = 세로 2 바 + 도넛 점(흰 원 6.75 · 색 테두리 1.5 · 가운데 4).
- hover 숫자는 올린 칸만 · 한 칸 안에서는 위아래로 벌린다.
- 점선 계열(계획 · 목표)은 면 없이 선만.
- 오른쪽 축(series[].axis right)은 단위가 다른 값만 — 눈금은 rightUnit · 툴팁도 그 단위.
- 처음 꺼 둔 계열(series[].defaultHidden)은 범례에 꺼진 채 · 축은 켜진 계열 값으로.
- 칸 이름이 좁으면 몇 칸마다 하나씩 — 마지막 칸 · 지금 칸 이름은 늘 보인다.
- 포인터를 올리거나 패널에 포커스를 두고 ← → 로 칸을 옮긴다.

#### BarChart

칸끼리 크기 비교 — 묶음(multiple) · 쌓음(stacked) · 음수(negative).

```jsx
const categories = ["1월", "2월", "3월", "4월", "5월", "6월"];
const series = [
  { name: "A 팀", data: [47, 59, 31, 22, 27, 52], stack: "묶음 1" },
  { name: "B 팀", data: [40, 30, 63, 60, 39, 63], stack: "묶음 1" },
  { name: "C 팀", data: [33, 48, 49, 52, 51, 75], stack: "묶음 2" },
];

<BarChart
  categories={categories}
  series={series}
  label="팀별 월 실적"
/>
```

| props | 값 | 기본값 | 타입 | 뜻 |
|---|---|---|---|---|
| `orientation` | vertical · horizontal | vertical | `"vertical" \| "horizontal"` |  |
| `multiple` | true · false | false | `boolean` | 계열을 칸 안에 나란히 — stacked 와 함께면 stack 이름끼리 묶음 |
| `stacked` | true · false | false | `boolean` | 쌓음 |
| `negative` | true · false | false | `boolean` | 0 아래 값 — 견본은 전월 대비 증감으로 바뀜 |
| `stackShade` | 숫자 5 ~ 45 | 25 | `number` | 쌓인 층마다 한 색이 연해지는 % — 같은 칸은 같은 톤 |
| `stackColor` | shade · series | shade | `"shade" \| "series"` | 쌓은 조각 색 — 묶음 한 색을 층마다 연하게 · 조각마다 계열 색 |
| `colors` |  |  | `(string \| null \| undefined)[]` | 칸마다 바 색(categories 차례) — 묶음이 하나일 때 · 차트 토큰으로 |
| `fill` | gradient · colored | gradient | `"gradient" \| "colored"` | 값 끝 진함 → 바닥 옅음 · 한 색 |
| `values` | tooltip · hover · none | tooltip | `"tooltip" \| "hover" \| "none"` | 올린 칸 툴팁 · 올린 칸만 숫자 · 안 띄움 |
| `legend` | top · bottom · none | bottom | `"top" \| "bottom" \| "none"` |  |
| `legendAlign` | start · center · end | center | `"start" \| "center" \| "end"` | 범례 줄 정렬 |
| `grid` | auto · y · x · both · none | auto | `"y" \| "x" \| "both" \| "none"` | auto = 값 눈금선(세로 바 y · 가로 바 x) |
| `xAxis` | true · false | true | `boolean` |  |
| `yAxis` | true · false | true | `boolean` |  |
| `height` | sm · md · lg | md | `"sm" \| "md" \| "lg" \| number` | 200 · 240 · 280 — 숫자를 주면 그 px |
| `markLast` | true · false | false | `boolean` | 마지막 칸 이름 또렷하게(올린 칸이 없을 때) |
| `active` |  |  | `number \| null` | 밖에서 정한 지금 칸 — 띠 · 굵은 이름 · 툴팁(여러 카드 맞추기) |
| `onActiveChange` |  |  | `(index: number \| null) => void` |  |
| `onPick` |  |  | `(index: number) => void` | 칸 누름 · Enter · Space |
| `unit` | 글 |  | `string` |  |
| `label` (필수) | 글 | 팀별 월 실적 | `string` | role="img" 요약 이름 |
| `categories` (필수) |  |  | `string[]` | 칸 이름 |
| `series` (필수) |  |  | `ChartSeries[]` |  |
| `reference` |  |  | `ChartReference \| ChartReference[]` | 기준선 하나 또는 여럿 — 축은 기준선까지 담는다 |

데이터 모양:

- `series` 한 칸 — `{ name: string; data: (number | null)[]; color?: string; dash?: boolean; stack?: string; mark?: "plan" | "target"; axis?: "left" | "right"; defaultHidden?: boolean }`

쓸 때:

- 칸끼리 크기 비교 · 구성(쌓음) · 늘고 준 값(negative)

쓰지 않을 때:

- 기간 흐름이 중심 — LineChart
- 전체 중 몫 하나만 — PieChart

규칙:

- 칸 고르기(눌러 고정 · 여러 카드가 같은 칸)는 서비스가 active 를 가진다 — onActiveChange 로 올린 칸을 받고, 고정한 동안은 무시 · onPick 으로 고정하고 푼다.
- 계열이 둘 이상이면 범례를 눌러 끄고 켠다 — 마지막 하나는 끄지 않는다.
- 기준선(reference) — 점선 하나와 이름 · 축은 기준선까지 담는다.
- multiple · stacked · negative 셋 다 끄면 첫 계열만 그린다(regular).
- 바 굵기 — 칸에 하나 32 · 나란히는 합쳐 24(바 하나 6 이상) · 칸의 80% 까지.
- 값 끝만 둥글게(4) — 쌓이면 맨 끝 조각만.
- gradient 는 값 끝이 그 색 · 바닥이 그 색 70%.
- 쌓으면 묶음마다 한 색 — 층마다 stackShade % 씩 연하게(multiple 이면 묶음마다 다른 색). stackColor series 면 조각마다 계열 색.
- 바 위 표시(series[].mark) — plan 은 칸을 잇는 점선 + 점(계획) · target 은 칸마다 바 묶음 폭의 선(전기). 바로 그리지 않고 축 · 툴팁 · 범례에 든다.
- 칸마다 색(colors)은 뜻이 있는 묶음(설비 묶음 · 기타 회색)만 — 차트 토큰으로 · 범례는 서비스가 ChartLegend 로.
- 쌓인 조각 안 숫자는 글자가 들어갈 때만 · 합계는 묶음 끝에.
- hover 숫자는 올린 칸만 · 겹치는 글자는 뺀다.
- 0 아래 값이 있으면 0 줄을 진하게.

#### PieChart

전체 중 몫 — 가운데에 합계, 올린 조각이 있으면 그 조각.

```jsx
const categories = ["A 팀", "B 팀", "C 팀", "D 팀"];
const series = [{ name: "합계", data: [106, 67, 42, 25] }];

<PieChart
  categories={categories}
  series={series}
  label="팀별 인원 구성"
/>
```

| props | 값 | 기본값 | 타입 | 뜻 |
|---|---|---|---|---|
| `fill` | gradient · colored | gradient | `"gradient" \| "colored"` | 안쪽 옅음(86%) → 바깥 진함 · 한 색 |
| `values` | tooltip · hover · none | tooltip | `"tooltip" \| "hover" \| "none"` | 올린 조각 툴팁 · 가운데에 값 · 비중 · 안 띄움 |
| `legend` | top · bottom · none | bottom | `"top" \| "bottom" \| "none"` |  |
| `legendAlign` | start · center · end | center | `"start" \| "center" \| "end"` | 범례 줄 정렬 |
| `size` | 숫자 80 ~ 320 | 148 | `number` | 링 지름 px |
| `colors` |  |  | `(string \| null \| undefined)[]` | 조각마다 색(categories 차례) — 차트 토큰으로 |
| `other` |  |  | `string` | 「기타」 조각 이름 — 회색 · 차례 색에서 빠짐 |
| `center` |  |  | `{ label?: string; value?: number \| string \| null }` | 가운데 글(올린 조각이 없을 때) — 없으면 합계 |
| `total` | 숫자 |  | `number` | 전체 값 — data 의 null 칸은 남은 몫을 나눈 조각 · 값 「–」 |
| `active` |  |  | `number \| null` | 밖에서 정한 지금 조각 — 표 줄 연동 · 잠금 |
| `onActiveChange` |  |  | `(index: number \| null) => void` |  |
| `onPick` |  |  | `(index: number) => void` | 조각 누름 · Enter · Space |
| `unit` | 글 |  | `string` |  |
| `label` (필수) | 글 | 팀별 인원 구성 | `string` | role="img" 요약 이름 |
| `categories` (필수) |  |  | `string[]` | 칸 이름 |
| `series` (필수) |  |  | `ChartSeries[]` |  |

데이터 모양:

- `center` 한 칸 — `{ label?: string; value?: number | string | null }` · 가운데 글(올린 조각이 없을 때) — 없으면 계열 이름(또는 「합계」)과 합계. value 가 숫자면 unit 을 붙여 적음
- `series` 한 칸 — `{ name: string; data: (number | null)[]; color?: string; dash?: boolean; stack?: string; mark?: "plan" | "target"; axis?: "left" | "right"; defaultHidden?: boolean }`

쓸 때:

- 전체 중 몫 · 조각 7개 안팎

쓰지 않을 때:

- 조각끼리 크기 비교 — BarChart
- 기간 흐름 — LineChart

규칙:

- 링 두께 = 지름의 16/140 · 구멍 = 84/140(viewBox 140 · 안 42 · 바깥 58).
- 12시에서 시계 방향 · 조각 사이 패널 색 테두리 1.5 — 아주 가는 조각은 테두리 없이.
- 올린 조각 = 바깥 띠(61 ~ 64) · 가운데 글자가 그 조각으로.
- 0 이하 값은 그리지 않는다.
- 「기타」(other)는 회색 하나 · 색 차례에서 빠진다. 조각 색을 정하면(colors) 표 점 색과 같은 값을 넘긴다.
- 숫자를 숨긴 칸(5명 미만)은 data 를 null · total 을 넘겨 조각만 — 값 · 비중 글자는 「–」.
- 표 줄과 연동 · 눌러 잠금은 서비스가 active 를 가진다 — 잠긴 동안 onActiveChange 를 무시하고, onPick 으로 잠그고 푼다.

#### DumbbellChart

줄마다 두 값의 차이 — 0 ~ 100 축 위 두 점과 잇는 선.

```jsx
const categories = ["A 라인", "B 라인", "C 라인", "D 라인", "E 라인", "F 라인"];
const series = [
  { name: "이번 달", data: [82.4, 67.1, 91.3, 54.8, 73.5, 88] },
  { name: "지난달", data: [76, 71.9, 85.2, 41.3, 73.1, 79.6] },
];

<DumbbellChart
  categories={categories}
  series={series}
  label="라인별 달성률 비교"
/>
```

| props | 값 | 기본값 | 타입 | 뜻 |
|---|---|---|---|---|
| `values` | tooltip · hover · none | tooltip | `"tooltip" \| "hover" \| "none"` | 올린 줄 툴팁 · 올린 줄만 두 값 · 안 띄움 |
| `legend` | top · bottom · none | bottom | `"top" \| "bottom" \| "none"` |  |
| `legendAlign` | start · center · end | center | `"start" \| "center" \| "end"` | 범례 줄 정렬 |
| `grid` | x · none | x | `"x" \| "none"` | 25 · 50 · 75 세로선 |
| `xAxis` | true · false | true | `boolean` | 위 눈금 줄 |
| `yAxis` | true · false | true | `boolean` | 줄 이름 칸 |
| `unit` | 글 | % | `string` |  |
| `label` (필수) | 글 | 라인별 달성률 비교 | `string` | role="img" 요약 이름 |
| `categories` (필수) |  |  | `string[]` | 칸 이름 |
| `series` (필수) |  |  | `ChartSeries[]` |  |

데이터 모양:

- `series` 한 칸 — `{ name: string; data: (number | null)[]; color?: string; dash?: boolean; stack?: string; mark?: "plan" | "target"; axis?: "left" | "right"; defaultHidden?: boolean }`

쓸 때:

- 두 시점 · 두 기준의 차이를 줄마다 비교

쓰지 않을 때:

- 값이 셋 이상 — BarChart(multiple)
- 0 ~ 100 밖의 값

규칙:

- 줄 높이 36(--size-control-md) · 이름 칸 96(1024 이상 112) · 오른쪽 차이 칸.
- 축 0 ~ 100 고정 · 눈금 0 · 25 · 50 · 75 · 100 — 축 칸이 200 이하면 25 · 75 글자는 뺀다.
- 점 12 · 패널 색 테두리 2 · 첫 값 = 계열 첫 색 · 둘째 = 그 색 45%.
- 잇는 선 2 · --color-chart-other.
- 차이 = 첫 − 둘째 · 단위가 % 면 %p.

#### HeatmapChart

줄 × 칸 값의 높낮이를 색 진하기로. 칸 안은 색만, 올리면 값.

```jsx
const categories = ["1월", "2월", "3월", "4월", "5월", "6월"];
const series = [
  { name: "A 라인", data: [66, 75, 76, 67, 76, 70] },
  { name: "B 라인", data: [79, 89, 95, 96, 98, 98] },
  { name: "C 라인", data: [49, 39, 35, 35, 36, 46] },
];

<HeatmapChart
  categories={categories}
  series={series}
  label="라인별 월 가동률"
/>
```

| props | 값 | 기본값 | 타입 | 뜻 |
|---|---|---|---|---|
| `values` | tooltip · hover · none | tooltip | `"tooltip" \| "hover" \| "none"` | 올린 칸 툴팁 · 올린 칸만 숫자 · 안 띄움 |
| `legend` | top · bottom · none | bottom | `"top" \| "bottom" \| "none"` | 다섯 단계 구간 |
| `legendAlign` | start · center · end | center | `"start" \| "center" \| "end"` | 범례 줄 정렬 |
| `xAxis` | true · false | true | `boolean` | 위 칸 이름 줄 |
| `yAxis` | true · false | true | `boolean` | 줄 이름 칸 |
| `range` | true · false | false | `[number, number]` | 색 단계 범위를 밖에서 — 켜면 [0, 100] 을 다섯으로 고르게(0 ~ 20 …) · 끄면 그림 안 최소 ~ 최대 |
| `unit` | 글 |  | `string` |  |
| `active` |  |  | `{ row: number; col: number } \| null` | 밖에서 정한 지금 칸(row = 계열 · col = 칸) |
| `onActiveChange` |  |  | `(cell: { row: number; col: number } \| null) => void` |  |
| `onPick` |  |  | `(cell: { row: number; col: number }) => void` | 칸 누름 · Enter · Space |
| `label` (필수) | 글 | 라인별 월 가동률 | `string` | role="img" 요약 이름 |
| `categories` (필수) |  |  | `string[]` | 칸 이름 |
| `series` (필수) |  |  | `ChartSeries[]` |  |

데이터 모양:

- `active` 한 칸 — `{ row: number; col: number }` · 밖에서 정한 지금 칸(row = series 번호 · col = categories 번호 · null 은 없음) — 주면 올림 · 포커스는 onActiveChange 로 알리기만
- `series` 한 칸 — `{ name: string; data: (number | null)[]; color?: string; dash?: boolean; stack?: string; mark?: "plan" | "target"; axis?: "left" | "right"; defaultHidden?: boolean }`

쓸 때:

- 줄 × 기간처럼 두 축의 높낮이를 한눈에

쓰지 않을 때:

- 정확한 값 비교 — BarChart
- 줄이 두세 개뿐 — LineChart

규칙:

- 범례 단계에 마우스를 올리거나(키보드 포커스) 누르면 그 단계 칸만 또렷하고 나머지는 20% — 다시 누르면 푼다.
- 칸은 정사각 · 폭은 자리에 맞춰 32 까지 · 틈 2 · 모서리 sm.
- 단계 다섯 — 값의 최소 ~ 최대를 다섯 구간으로 · 그 색 32 · 48 · 64 · 80 · 100%.
- 가장 옅은 단계도 그 색 톤이 남는다.
- 값 없는 칸 = 회색 칸(--color-bg-tertiary).
- 진한 두 단계 위 숫자는 흰 글자.

#### ChartLegend

차트 범례 한 줄 — 서비스가 직접 그린 차트에 DS 차트와 같은 범례. onToggle 로 계열 끄고 켜기.

```jsx
const items = [
  { key: "a", label: "A 팀", color: "var(--color-chart-1)" },
  { key: "b", label: "B 팀", color: "var(--color-chart-2)" },
  {
    key: "plan",
    label: "계획",
    color: "var(--color-text-primary)",
    mark: "dash",
  },
];

<ChartLegend
  items={items}
/>
```

| props | 값 | 기본값 | 타입 | 뜻 |
|---|---|---|---|---|
| `align` | start · center · end | center | `"start" \| "center" \| "end"` |  |
| `items[].mark` | box · line · dash · dot | box | `"box" \| "line" \| "dash" \| "dot"` | 표지 — 견본은 「계획」 칸만 점선(dash)이고 나머지는 이 값 |
| `items[].static` | true · false | false | `boolean` | 누를 수 없는 표시 항목 — 견본은 「계획」 칸 |
| `onToggle` | true · false | false | `(key: string \| number) => void` | 주면 항목이 버튼 · 켜진 것이 하나면 끌 수 없음 |
| `items` (필수) |  |  | `ChartLegendItem[]` |  |
| `hidden` |  |  | `(string \| number)[] \| ReadonlySet<string \| number>` | 꺼진 항목의 key |
| `selected` |  |  | `string \| number \| null` | 고르는 범례 — 고른 항목 key(눌린 모양 · 히트맵 단계) |
| `onSelect` |  |  | `(key: string \| number \| null) => void` | 주면 항목이 고르는 버튼 — 누르면 그 key, 고른 것을 다시 누르면 null(onToggle 보다 앞) |
| `onHover` |  |  | `(key: string \| number \| null) => void` | 고르는 범례에 마우스를 올리거나 포커스 — 그 key · 나가면 null |

데이터 모양:

- `items` 한 칸 — `{ key?: string | number; label: string; color: string; mark?: "box" | "line" | "dash" | "dot"; static?: boolean }`

쓸 때:

- 서비스가 직접 그린 차트(SVG)의 범례

쓰지 않을 때:

- DS 차트 다섯 — 범례가 들어 있음(legend · legendAlign)

규칙:

- 고르는 범례(onSelect · selected · onHover) — 눌러 고정 · 다시 누르면 null · 끄는 범례(onToggle)와 달리 줄을 긋지 않는다(히트맵 단계).
- 표지 색은 그 계열의 색과 같게 — 점선(계획 · 목표)은 dash.
- 켜진 항목이 하나면 끌 수 없다.

### 유틸리티

#### Collapse

열고 닫을 때 높이를 부드럽게 바꾸는 틀 — 조건 더 보기 · 도움말 칸.

```jsx
const style = {
  display: "grid",
  gap: "var(--spacing-md)",
  paddingTop: "var(--spacing-md)",
};

<Collapse
  open={open}
>
  <div
    style={style}
  >
    <TextField
      label="부서"
      placeholder="영업1팀"
    />
    <TextField
      label="사번"
      placeholder="20260002"
    />
  </div>
</Collapse>
```

| props | 값 | 기본값 | 타입 | 뜻 |
|---|---|---|---|---|
| `open` | true · false | false | `boolean` | 견본은 펼친 채 시작 · 이름을 적어도 열림 |
| `unmount` |  |  | `boolean` | 접힌 동안 내용을 그리지 않음 — 펼칠 때 그린 뒤 높이 움직임 · 접는 움직임이 끝나면 걷어 냄. children 에 함수를 주면 그릴 때만 부름 |
| `instant` |  |  | `boolean` | 움직임 없이 바로 펼치고 접음(줄이 아주 많은 가지 등) |
| `children` |  |  | `ReactNode \| (() => ReactNode)` |  |

쓸 때:

- 조건 더 보기 · 도움말 칸

쓰지 않을 때:

- 제목이 여럿인 접기 — Accordion

규칙:

- 아래 칸이 같이 밀리고, 접힌 동안은 Tab 이 들어가지 않는다.

#### ShowMore

목록 아래 가운데 「더 보기」 — 이어 받기(받는 중 표시) · 펼치기 · 접기.

```jsx
<ShowMore
  onMore={onMore}
/>
```

| props | 값 | 기본값 | 타입 | 뜻 |
|---|---|---|---|---|
| `variant` | outline · ghost | outline | `"outline" \| "ghost"` | outline 리스트 카드 · 패널 밖 아래 · ghost 표 안 끝 줄 |
| `size` | sm · md | md | `"sm" \| "md"` | md 패널 밖 · sm 표 안 |
| `loading` | true · false | false | `boolean` | 받는 중 — 버튼 안 Spinner |
| `unit` | 글 |  | `string` |  |
| `label` | 글 |  | `ReactNode` |  |
| `count` | 숫자 |  | `number` | 남은 수 — 이어 받기처럼 모르면 주지 않음 |
| `expanded` | true · false | false | `boolean` | 다 펼침 — onLess 와 함께 「접기」 |
| `onMore` (필수) |  |  | `() => void` | 더 보기 — 서버에서 다음 묶음을 받거나(이어 받기) 이미 받은 줄을 더 그림(펼치기) |
| `onLess` |  |  | `() => void` | 주면 펼친 뒤(expanded) 「접기」 — 받은 줄을 다 펼친 목록 |

쓸 때:

- 서버에서 다음 묶음을 이어 받는 목록(내역 · 기록)
- 긴 목록을 처음엔 몇 줄만 보이고 펼칠 때

쓰지 않을 때:

- 페이지 번호로 옮겨 다니는 표 — Pagination
- 글 한 덩이 펼치기 — Truncate · Collapse

규칙:

- 목록 아래 가운데 한 줄 — 리스트 카드 · 패널 밖 아래는 outline md(리스트 카드 안에 넣지 않음), 표 안 끝 줄은 ghost sm.
- 남은 수를 알면 「12건 더 보기」(count · unit), 모르면 「더 보기」. 받는 동안은 loading(누름 막음).
- 더 볼 것이 없으면 그리지 않는다. 다 펼친 목록을 다시 줄일 수 있으면 onLess 로 「접기」.

#### ViewSwitch

같은 자리에서 바뀌는 보기(탭 내용 · 날짜 · 화면 사이) — 꼴 셋(옆 넘김 · 밀어 넣기 · 옅게 바뀜) · 폰은 쓸어 넘김 · 높이는 넘기며 같이.

```jsx
const order = ["sent", "reserved"];

<ViewSwitch
  value={value}
  order={order}
  onChange={onChange}
  label="내역"
>
  <List
    variant="card"
  >
    <ListItem
      title="주간 회의 안내"
      subtitle="11.20 09:00 · 32명"
    />
    <ListItem
      title="보안 점검 일정"
      subtitle="11.19 14:00 · 120명"
    />
    <ListItem
      title="사내 행사 안내"
      subtitle="11.18 10:30 · 450명"
    />
    <ListItem
      title="시스템 점검 안내"
      subtitle="11.17 18:00 · 450명"
    />
    <ListItem
      title="교육 신청 안내"
      subtitle="11.15 09:30 · 85명"
    />
    <ListItem
      title="연말 정산 안내"
      subtitle="11.14 11:00 · 450명"
    />
  </List>
</ViewSwitch>
```

| props | 값 | 기본값 | 타입 | 뜻 |
|---|---|---|---|---|
| `motion` | slide · push · fade | slide | `"slide" \| "push" \| "fade"` | slide = 같은 층 차례(밑줄 탭 · 날짜) — 붙어서 옆으로 · push = 화면 넘어감(목록 → 상세) — 덮으며 들어오고 돌아오면 빠짐 · fade = 같은 자리 바꿈(세그먼트) — 옅어졌다 나타남 |
| `swipe` | true · false | true | `boolean` | 폰(터치)에서 쓸어 넘김 — PC 는 늘 쓸기 없음 · push 는 돌아오기 쪽만 · fade 는 쓸기 없음 |
| `value` (필수) |  |  | `V` | 지금 보기 — 바뀌면(탭 누름 · 버튼 · 쓸기 어느 쪽이든) 방향을 따라 전환 |
| `order` |  |  | `readonly V[]` | 차례가 정해진 보기(탭 · TabBar 화면) — 방향 · 앞 · 다음이 이 차례 |
| `onChange` |  |  | `(value: V) => void` | order 와 함께 — 쓸어 넘길 때 다음 값 |
| `onPrev` |  |  | `() => void` | 끝없는 차례(날짜 · 주) — order 대신. 없는 쪽은 끝(조금만 끌림) |
| `onNext` |  |  | `() => void` |  |
| `depth` |  |  | `number \| null` | 계층 깊이(조직도처럼 단으로 오가는 보기) — 주면 order · 값 비교 대신 깊이로 방향: 커지면 새 보기가 오른쪽에서 · 작아지면 왼쪽에서 · 같거나 null 이면 옅게 |
| `heightMotion` |  |  | `"auto" \| "smooth" \| "instant"` | 높이 바뀜 — auto(기본) 놓인 곳을 보고 가름: 카드 · 리스트 카드 · 모달 · 시트 · 드로어 · 팝오버처럼 아래 끝이 보이는 틀 안이면 틀 높이가 넘기며 같이 늘고 줆(smooth) · 화면 · 페이지 본문(PageShell 본문 · 틀 없음 — 폰 화면 · 탭으로 바꾸는 쪽 · 날짜 넘김 본문)이면 높이는 바로 바뀌고 넘김 · 옅어짐만 움직임(instant) · smooth · instant 로 덮음 |
| `label` |  |  | `string` | 보기 이름 — 주면 role="tabpanel"(aria-labelledby 로 탭과 묶어도 같음) |
| `children` |  |  | `ReactNode` |  |

쓸 때:

- 탭 내용 · 날짜 · 주 · 화면 사이를 같은 자리에서 바꿀 때
- 시트 · 창 · 패널 안에서 목록 → 상세 · 단계로 들어갔다 돌아올 때(push)

쓰지 않을 때:

- 사진 넘김 — Gallery
- 펼치고 접는 칸 — Collapse

규칙:

- 값만 넘기면 움직임은 컴포넌트가 맡는다 — 탭을 눌러도 · 쓸어도 · 버튼을 눌러도 같은 방향으로 들어온다.
- 꼴은 셋 — slide(기본 · 밑줄 탭 · 날짜 · 주 · TabBar 화면 · --transition-sheet) · push(목록 → 상세 · 단계 · --transition-sheet) · fade(세그먼트 탭 · 보기 방식 · --transition-fast). 움직임은 STYLE 3.4.
- 높이는 넘기며 같이 바뀐다 · 스크롤 자리는 STYLE 3.4.
- 폰: 60px 넘게 또는 빠르게(0.5px/ms) 쓸면 넘긴다 — 놓은 자리에서 이어서. push 는 돌아오기 쪽만 · fade 는 쓸기 없음. iOS 왼쪽 끝 40px · 입력 · 표 · 코드 · 가로 밀림 칸에서 시작한 손짓 · 모달 · 시트가 떠 있을 때는 받지 않는다(STYLE 3.5).
- 손짓은 PageShell 본문 어디서나 받고, 움직이는 것은 ViewSwitch 안 내용뿐이다. 동작 줄이기면 바로(옅어짐 · 높이도 없음).
- 탭은 order 와 onChange, 날짜처럼 끝없는 차례는 onPrev · onNext. 같은 일을 하는 탭 · 버튼을 함께 둔다.
- 바뀌는 내용을 쌓을 때는 ViewSwitch 에 바로 className="ds-stack ds-stack--card" 를 준다 — 안에 묶음 div 를 또 두지 않는다.

#### ScrollArea

스크롤 칸 — 마우스 기기에서는 바를 숨기고 핸들만 내용 위에 겹쳐 그림(배치를 밀지 않음) · 터치는 기기 표시기. 가로 한 줄 띠는 핸들 없이 넘친 쪽 흐림.

```jsx
<ScrollArea>
  <ListItem
    title="알림 1"
    subtitle="11. 20. 10:05"
  />
  <ListItem
    title="알림 2"
    subtitle="11. 20. 10:05"
  />
  <ListItem
    title="알림 3"
    subtitle="11. 20. 10:05"
  />
  <ListItem
    title="알림 4"
    subtitle="11. 20. 10:05"
  />
  <ListItem
    title="알림 5"
    subtitle="11. 20. 10:05"
  />
  <ListItem
    title="알림 6"
    subtitle="11. 20. 10:05"
  />
  <ListItem
    title="알림 7"
    subtitle="11. 20. 10:05"
  />
  <ListItem
    title="알림 8"
    subtitle="11. 20. 10:05"
  />
  <ListItem
    title="알림 9"
    subtitle="11. 20. 10:05"
  />
  <ListItem
    title="알림 10"
    subtitle="11. 20. 10:05"
  />
  <ListItem
    title="알림 11"
    subtitle="11. 20. 10:05"
  />
  <ListItem
    title="알림 12"
    subtitle="11. 20. 10:05"
  />
  <ListItem
    title="알림 13"
    subtitle="11. 20. 10:05"
  />
  <ListItem
    title="알림 14"
    subtitle="11. 20. 10:05"
  />
  <ListItem
    title="알림 15"
    subtitle="11. 20. 10:05"
  />
  <ListItem
    title="알림 16"
    subtitle="11. 20. 10:05"
  />
  <ListItem
    title="알림 17"
    subtitle="11. 20. 10:05"
  />
  <ListItem
    title="알림 18"
    subtitle="11. 20. 10:05"
  />
  <ListItem
    title="알림 19"
    subtitle="11. 20. 10:05"
  />
  <ListItem
    title="알림 20"
    subtitle="11. 20. 10:05"
  />
  <ListItem
    title="알림 21"
    subtitle="11. 20. 10:05"
  />
  <ListItem
    title="알림 22"
    subtitle="11. 20. 10:05"
  />
  <ListItem
    title="알림 23"
    subtitle="11. 20. 10:05"
  />
  <ListItem
    title="알림 24"
    subtitle="11. 20. 10:05"
  />
</ScrollArea>
```

| props | 값 | 기본값 | 타입 | 뜻 |
|---|---|---|---|---|
| `axis` | y · x · both | y | `"y" \| "x" \| "both"` | y 세로 · x 가로 한 줄 · both 둘 다(표) |
| `bar` | true · false | true | `boolean` | false = 핸들 없이 바만 숨긴 칸(가로 띠 · 경로 칸) |
| `fade` | true · false | false | `boolean` | 넘친 쪽 가장자리 흐림(스크롤 칸 가장자리 표시 — 글 끝 처리 아님) |
| `align` | start · end | start | `"start" \| "end"` | end = 끝으로 맞춰 두기(경로 칸) · 끝에서 벗어나면 그 자리 |
| `top` |  |  | `number \| RefObject<HTMLElement \| null>` | 핸들 길 위 여백 — 칸 안에 고정된 헤더(sticky)가 있으면 그 요소(높이가 바뀌면 따라감) 또는 px |
| `viewportRef` |  |  | `Ref<HTMLDivElement>` | 보는 칸(스크롤하는 요소) — scrollTo · 스크롤 자리 저장 |
| `viewportClassName` |  |  | `string` | 보는 칸 class — 안쪽 여백 · 배치 |
| `viewportProps` |  |  | `HTMLAttributes<HTMLDivElement> & { style?: CSSProperties }` | 보는 칸 속성 — role · aria-label · tabIndex · onScroll · style |
| `children` |  |  | `ReactNode` |  |

쓸 때:

- 서비스가 만든 세로 스크롤 패널 · 목록
- 가로로 넘기는 한 줄(경로 · 칩 띠) — bar={false} fade

쓰지 않을 때:

- 문서 전체 스크롤 — 문서 그대로(DS 가 핸들을 붙임)

규칙:

- 크기(height · max-height · flex)는 감싸개(className · style)에, 안쪽 여백은 viewportClassName 에 준다(STYLE 9.6).
- 칸 안에 고정된 헤더가 있으면 top 에 그 요소를 넘긴다 — 핸들 길이 헤더 아래에서 시작.
- DS 몸통은 이미 이 칸이다(STYLE 9.6).

#### Truncate

한 줄 글 끝 처리 — 칸 폭을 넘으면 끝 「…」(fade 는 끝 흐림).

```jsx
<Truncate>
  2026_하반기_정기_점검_결과_보고서_최종_수정본_v3.pdf
</Truncate>
```

| props | 값 | 기본값 | 타입 | 뜻 |
|---|---|---|---|---|
| `mode` | ellipsis · fade | ellipsis | `"ellipsis" \| "fade"` |  |
| `children` | 글 |  | `ReactNode` |  |

쓸 때:

- 칸 폭이 정해진 한 줄 글

쓰지 않을 때:

- 여러 줄 본문 — 줄바꿈(data-wrap)

규칙:

- 서비스 글을 직접 감쌀 때 쓴다 — 컴포넌트 안 글의 줄 수는 컴포넌트가 정한다(STYLE 5.2).

<!-- 컴포넌트 참조 끝 -->

## 참고한 디자인 방식

구조와 비율만 참고하고, 값 · 이름 · 그림은 이 DS 가 정한다.

- 아이폰(iOS 설정 · 연락처) — 묶음 카드 꼴 목록 · 줄 사이 선의 자리와 주인 · 설명 든 줄이 더 높은 것 · 아바타 크기 · 스위치 줄
- 토스(TDS Mobile) — 폰 글자 단계 · 리스트 줄 여백 · 구역 사이 간격 · 버튼의 강한 것 · 약한 것 구분 · 다크 화면의 톤
- 구글 머티리얼 3 — 상태를 반투명 덮개로 얹는 방식 · 높은 줄의 위 맞춤 · 화면 전환의 세 갈래 · 목록의 글을 한 선에 맞추기 · 원을 네모보다 크게 그리는 아이콘 기준
- shadcn — 메뉴 · 팝오버 항목의 안쪽 둥근 면 · 위험 항목의 이름 · 카드와 양식의 간격
- GitHub Primer — 옅은 색 면을 라이트는 불투명 · 다크는 투명으로 두는 짜임 · 목록 항목의 안쪽 면과 끝까지 면 두 갈래
- 마이크로소프트 Fluent · 앤트 — 트리의 줄 높이와 들여쓰기 비율 · 메뉴 항목의 여백과 모서리 · 간격 세 단계
- IBM Carbon · 아틀라시안 · 어도비 Spectrum — 문서의 분류 이름 · 간격 단계의 쓰임 · 글을 담는 색 면은 불투명 · 긴 경로는 처음과 끝만 남기기
- Bjango(아이콘 시각 보정) — 원과 네모의 무게 맞추기 · 세모의 무게 중심
- VS Code — 지나온 위 단을 위에 붙여 보이기
- 웹 접근성 기준(WCAG 2.2) — 글자 대비 4.5 이상 · 포커스 표시 대비 3 이상 · 2px
