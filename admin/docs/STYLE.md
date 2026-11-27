# Academy Management Admin — 스타일 가이드

> 관리자 페이지(`admin/frontend/`)의 디자인 시스템과 CSS 작성 패턴이다.
> Workboard 디자인 시스템을 바탕으로, 관리자 페이지에서 쓰지 않는 부분(캘린더, 업무 보드, AI 기능, 일정 유형 색 등)을 빼고 어드민 전용 패턴(§16)을 더했다.
> 기능 명세는 `ADMIN.md`, 개발 규칙은 `AGENTS.md`를 본다.
>
> **구현과 다른 점 (2026-11-25 검토)**: 아래 항목은 이 문서와 현재 코드가 다르다. 코드를 문서에 맞출지, 문서를 코드에 맞출지는 ADMIN.md §15의 F 항목과 함께 정한다.
> - §2 "`.jsx`마다 `.css` 1:1": 페이지·탭·로그 패널 등 18개 `.jsx`에 짝이 되는 `.css`가 없다.
> - "색·크기·간격은 토큰만": 사이드바 40/32px, 표 40/48/64px, Chip 24/20px, Segmented 30px, EmptyState 208px 등 고정 px과 인라인 스타일(`SettingsPage.jsx` `fontSize: 12`)이 남아 있다. 로그 필터 입력 폭은 `.filter-bar__field`(FilterBar.css)로 옮겼다.
> - §11.10: 모바일 메뉴 항목은 `.mobile-nav__item`이 아니라 `.sidebar__nav-item`을 재사용한다. 브레드크럼은 모든 폭에서 보인다(§13의 "모바일은 페이지 이름"과 다름). (1024px 이상에서 Drawer 닫기와 닫기 버튼은 2026-11-25에 추가: `MobileNav.jsx`, `.mobile-nav__header`)
> - §11.11: RowMenu는 구현되지 않았다. `avatar-badge`에 `xl` 크기가 추가로 쓰인다(학원 상세 헤더).
> - §16.3~16.6: `.detail-tabs`, `.form-section`, `.secret-field__action`, `.key-reveal__copy`, `.key-reveal__notice`, `.slug-field__status` 오류 변형은 정의만 있고 쓰이지 않는다. §16.4의 API Key 접두사는 SecretField가 아니라 일반 `detail-list`로 표시된다.
> - §16.7: 막대 hover 설명은 Radix Tooltip이 아니라 브라우저 기본 `title` 속성이다.
> - §16.1 "필터는 URL과 동기화": `/academies`, `/logs`만 그렇다. 학원 상세의 로그 탭은 로컬 상태이고, `/logs`에서 탭을 바꾸면 필터가 초기화된다.

---

## 목차

1. [기술 스택](#1-기술-스택)
2. [파일 구조](#2-파일-구조)
3. [디자인 토큰](#3-디자인-토큰)
4. [색상 체계](#4-색상-체계)
5. [타이포그래피](#5-타이포그래피)
6. [간격(Spacing)](#6-간격spacing)
7. [Border Radius](#7-border-radius)
8. [그림자(Shadow)](#8-그림자shadow)
9. [트랜지션 & 애니메이션](#9-트랜지션--애니메이션)
10. [레이아웃](#10-레이아웃)
11. [컴포넌트 스타일 패턴](#11-컴포넌트-스타일-패턴)
12. [다크 모드](#12-다크-모드)
13. [반응형 디자인](#13-반응형-디자인)
14. [네이밍 규칙](#14-네이밍-규칙)
15. [색 사용 원칙](#15-색-사용-원칙)
16. [어드민 화면 패턴](#16-어드민-화면-패턴)

---

## 1. 기술 스택

| 항목 | 선택 |
| ---- | ---- |
| 프레임워크 | React 19 + Vite 8 |
| CSS 방식 | **순수 CSS** (CSS Modules / Tailwind 사용 안 함) |
| CSS 변수 | `:root` 커스텀 프로퍼티 (디자인 토큰) |
| UI 라이브러리 | Radix UI (Headless) — Dialog, Select, Popover, DropdownMenu(헤더 사용자 메뉴), Switch, Checkbox, Tabs. Tooltip은 `Tooltip.Provider`만 마운트되어 있다 |
| 유틸리티 | `clsx` (클래스 조합) |
| 아이콘 | `react-icons/hi2` (Heroicons v2) |
| 토스트 | `sonner` |

---

## 2. 파일 구조

```
src/
├── styles/
│   ├── tokens.css          # 디자인 토큰 (색상, 폰트, 간격, radius, shadow 등)
│   └── base.css            # 리셋 + 전역 스타일 + 공용 keyframes
├── App.css                 # 공용 헬퍼 클래스 (레이아웃은 components/layout/AppLayout.css)
├── components/
│   ├── ui/                 # 기본 UI 프리미티브 (Button, Input, Dialog, Select, Chip, Switch, Table, Tabs …)
│   │   ├── Button.jsx
│   │   └── Button.css      # 컴포넌트와 1:1 대응하는 CSS 파일
│   ├── common/             # 도메인 공통 컴포넌트 (Card, StatCard, EmptyState, FilterBar, Pagination …)
│   └── layout/             # 레이아웃 컴포넌트 (Sidebar, Header, MobileNav, PageLayout)
└── pages/                  # 페이지별 컴포넌트 + CSS
```

### 핵심 원칙

- **컴포넌트마다 CSS 1개**: 컴포넌트 파일(`.jsx`)마다 같은 이름의 `.css` 파일을 둔다.
- **import 방식**: 컴포넌트 파일 맨 위에서 `import "./Button.css"`로 직접 불러온다.
- **전역 토큰만 사용**: 컴포넌트 CSS는 `tokens.css`에 정의된 CSS 변수만 쓴다.
- **폼 요소에 font-size를 지정하지 않음**: 버튼, 입력창 같은 폼 요소는 바깥 요소의 글꼴을 물려받는다 (`base.css`에서 `font: inherit` 적용).

---

## 3. 디자인 토큰

모든 시각적 값은 `tokens.css`의 CSS 변수로 관리한다.

### 토큰 구성 (4계층)

```
1. System Color Palette   — 색 "재료" (--color-system-blue-500 등)
2. Semantic Color         — 화면에서 맡는 "역할" 색 (--color-action-primary, --color-error 등)
3. Shorthand Aliases      — 자주 쓰는 짧은 이름 (--primary-color, --surface 등)
4. 비색상 토큰            — 타이포, 간격, radius, shadow, transition, layout
```

### 컴포넌트 CSS 작성 규칙

- **가능하면 Semantic Color(역할 색)만 쓴다.**
  - `var(--color-action-primary)` O / `var(--color-system-blue-500)` 가급적 X
- System Palette를 직접 쓰는 경우는 상태 톤 뱃지처럼 Semantic Color로 표현할 수 없는 곳뿐이다.
- System Palette 단계 번호의 의미:
  - 25~100: 연한 배경
  - 200~300: 테두리
  - 400~600: 채움/아이콘
  - 700~900: 글자

---

## 4. 색상 체계

### 4.1 System Color Palette

#### Blue — 브랜드

| 토큰 | Light | Dark | 용도 |
| ---- | ----- | ---- | ---- |
| `--color-system-blue-25` | `#f7f9ff` | `#1d2230` | 가장 연한 배경 |
| `--color-system-blue-50` | `#edf3ff` | `#212840` | 연한 배경 |
| `--color-system-blue-100` | `#d6e2ff` | `#27314f` | 배경 |
| `--color-system-blue-200` | `#bbd0ff` | `#27396a` | 테두리 |
| `--color-system-blue-300` | `#84a7ff` | `#4a6fc4` | focus 링 |
| `--color-system-blue-500` | `#2384f5` | `#4d84ff` | 채움 (브랜드 메인) |
| `--color-system-blue-600` | `#0a65d2` | `#8bb0ff` | 글자 (링크·강조) |

#### Green — 활성·성공

| 토큰 | Light | Dark |
| ---- | ----- | ---- |
| `--color-system-green-50` | `#ecfdf3` | `#1b2b24` |
| `--color-system-green-100` | `#e7f9eb` | `#1f3128` |
| `--color-system-green-200` | `#a6f4c5` | `#2a4a3a` |
| `--color-system-green-400` | `#33c257` | `#3ccf7f` |
| `--color-system-green-500` | `#12b76a` | `#33c27a` |
| `--color-system-green-600` | `#039855` | `#52d495` |
| `--color-system-green-700` | `#067647` | `#6fe0a8` |

#### Yellow — 경고·점검

| 토큰 | Light | Dark |
| ---- | ----- | ---- |
| `--color-system-yellow-25` | `#fffaeb` | `#2b261b` |
| `--color-system-yellow-50` | `#fff8e1` | `#2e281a` |
| `--color-system-yellow-200` | `#fedf89` | `#51411c` |
| `--color-system-yellow-400` | `#f4b400` | `#f5c242` |
| `--color-system-yellow-500` | `#f79009` | `#f5a524` |
| `--color-system-yellow-600` | `#dc6803` | `#f7b14a` |
| `--color-system-yellow-700` | `#b54708` | `#f4b65c` |
| `--color-system-yellow-750` | `#a15c07` | `#e9b562` |
| `--color-system-yellow-800` | `#93370d` | `#f2c47e` |
| `--color-system-yellow-900` | `#7a2e0e` | `#f6d39d` |

#### Red — 오류·위험

| 토큰 | Light | Dark |
| ---- | ----- | ---- |
| `--color-system-red-25` | `#fffbfa` | `#2a2022` |
| `--color-system-red-50` | `#fef3f2` | `#322124` |
| `--color-system-red-100` | `#fee4e2` | `#432a2c` |
| `--color-system-red-200` | `#fecdca` | `#5b3235` |
| `--color-system-red-500` | `#f04438` | `#f0544c` |
| `--color-system-red-600` | `#d92d20` | `#ff7b73` |
| `--color-system-red-700` | `#b42318` | `#ff9a94` |

#### Purple / Pink / Orange / Teal — 보조 구분 (상태 톤 전용)

| 토큰 | Light | Dark |
| ---- | ----- | ---- |
| `--color-system-purple-50` | `#f4f3ff` | `#26233a` |
| `--color-system-purple-100` | `#e7e7fe` | `#2f2a4e` |
| `--color-system-purple-500` | `#b8b6fc` | `#6d63c9` |
| `--color-system-purple-600` | `#7f56d9` | `#a990f2` |
| `--color-system-purple-700` | `#6941c6` | `#bea9f7` |
| `--color-system-pink-50` | `#fdf2fa` | `#33222e` |
| `--color-system-pink-700` | `#c11574` | `#f082c4` |
| `--color-system-orange-25` | `#fff5f2` | `#30241c` |
| `--color-system-orange-600` | `#d95c36` | `#f39069` |
| `--color-system-teal-50` | `#effbf9` | `#1b2e2d` |
| `--color-system-teal-500` | `#14b8a6` | `#2dd4bf` |
| `--color-system-teal-700` | `#0f766e` | `#5eead4` |

#### Gray — 범용 (배경, 테두리, 글자)

| 토큰 | Light | Dark | 역할 |
| ---- | ----- | ---- | ---- |
| `--color-system-gray-25` | `#fcfcfd` | `#202125` | 가장 연한 배경 |
| `--color-system-gray-50` | `#f8f9fb` | `#232428` | 연한 배경 |
| `--color-system-gray-75` | `#f5f6f8` | `#1a1b1e` | 페이지 배경 (다크) |
| `--color-system-gray-100` | `#f2f4f7` | `#2a2b30` | muted 배경 |
| `--color-system-gray-200` | `#eef0f3` | `#313238` | 기본 테두리 |
| `--color-system-gray-300` | `#e4e7ec` | `#3b3c43` | 강한 테두리 |
| `--color-system-gray-400` | `#d0d5dd` | `#4d4e56` | 비활성 |
| `--color-system-gray-500` | `#98a2b3` | `#787a84` | 보조 텍스트 |
| `--color-system-gray-600` | `#667085` | `#9fa1ab` | 세컨더리 텍스트 |
| `--color-system-gray-700` | `#475467` | `#b8bac2` | 강조 보조 텍스트 |
| `--color-system-gray-800` | `#344054` | `#cfd0d6` | 진한 보조 텍스트 |
| `--color-system-gray-900` | `#111827` | `#dcdde2` | 본문 텍스트 |

#### 고정 색 (테마 무관)

| 토큰 | 값 |
| ---- | -- |
| `--color-system-white` | `#ffffff` |
| `--color-system-black` | `#000000` |

### 4.2 Semantic Color

#### Action — 대표 동작

| 토큰 | Light | Dark | 용도 |
| ---- | ----- | ---- | ---- |
| `--color-action-primary` | `#2384f5` (blue-500) | `#3d76f5` | 대표 버튼 채움 |
| `--color-action-primary-hover` | `#0a65d2` (blue-600) | `#5a8cff` | 대표 버튼 hover |
| `--color-action-primary-light` | `#edf3ff` (blue-50) | blue-50 | 연한 파랑 배경 |
| `--color-action-primary-strong` | `#0a65d2` (blue-600) | blue-600 | 파란 글자 (링크·강조) |

#### Secondary — 보조 버튼 (무채색)

| 토큰 | Light | Dark | 용도 |
| ---- | ----- | ---- | ---- |
| `--color-action-secondary` | `#f2f4f7` (gray-100) | gray-100 | 보조 버튼 배경 |
| `--color-action-secondary-hover` | `#eef0f3` (gray-200) | gray-200 | 보조 버튼 hover |
| `--color-action-secondary-text` | `#111827` (gray-900) | gray-900 | 보조 버튼 글자 |

#### Interaction — 무채색 상호작용

| 토큰 | Light | Dark | 용도 |
| ---- | ----- | ---- | ---- |
| `--color-surface-hover` | `#f2f4f7` (gray-100) | `#2a2b30` | 목록·버튼 hover |
| `--color-surface-pressed` | `#eef0f3` (gray-200) | `#32333a` | 누름 상태 |
| `--color-selected-bg` | `#111827` (gray-900) | `#dcdde2` | 선택된 필터/토글 |
| `--color-selected-text` | `#ffffff` (white) | `#17181b` | 선택된 항목 글자 |
| `--color-nav-active-bg` | `#f2f4f7` (gray-100) | `#2a2b30` | 사이드바 현재 메뉴 |
| `--color-nav-active-text` | `#111827` (gray-900) | `#e8e9ec` | 현재 메뉴 글자 |
| `--color-nav-active-icon` | `#2384f5` (blue-500) | `#7ea6ff` | 현재 메뉴 아이콘 |

#### Status

| 토큰 | Light | Dark | 용도 |
| ---- | ----- | ---- | ---- |
| `--color-success` | `#067647` (green-700) | green-700 | 활성·성공 |
| `--color-success-light` | `#ecfdf3` (green-50) | green-50 | 성공 배경 |
| `--color-success-border` | `#a6f4c5` (green-200) | green-200 | 성공 테두리 |
| `--color-warning` | `#b54708` (yellow-700) | yellow-700 | 경고 |
| `--color-warning-strong` | `#93370d` (yellow-800) | yellow-800 | 강한 경고 |
| `--color-warning-light` | `#fffaeb` (yellow-25) | yellow-25 | 경고 배경 |
| `--color-warning-border` | `#fedf89` (yellow-200) | yellow-200 | 경고 테두리 |
| `--color-error` | `#d92d20` (red-600) | red-600 | 오류 |
| `--color-error-strong` | `#b42318` (red-700) | red-700 | 강한 오류 |
| `--color-error-light` | `#fef3f2` (red-50) | red-50 | 오류 배경 |
| `--color-error-soft` | `#fffbfa` (red-25) | red-25 | 오류 연한 배경 |
| `--color-error-border` | `#fecdca` (red-200) | red-200 | 오류 테두리 |
| `--color-destructive` | `#f04438` (red-500) | `#e5484d` | 위험 동작 버튼 (비활성화, 키 재발급) |
| `--color-info` | `#0a65d2` (blue-600) | blue-600 | 정보 |
| `--color-info-light` | `#edf3ff` (blue-50) | blue-50 | 정보 배경 |
| `--color-info-border` | `#bbd0ff` (blue-200) | blue-200 | 정보 테두리 |

#### Data — 통계·날짜 표시

| 토큰 | Light | Dark | 용도 |
| ---- | ----- | ---- | ---- |
| `--color-progress` | `#2384f5` (blue-500) | `#4d84ff` | 통계 막대 채움 |
| `--color-progress-track` | `#eef0f3` (gray-200) | `#34353c` | 통계 막대 트랙 |
| `--color-today` | `#2384f5` (blue-500) | `#4d84ff` | 날짜 선택기의 오늘 표시 |

#### Avatar — 이니셜 원 (헤더 사용자 메뉴)

| 토큰 | Light | Dark |
| ---- | ----- | ---- |
| `--color-avatar-bg` | `#eef0f3` (gray-200) | `#34353c` |
| `--color-avatar-text` | `#344054` (gray-800) | `#d6d8de` |
| `--color-avatar-ring` | `var(--color-bg-primary)` | `var(--color-bg-primary)` |

#### Text

| 토큰 | Light | Dark | 용도 |
| ---- | ----- | ---- | ---- |
| `--color-text-primary` | `#111827` (gray-900) | `#dcdde2` | 본문 |
| `--color-text-secondary` | `#667085` (gray-600) | `#a0a2ac` | 보조 설명 |
| `--color-text-tertiary` | `#98a2b3` (gray-500) | `#787a84` | 플레이스홀더·비활성 |
| `--color-text-strong-muted` | `#344054` (gray-800) | `#cfd0d6` | 강조 보조 |
| `--color-text-disabled` | `#d0d5dd` (gray-400) | `#55565e` | 비활성 |
| `--color-text-inverse` | `#ffffff` (white) | — | 색 채움 위의 흰 글자 |
| `--color-text-link` | `#0a65d2` (blue-600) | `#8bb0ff` | 링크 |

#### Background

| 토큰 | Light | Dark | 용도 |
| ---- | ----- | ---- | ---- |
| `--color-bg-primary` | `#ffffff` (white) | `#212226` | 카드·패널 표면 |
| `--color-bg-secondary` | `#f5f6f8` (gray-75) | `#1a1b1e` | 페이지 배경 |
| `--color-bg-tertiary` | `#f2f4f7` (gray-100) | `#2b2c32` | muted 영역 |
| `--color-bg-subtle` | `#f8f9fb` (gray-50) | `#25262b` | 표 헤더 |
| `--color-bg-faint` | `#fcfcfd` (gray-25) | `#1e1f23` | 폼 섹션·패널 하단 |
| `--color-bg-elevated` | `#ffffff` (white) | `#292a2f` | 팝오버·다이얼로그 |
| `--color-bg-input` | `#ffffff` (white) | `#1c1d20` | 입력창 배경 |
| `--color-bg-overlay` | `rgba(15,17,21,0.45)` | `rgba(0,0,0,0.6)` | 모달 뒤 어둡게 |

#### Border

| 토큰 | Light | Dark | 용도 |
| ---- | ----- | ---- | ---- |
| `--color-border` | `#eef0f3` (gray-200) | `#303137` | 기본 테두리 |
| `--color-border-light` | `#eef0f3` (gray-200) | `#2a2b30` | 연한 테두리 |
| `--color-border-strong` | `#e4e7ec` (gray-300) | `#3d3e46` | 입력창 |
| `--color-border-focus` | `#84a7ff` (blue-300) | `#4a6fc4` | focus 링 색 |

### 4.3 Status Tone (상태 뱃지)

상태 뱃지는 "연한 배경 + 진한 글자"로 만들어 메인 버튼보다 약하게 보이게 한다.

```css
/* 각 톤(gray, blue, amber, green, red, purple, pink, teal)마다 변수 3개 */
--status-{톤}-bg    /* 연한 배경 */
--status-{톤}-fg    /* 진한 글자 */
--status-{톤}-dot   /* 점/강조선 */

/* 컴포넌트에서는 클래스로 톤을 바꾼다 */
.status-tone--blue { --tone-bg: var(--status-blue-bg); --tone-fg: ...; --tone-dot: ...; }
```

#### 도메인 값 → 톤 매핑

| 도메인 | 값 | 톤 | 라벨 |
| ------ | -- | -- | ---- |
| 학원/지점 상태 | `active` | green | 활성 |
| 학원/지점 상태 | `inactive` | gray | 비활성 |
| 접속 유형 | `login` | blue | 로그인 |
| 접속 유형 | `logout` | gray | 로그아웃 |
| 점검 모드 | 켜짐 | amber | 점검 중 |
| API Key | 발급됨 / 없음 | teal / gray | 발급됨 / 미발급 |

매핑은 `utils/constants.js` 한 곳에서 관리하고, 컴포넌트는 톤 이름만 받는다.

### 4.4 Gradient

```css
--gradient-primary       /* 파랑 → 진파랑 */
--gradient-primary-hover
--gradient-primary-soft  /* 연파랑 */
--gradient-hero          /* 로그인 화면 배경 */
```

---

## 5. 타이포그래피

### 폰트 패밀리

```css
--font-family:
  "Pretendard Variable", Pretendard, "Noto Sans KR", "Apple SD Gothic Neo",
  -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif;
--font-family-mono:
  ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;   /* API Key, IP, slug */
```

### 글자 크기 스케일

중간 값(11px, 13px 등)은 만들지 않는다. 더 작은 단계가 필요하면 맨 앞에 3xs를 추가한다.

| 토큰 | 값 | 용도 예시 |
| ---- | -- | --------- |
| `--font-size-2xs` | 10px | 통계 막대 축 라벨 |
| `--font-size-xs` | 12px | 뱃지, 보조 설명, 표 헤더 |
| `--font-size-sm` | 14px | 본문, 목록, 입력창 |
| `--font-size-md` | 16px | 기본, 사이드바 제품명 |
| `--font-size-lg` | 18px | 다이얼로그 제목, 섹션 제목 |
| `--font-size-xl` | 20px | 상세 시트 제목 |
| `--font-size-2xl` | 24px | 페이지 제목 (모바일) |
| `--font-size-3xl` | 30px | 페이지 제목 (데스크톱) |
| `--font-size-4xl` | 36px | 통계 카드 큰 수치 |

### 글자 굵기

| 토큰 | 값 | 용도 |
| ---- | -- | ---- |
| `--font-weight-regular` | 400 | 본문, 입력값 |
| `--font-weight-medium` | 500 | 버튼, 표 헤더, 메뉴 항목 |
| `--font-weight-semibold` | 600 | 폼 라벨, 선택 상태, 뱃지 |
| `--font-weight-bold` | 700 | 카드 제목, 섹션 제목, 수치 |
| `--font-weight-extrabold` | 800 | 페이지 제목 |

### 줄 높이

```css
--line-height-tight: 1.1;    /* 큰 제목 */
--line-height-normal: 1.3;
--line-height-relaxed: 1.6;  /* 본문 */
--line-height-xs: 16px;
--line-height-sm: 20px;      /* 14px 글자에 주로 사용 */
--line-height-base: 24px;
--line-height-lg: 28px;
--line-height-2xl: 32px;
```

### 자간

```css
--letter-spacing-tight: -0.02em;     /* 제목 */
--letter-spacing-body: -0.01em;      /* 본문 (body 전역 적용) */
--letter-spacing-display: -0.035em;  /* 페이지 제목 */
--letter-spacing-wide: 0.14em;       /* 드물게 사용 */
```

---

## 6. 간격(Spacing)

4xs~5xl까지 한 줄로 이어지는 스케일이다. 복합 이름(xs-sm 등)은 쓰지 않는다.

| 토큰 | 값 | 용도 예시 |
| ---- | -- | --------- |
| `--spacing-4xs` | 2px | 세그먼트 패딩, 미세 간격 |
| `--spacing-3xs` | 4px | 칩 패딩, 아이콘과 텍스트 간격 |
| `--spacing-2xs` | 6px | 폼 필드 label-input 간격 |
| `--spacing-xs` | 8px | 버튼 내부 gap, 목록 아이템 간격 |
| `--spacing-sm` | 12px | 카드 내부 섹션 간격 |
| `--spacing-md` | 16px | 카드 패딩, 폼 필드 간격 |
| `--spacing-lg` | 20px | 페이지 패딩(모바일), 섹션 간격 |
| `--spacing-xl` | 24px | 다이얼로그 패딩, 페이지 패딩 |
| `--spacing-2xl` | 32px | 데스크톱 본문 패딩 |
| `--spacing-3xl` | 40px | 빈 상태 패딩 |
| `--spacing-4xl` | 48px | 큰 섹션 간격 |
| `--spacing-5xl` | 64px | 페이지 하단 여백 |

---

## 7. Border Radius

| 토큰 | 값 | 용도 |
| ---- | -- | ---- |
| `--radius-sm` | 4px | 체크박스, 통계 막대 |
| `--radius-md` | 8px | 버튼, 입력창, 칩, 툴팁 |
| `--radius-lg` | 10px | 사이드바 메뉴, 폼 스위치 행 |
| `--radius-xl` | 14px | 카드, 다이얼로그, 팝오버 |
| `--radius-2xl` | 16px | 로그인 카드 |
| `--radius-full` | 9999px | 아바타, 스위치, 필 뱃지 |

---

## 8. 그림자(Shadow)

```css
--shadow-xs             /* 입력창, 체크박스 기본 */
--shadow-sm             /* 작은 요소 hover */
--shadow-md             /* 중간 떠오름 */
--shadow-lg             /* 패널 */
--shadow-xl             /* 시트, 다이얼로그, 모바일 Drawer */
--shadow-card           /* 카드 기본 (거의 보이지 않는 미세한 그림자) */
--shadow-card-hover     /* 카드 hover */
--shadow-float          /* 팝오버, 드롭다운 (큰 그림자 + 옅은 테두리) */
--shadow-primary        /* 파란 버튼 전용 그림자 */
--shadow-focus-ring     /* focus-visible 링 */
```

### 다크 모드 그림자

어두운 배경에서는 그림자 대신 **테두리와 표면 밝기 차이**로 층을 구분한다. 그림자는 진하게만 남겨 둔다.

---

## 9. 트랜지션 & 애니메이션

### 트랜지션

```css
--transition-fast:    150ms cubic-bezier(0.4, 0, 0.2, 1);   /* 버튼 hover, 색 변화 */
--transition-normal:  250ms ease;                            /* 일반 전환 */
--transition-smooth:  300ms cubic-bezier(0.4, 0, 0.2, 1);   /* 사이드바 폭, Drawer */
--transition-spring:  400ms cubic-bezier(0.34, 1.56, 0.64, 1); /* 탄성 효과 */
```

### 공용 키프레임

```css
@keyframes spin       /* 로딩 스피너: rotate 360deg */
@keyframes fade-in    /* 오버레이, 팝오버 등장 */
@keyframes fade-out   /* 오버레이 사라짐 */
@keyframes shimmer    /* 스켈레톤 로딩 */
```

### 컴포넌트별 애니메이션

| 컴포넌트 | 등장 | 사라짐 | 시간 |
| -------- | ---- | ------ | ---- |
| Dialog | scale(0.95) → 1 + fade | 역방향 | 200ms ease |
| Sheet / Drawer | translateX(100% / -100%) → 0 | 역방향 | 300ms ease-in-out |
| Popover | translateY(-4px) scale(0.98) → 1 + fade | - | 140ms cubic-bezier |
| Select | scale(0.95) → 1 + fade | - | 150ms ease |
| Overlay | fade-in / fade-out | | 150ms ease |

### 접근성: `prefers-reduced-motion`

스피너, 스켈레톤처럼 계속 움직이는 애니메이션은 `@media (prefers-reduced-motion: reduce)`일 때 끄거나 최소화한다.

---

## 10. 레이아웃

### 전체 구조

```
┌─────────────────────────────────────────┐
│  Sidebar (248px / 68px)  │  Main        │
│  · sticky, 100vh         │  · Header    │
│  · 접힘/펼침             │  · Content   │
│                          │    (max 1760px)│
└─────────────────────────────────────────┘
```

```css
--header-height: 64px;
--sidebar-width: 248px;
--sidebar-collapsed-width: 68px;
--layout-content-max: 1760px;
--layout-form-max: 880px;      /* 등록/수정 폼, 설정 페이지 */
```

### Grid 레이아웃

```css
/* 데스크톱: 사이드바 + 본문 2열 그리드 */
@media (min-width: 1024px) {
  .app__layout {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr);
  }
}
```

### 본문 콘텐츠 영역

- 본문은 화면이 넓어지면 함께 늘어나다가 `--layout-content-max`(1760px)에서 멈추고 가운데 정렬한다.
- 패딩은 화면 크기에 따라 커진다: `md(16px)` → `xl(24px)` → `2xl(32px)`.
- 폼 중심 페이지(학원 등록, 설정, 계정)는 `--layout-form-max`(880px)까지만 넓어진다.

### 인증 레이아웃 (로그인 / 비밀번호 찾기 / 재설정)

- 사이드바와 헤더 없이 화면 가운데에 카드 하나를 둔다 (최대 너비 400px, `radius-2xl`, 배경 `--gradient-hero`).

### Z-index 계층

```css
--z-sticky: 20;    /* 페이지 안 고정 막대 (필터바) */
--z-sidebar: 30;
--z-header: 40;
--z-floating: 40;
--z-overlay: 50;   /* Dialog, Sheet, Drawer */
--z-popover: 60;   /* Popover, Tooltip, Select */
```

### 글래스 효과 (헤더)

```css
--blur-header: 8px;
background: color-mix(in srgb, var(--color-bg-secondary) 88%, transparent);
backdrop-filter: blur(var(--blur-header));
```

---

## 11. 컴포넌트 스타일 패턴

### 11.1 Button

```
.btn                          — 기본 (inline-flex, gap, radius-md, transition-fast)
.btn--{variant}               — default | outline | secondary | ghost | destructive | link
.btn--size-{size}             — default(36px) | xs(24px) | sm(32px) | lg(40px) | icon | icon-xs | icon-sm | icon-lg
.btn[aria-pressed="true"]     — 토글 선택 상태 (무채색 진한 채움)
.btn[data-loading]            — 스피너 표시, 클릭 막음
```

#### 색 사용 규칙

- `default`(파랑 채움): **화면당 가장 중요한 동작 1개**에만 쓴다 (예: 목록의 "학원 등록", 폼의 "저장")
- `destructive`: 되돌리기 어려운 동작에만 쓴다 (학원 비활성화, API Key 재발급). 누르면 반드시 확인 다이얼로그를 띄운다.
- 토글 선택 상태: 파란색이 아니라 **무채색 진한 배경**(selected-bg)을 쓴다.
- hover: **무채색**(surface-hover)을 쓴다.

#### 글자 크기

- 버튼에는 font-size를 지정하지 않는다.
- 바깥 요소의 글꼴을 물려받는다 (`base.css`에서 `button { font: inherit }`).
- 아이콘이 들어 있으면 `:has(> svg)`로 패딩을 자동 조정한다.

### 11.2 Input

```
.input                        — 기본 (36px 높이, border-strong, radius-md)
.input[aria-invalid="true"]   — error 테두리 + error 색 보조 문구
.textarea                     — 여러 줄 (field-sizing: content, min-height 64px)
.icon-input                   — 왼쪽 아이콘 입력창 (목록 검색)
.input--filled                — 회색 배경 검색창 (border 투명, bg-tertiary)
.input--mono                  — 고정폭 글꼴 (slug, 사업자번호)
```

### 11.3 Dialog (Modal)

```
.dialog-overlay               — 고정 배경 (overlay 색 + fade 애니메이션)
.dialog                       — 화면 가운데 고정 (grid, gap-md, padding-xl, radius-xl)
.dialog--md / --lg / --2xl    — 최대 너비 (448 / 512 / 672px)
.dialog__header               — 제목·설명 (가운데 정렬, sm 이상에서 왼쪽 정렬)
.dialog__footer               — 버튼 영역 (모바일: column-reverse, sm 이상: row)
```

#### 폼 레이아웃

```
.form-grid        — 폼 그리드 (모바일 1열, sm 이상 2열)
.form-grid__full  — 2열 그리드에서 한 줄 전체 차지 (주소, 노트)
.form-stack       — 세로 폼 (gap: 16px)
.form-field       — 라벨 + 입력 (grid, gap: 6px, semibold 라벨)
.form-field__required — 라벨 뒤 필수 표시 (* error 색)
.form-field__hint — xs, secondary (입력 규칙 안내)
.form-field__error — xs, error
.form-switch      — 스위치 행 (border, radius-lg, bg-faint)
.form-check       — 체크박스 행
```

### 11.4 Card

```
.card             — 기본 (border, radius-xl, bg-primary)
.card--clip       — overflow: hidden
.card--padded     — padding: md
.card__header     — 제목 영역 (flex, border-bottom)
.card__title      — bold
.card__description — xs, secondary
.card__footer     — 버튼 영역 (border-top, bg-faint, 오른쪽 정렬)
```

### 11.5 Chip (상태 라벨)

```
.chip             — 기본 (radius-md, semibold)
.chip--md / --sm  — 크기
.chip--outline    — 투명 배경 + 색 테두리
.chip--soft       — 연한 배경
.chip--dot        — 왼쪽에 상태 점 표시
.chip--tone-{톤}  — gray | blue | amber | green | red | purple | pink | teal (§4.3)
```

**CSS 변수 위임 패턴**: 톤 클래스가 `--chip-border`, `--chip-text`, `--chip-soft-bg` 같은 CSS 변수를 정의하고, variant 클래스(`.chip--outline`, `.chip--soft`)가 그 변수를 가져다 쓴다.

### 11.6 Sheet (사이드 패널)

로그 상세(User-Agent 전체 보기 등)나 지점 등록/수정에 쓴다.

```
.sheet            — 오른쪽 고정 (flex column, 75% 너비)
.sheet--md        — 최대 448px
.sheet--4xl       — 최대 896px
.sheet__header    — 제목 영역
.sheet__body      — 스크롤 영역
.sheet__footer    — 버튼 영역 (하단 고정)
.sheet__close     — 닫기 버튼 (absolute, 투명도 전환)
```

### 11.7 Table

```
.table-container  — 가로 스크롤
.table            — 기본 (width 100%, font-size-sm)
.table__row       — border-bottom + hover 배경
.table__row--link — 행 전체 클릭 가능 (cursor: pointer). 키보드로도 연다: `tabIndex=0`, Enter·Space, `:focus-visible`에 포커스 테두리(`--color-border-focus`)
.table__head      — 40px 높이, medium 굵기, bg-subtle
.table__cell--num — 오른쪽 정렬, tabular-nums
.table__cell--mono — 고정폭 글꼴 (IP, slug)
.table__cell--truncate — 한 줄 말줄임 (max-width 지정, title 속성으로 전체 내용 제공)
.table--tall      — 행 높이 64px (앰블럼 썸네일이 있는 학원 목록)
```

### 11.8 Select (드롭다운)

```
.select-trigger           — 기본 (fit-content, border-strong)
.select-trigger--full     — 너비 100%
.select-content           — 펼쳐진 목록 (bg-elevated, shadow-float)
.select-item              — 항목 (hover: surface-hover)
```

### 11.9 기타 UI 프리미티브

| 컴포넌트 | 특징 |
| -------- | ---- |
| Popover | radius-xl, bg-elevated, shadow-float, 꼬리(arrow) 포함 |
| Tooltip | 테마 반대 톤 (selected-bg 배경 + selected-text 글자) |
| Checkbox | 16x16, 체크하면 selected-bg 배경 |
| Switch | 36x20, pill 형태, 켜면 action-primary 배경 (점검 모드, 상태 토글) |
| Segmented / Tabs | 버튼 묶음, bg-tertiary 트랙, 선택 시 bg-primary + shadow-xs |
| Skeleton | bg-tertiary + shimmer, radius-md |
| Spinner | 16px / 20px, currentColor, spin |

### 11.10 레이아웃 컴포넌트

#### Sidebar

```
.sidebar                       — 데스크톱만(1024px 이상), width 전환 애니메이션
.sidebar--collapsed            — 68px 너비
.sidebar__brand                — 제품명 (md, bold)
.sidebar__nav-item             — 40px 높이, radius-lg, medium
.sidebar__nav-item--active     — 무채색 배경, 아이콘만 파란색
```

메뉴: 학원(`HiOutlineBuildingOffice2`) · 로그(`HiOutlineChartBar`) · 설정(`HiOutlineCog6Tooth`)

#### Header

```
.app-header                    — sticky, 64px, 반투명 배경 + backdrop-filter
.app-header__menu-button       — 모바일 전용 Drawer 열기 버튼 (1024px 미만)
.app-header__breadcrumb        — 데스크톱에서만 표시
.app-header__user              — 아바타 + 드롭다운 (계정 · 테마 · 로그아웃)
```

#### MobileNav (Drawer)

```
.mobile-nav                    — 왼쪽에서 밀려 나옴, 최대 280px, shadow-xl
.mobile-nav__item              — sidebar__nav-item과 같은 스타일
```

#### PageLayout

```
.page                          — flex column, gap-xs, 하단 64px 패딩
.page-header                   — 모바일: column, sm 이상: row(space-between)
.page-header__title            — 2xl → sm 이상에서 3xl, extrabold, display 자간
.page-header__description      — sm, secondary
.page-header__actions .btn     — radius-xl (페이지 액션 버튼은 모서리를 더 둥글게)
```

### 11.11 공통 패턴

#### 빈 상태

```
.empty-panel      — dashed border, grid center, min-height 208px
.empty-text       — center, sm, secondary
.table__empty-cell — center, secondary, padding-3xl
```

#### 주의 배너

```
.attention-banner            — error 테두리 + 연한 빨강 배경, semibold
.attention-banner--warning   — warning 톤 (점검 모드 켜짐 안내, 헤더 바로 아래에 표시)
```

#### Avatar

```
.avatar           — 32px 원, border(ring), 이니셜 텍스트
.avatar-badge     — 학원 앰블럼 썸네일 sm(32px) / lg(44px), 이미지가 없으면 학원명 첫 글자
```

#### StatCard (지표 카드)

```
.stat-grid        — 반응형 그리드 (sm: 2열, xl: 4열)
.stat-card        — border, radius-xl, bg-primary
.stat-card__label — xs, secondary
.stat-card__value — 2xl~4xl, bold, tabular-nums
.stat-card__value--danger/warning/success — 상태별 수치 색
```

#### RowMenu (컨텍스트 메뉴)

```
.row-menu__trigger           — 28x28, 평소에는 숨기고 부모 hover 시 표시 (터치 기기는 항상 표시)
.row-menu                    — popover 기반, 168px 너비
.row-menu__item--danger      — error 색
```

---

## 12. 다크 모드

### 적용 방식

```html
<html data-theme="dark">
```

- `index.html`의 스크립트가 저장된 설정(라이트/다크/시스템, `localStorage.theme`)을 읽어 첫 화면을 그리기 전에 적용한다.
- 테마는 헤더의 사용자 메뉴에서 바꾼다.
- `tokens.css`에서 `:root[data-theme="dark"]` 셀렉터로 팔레트 전체를 다시 정의한다.

### 다크 모드 색상 전략

1. **순수 검정 대신** 푸른 기가 살짝 도는 짙은 회색(`#0e1015` 계열)을 배경으로 쓴다.
2. **위에 있는 표면일수록 밝게**:
   - 페이지(`--color-bg-secondary`: `#1a1b1e`)
   - 카드/패널(`--color-bg-primary`: `#212226`)
   - 팝오버/다이얼로그(`--color-bg-elevated`: `#292a2f`)
3. 상태색은 **채도를 낮추고 명도를 높인다** (어두운 배경에서 눈부심과 번짐을 줄인다).
4. 본문색은 **순백 대신 약간 어둡게**(`#dcdde2`) 하되, WCAG AA(4.5:1) 대비는 유지한다.
5. 팔레트 단계 번호의 역할은 라이트 모드와 같다 (같은 번호 = 같은 역할).
   → 팔레트를 직접 쓴 곳도 다크 모드에서 자동으로 맞춰진다.

### 다크 모드용 컴포넌트 CSS를 따로 쓰지 않는 이유

- 모든 컴포넌트가 Semantic Color 또는 System Palette 변수만 쓰기 때문에,
  `tokens.css`에서 변수를 다시 정의하는 것만으로 테마 전체가 바뀐다.
- 그래서 다크 모드 전용 컴포넌트 CSS가 필요 없다.

---

## 13. 반응형 디자인

### Breakpoints

CSS 변수는 media query에 쓸 수 없으므로 고정 값을 쓴다.

| 이름 | 값 | 용도 |
| ---- | -- | ---- |
| sm | 640px | 모바일 → 태블릿 전환 |
| md | 768px | 태블릿 중간 |
| lg | 1024px | 사이드바 등장, 모바일 Drawer 숨김 |
| xl | 1280px | 4열 그리드 |

### 반응형 패턴

```css
/* Mobile-first: 기본 = 모바일, min-width로 확장 */
.page-header { flex-direction: column; }

@media (min-width: 640px) {
  .page-header { flex-direction: row; align-items: flex-end; justify-content: space-between; }
}
```

### 주요 반응형 동작

| 요소 | 모바일 | sm (640px) | lg (1024px) | xl (1280px) |
| ---- | ------ | ---------- | ----------- | ----------- |
| Sidebar | 숨김 (Drawer) | 숨김 (Drawer) | 표시 (248px) | 표시 |
| Header | 메뉴 버튼 + 페이지명 | | breadcrumb | |
| Dialog footer | column-reverse | row | | |
| 페이지 제목 | 24px | 30px | | |
| 본문 패딩 | 16px | 24px | 32px | |
| StatCard 그리드 | 1열 | 2열 | | 4열 |
| 폼 그리드 | 1열 | 2열 | | |
| FilterBar | 세로 쌓기 | 가로 줄바꿈 | 한 줄 | |
| 표 | 가로 스크롤 (주요 열 우선 배치) | | | |

---

## 14. 네이밍 규칙

### BEM 변형

`block__element--modifier` 패턴을 기본으로 하되, 단순한 경우에는 `block--modifier`만 쓴다.

```css
.card                     /* block */
.card__header             /* element */
.card--padded             /* modifier */
.card__title              /* element */
```

### 상태 표현

```css
.sidebar__nav-item--active           /* BEM modifier */
.btn[aria-pressed="true"]            /* ARIA 속성 */
.input[aria-invalid="true"]          /* ARIA 속성 */
.select-trigger[data-placeholder]    /* data 속성 */
.dialog[data-state="open"]           /* Radix UI data-state */
```

### 크기 modifier

크기 이름은 같은 스케일을 쓴다: `xs`, `sm`, `md`, `lg`, `xl`, `2xl`…

```css
.btn--size-default  /* 36px */
.btn--size-xs       /* 24px */
.btn--size-sm       /* 32px */
.btn--size-lg       /* 40px */
.btn--size-icon     /* 정사각형 36px */
```

### CSS 변수 네이밍

```
--color-{카테고리}-{역할}            예: --color-action-primary
--color-system-{계열}-{단계}         예: --color-system-blue-500
--font-size-{스케일}                 예: --font-size-sm
--spacing-{스케일}                   예: --spacing-md
--radius-{스케일}                    예: --radius-md
--shadow-{스케일}                    예: --shadow-md
--transition-{속도}                  예: --transition-fast
```

### 컴포넌트 CSS 변수 위임

한 컴포넌트가 여러 모양을 가져야 할 때는, 부모 클래스가 CSS 변수를 정의하고 자식이 그 변수를 쓴다.

```css
/* 부모(톤 클래스)가 변수 정의 */
.status-tone--blue { --tone-bg: var(--status-blue-bg); --tone-fg: ...; --tone-dot: ...; }

/* 자식(뱃지)이 변수 사용 */
.status-pill { background: var(--tone-bg); color: var(--tone-fg); }
```

---

## 15. 색 사용 원칙

이 디자인 시스템에서 가장 중요한 원칙이다.

### 파란색(브랜드)은 아껴 쓴다

| 상황 | 색 | 변수 |
| ---- | -- | ---- |
| 화면당 가장 중요한 동작 1개 | 파란 채움 | `--color-action-primary` |
| 선택된 상태 (필터, 탭, 메뉴) | 무채색 | `--color-selected-bg` |
| hover | 무채색 | `--color-surface-hover` |
| 위험·경고 (비활성화, 점검 모드) | 빨강·주황 | `--color-error`, `--color-warning` |
| 활성·성공 | 초록 | `--color-success` |
| 데이터 표현 (통계 막대, 오늘 날짜) | 파랑 | `--color-progress`, `--color-today` |
| 사이드바 현재 메뉴 | 배경은 무채색 + **아이콘만** 파랑 | `--color-nav-active-icon` |

### 상태 뱃지: 연한 배경 + 진한 글자

메인 버튼(진한 채움)보다 항상 약하게 보이도록 "연한 보조 색 배경 + 진한 글자" 조합을 쓴다.

### Disabled 상태

```css
opacity: 0.5;
pointer-events: none;
cursor: not-allowed; /* (선택) */
```

### Focus 상태

```css
border-color: var(--color-border-focus);
box-shadow: var(--shadow-focus-ring);
/* 또는 */
outline: 2px solid var(--color-border-focus);
outline-offset: 2px;
```

### 부모 hover 시 자식 표시

마우스를 올렸을 때만 보조 요소(⋯ 메뉴, 복사 버튼 등)를 보여 주는 패턴이다.

```css
.table__row .row-menu__trigger { opacity: 0; transition: opacity var(--transition-fast); }
.table__row:hover .row-menu__trigger,
.table__row:focus-within .row-menu__trigger { opacity: 1; }
@media (hover: none) { .table__row .row-menu__trigger { opacity: 1; } }
```

---

## 16. 어드민 화면 패턴

### 16.1 FilterBar (목록 검색/필터)

학원 목록과 로그 조회 화면 위쪽에 두는 필터 막대다.

```
.filter-bar              — flex wrap, gap-xs, 모바일 column → lg에서 한 줄
.filter-bar__search      — icon-input (input--filled), 최소 240px
.filter-bar__spacer      — flex: 1 (오른쪽 정렬 영역 분리)
.filter-bar__reset       — btn--ghost btn--size-sm (필터가 있을 때만 표시)
```

- 필터 값은 **URL 쿼리스트링**과 맞춘다 (새로 고침이나 링크 공유 후에도 유지되게).
- 검색어 입력은 300ms debounce를 적용한다.
- 상태 필터는 Segmented(`전체 · 활성 · 비활성`)를 쓰고, 선택된 항목은 무채색으로 표시한다.

### 16.2 Pagination

```
.pagination              — flex, 오른쪽 정렬, gap-3xs
.pagination__summary     — xs, secondary ("총 134건 · 1–20")
.pagination__page        — btn--ghost btn--size-icon-sm
.pagination__page[aria-current="page"] — selected-bg (무채색)
```

### 16.3 상세 페이지 (AcademyDetailPage)

```
.detail-header           — 앰블럼(avatar-badge lg) + 학원명 + slug(mono, secondary) + 상태 chip + 액션
.detail-tabs             — Tabs (기본 정보 · 지점 · 연동 · 로그), 선택 상태는 URL 해시와 맞춘다
.form-section            — card + card__header(섹션 제목) + form-grid
```

- 기본 정보 탭의 섹션 구성: **기본** (학원명·slug·사업자번호·종목·대표자) / **연락처** (전화·휴대폰·이메일·홈페이지·주소) / **이미지** (앰블럼·대표사진) / **메모**
- slug는 등록 후 수정할 수 없으므로 읽기 전용 텍스트(`.input--mono` + `readonly`)로 보여 준다.
- 수정 중에 다른 페이지로 이동하려 하면 저장하지 않은 변경 사항이 있다고 확인을 받는다.

### 16.4 SecretField (민감 값 표시)

솔라피 키/시크릿, API Key 접두어를 표시하는 필드다.

```
.secret-field            — input--mono + readonly, 마스킹 값 (****abcd)
.secret-field__action    — 오른쪽 아이콘 버튼 (변경 / 복사)
```

- 저장된 평문은 화면에 다시 보여 주지 않는다. "변경"을 누르면 빈 입력창으로 바뀐다.

### 16.5 KeyRevealDialog (API Key 1회 표시)

학원 등록이나 API Key 재발급 직후에 한 번만 띄운다.

```
.key-reveal__value       — mono, bg-tertiary, radius-md, padding-sm, 글자 단위 줄바꿈(word-break: break-all)
.key-reveal__copy        — btn--default (이 다이얼로그에서 유일한 파란 버튼)
.key-reveal__notice      — attention-banner--warning ("이 창을 닫으면 키를 다시 볼 수 없습니다")
```

- "키를 안전하게 보관했습니다" 체크박스를 선택해야 닫기 버튼이 활성화된다. 복사 버튼은 닫기 조건이 아니다(HTTP에서는 대체 복사가 성공으로 보고돼도 실제로 복사되지 않을 수 있다).
- 복사: HTTPS에서는 Clipboard API, HTTP에서는 화면의 키(`code`)를 선택해 `execCommand("copy")`. 실패하면 키를 선택된 상태로 두고 직접 복사하라고 안내한다.

### 16.6 slug 입력

```
.slug-field__preview     — xs, secondary, mono: "https://{slug}.sports-academy.net/app"
.slug-field__status      — 사용 가능(success) / 사용 불가(error) 보조 문구
```

- 입력하는 동안 소문자로 자동 변환하고, 허용하지 않는 문자는 입력되지 않게 막는다.
- 500ms debounce 후 `check-slug` API로 확인한다.

### 16.7 로그 테이블 / 통계

- 일시 열: `YYYY-MM-DD HH:mm:ss` (Asia/Seoul), `tabular-nums`
- IP 열: `.table__cell--mono`
- User-Agent 열: `.table__cell--truncate`. 행을 클릭하면 Sheet에서 전체 내용을 보여 준다.
- 체류 시간: `1분 23초` 형식으로 표시하고, 값이 없으면 `—`로 표시한다.
- 통계 막대(차트 라이브러리 없음):

```
.stat-bars               — 세로 막대 grid (기간 수만큼 열), height 160px
.stat-bars__bar          — background: var(--color-progress), radius-sm (위쪽만), height: calc(값/최대 * 100%)
.stat-bars__track        — background: var(--color-progress-track)
.stat-bars__label        — 2xs, tertiary
```

막대에 마우스를 올리면 Tooltip으로 정확한 수치를 보여 준다. 수치는 표로도 함께 제공한다 (접근성).

### 16.8 DateRangePicker (기간 필터)

로그 조회 기간을 고르는 팝오버다. 빠른 선택 칩(`오늘 · 7일 · 30일 · 90일`)과 달력을 함께 제공한다.

```css
.popover.date-range { width: 296px; padding: var(--spacing-sm); }

/* 요일 머리글 — 토·일만 색으로 구분 */
.date-range__weekday--saturday { color: var(--color-info); }
.date-range__weekday--sunday   { color: var(--color-error); }

.date-range__day { height: 34px; font-size: var(--font-size-sm); }
.date-range__day:hover { background: var(--color-bg-tertiary); border-radius: var(--radius-md); }

/* 오늘 — 파란 테두리 + 연한 파랑 배경 */
.date-range__day.is-today {
  font-weight: var(--font-weight-bold);
  color: var(--color-today);
  background: color-mix(in srgb, var(--color-today) 14%, transparent);
  box-shadow: inset 0 0 0 1.5px var(--color-today);
  border-radius: var(--radius-md);
}

/* 범위 안 — 무채색 배경 (직사각형, 모서리 없음) */
.date-range__day.is-in-range { background: var(--color-bg-tertiary); border-radius: 0; }

/* 시작/끝 날짜 — 진한 무채색 (파랑 아님) */
.date-range__day.is-edge { background: var(--color-text-primary); color: var(--color-bg-primary); }
.date-range__day.is-from { border-radius: var(--radius-md) 0 0 var(--radius-md); }
.date-range__day.is-to   { border-radius: 0 var(--radius-md) var(--radius-md) 0; }
.date-range__day.is-from.is-to { border-radius: var(--radius-md); }

/* 빠른 선택 칩 — 선택 시 무채색 진한 채움 */
.quick-range__chip--selected {
  border-color: var(--color-selected-bg);
  background: var(--color-selected-bg);
  color: var(--color-selected-text);
}
```

### 16.9 피드백 규칙

| 상황 | 방식 |
| ---- | ---- |
| 저장·변경 성공 | `toast.success` ("저장되었습니다") |
| 서버 오류 / 네트워크 오류 | `toast.error` (서버의 `error.message`) |
| 입력 검증 실패 (`VALIDATION_ERROR`) | 토스트 대신 각 필드 아래 `.form-field__error`에 표시하고 첫 번째 오류 필드로 포커스 이동 |
| 되돌리기 어려운 동작 | 확인 Dialog (`destructive` 버튼) |
| 목록 첫 로딩 | Skeleton 행 |
| 버튼으로 시작한 요청 | `.btn[data-loading]` |

---

## 부록: 빠른 참조 변수 목록

### 가장 자주 쓰는 변수 TOP 20

```css
/* 색상 */
--color-action-primary         /* 파란 버튼 */
--color-surface-hover          /* hover 배경 */
--color-bg-primary             /* 카드/패널 흰 배경 */
--color-bg-secondary           /* 페이지 회색 배경 */
--color-bg-tertiary            /* muted 영역 */
--color-text-primary           /* 본문 글자 */
--color-text-secondary         /* 보조 글자 */
--color-border                 /* 기본 테두리 */
--color-border-strong          /* 입력창 테두리 */
--color-border-focus           /* focus 색 */

/* 크기 */
--font-size-sm                 /* 14px — 가장 많이 사용 */
--font-size-xs                 /* 12px */
--spacing-xs                   /* 8px */
--spacing-sm                   /* 12px */
--spacing-md                   /* 16px */
--radius-md                    /* 8px */
--radius-xl                    /* 14px */

/* 효과 */
--shadow-xs                    /* 미세한 그림자 */
--shadow-focus-ring            /* focus 링 */
--transition-fast              /* 150ms */
```
