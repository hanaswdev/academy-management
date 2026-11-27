import type {
  ReactElement,
  ReactNode,
  JSX,
  CSSProperties,
  Ref,
  HTMLAttributes,
} from "react";
import type { Icon, Line, Tone } from "../../types";
import type { MenuItem } from "../Menu/Menu";

type SidebarItem = {
  id: string;
  label: string;
  icon: Icon;
  badge?: number;
};

type SidebarSectionItem = {
  id: string;
  label: string;
  icon?: Icon;
  badge?: number;
};

type SidebarSection = {
  title: string;
  icon?: Icon;
  /** 헤더 줄(묶음 아이콘 · 제목 · 셰브런)을 눌러 접었다 펴기 — 하위 줄은 items[].icon 을 그리지 않고 글 줄 · 접은 묶음은 storageKey 로 기억 · 지금 줄이 든 묶음은 펴서 그림 */
  collapsible?: boolean;
  /** collapsible 묶음의 처음 상태(기억한 것이 없을 때) */
  defaultOpen?: boolean;
  items: SidebarSectionItem[];
};

export interface SidebarProps extends Omit<
  HTMLAttributes<HTMLElement>,
  | "className"
  | "brand"
  | "items"
  | "sections"
  | "bottomItems"
  | "current"
  | "onNavigate"
  | "recent"
  | "user"
  | "collapsible"
  | "icons"
  | "line"
  | "storageKey"
  | "open"
  | "onClose"
  | "onOpen"
  | "swipeOpen"
  | "shortcut"
  | "style"
> {
  ref?: Ref<HTMLElement>;
  className?: string;
  brand?: {
    name: string;
    /** 표 칸 아이콘 — 칸 바탕 · 색은 대표색 묶음(--gradient-primary) */
    icon?: Icon;
    /** 표 칸을 통째로 — 로고 그림 · 제 바탕을 가진 조각. 칸 크기 · 모서리 안에 맞춤(넘치면 잘림) · icon 보다 이김 */
    mark?: ReactNode;
    /** 헤더를 누르면 서비스 첫 화면으로(라우터 이동은 서비스가 줌) — 주면 헤더가 버튼(「이름 · 홈으로」) */
    onHome?: () => void;
    /** 지금이 서비스 첫 화면 — 누르면 앱 안은 앱 홈(헤더 바 홈 버튼과 같음) · 앱 밖은 homeHref(없으면 누를 수 없는 헤더) */
    atHome?: boolean;
    /** 첫 화면에서 누를 때 갈 주소(포털 등) — 앱 밖은 링크 · 앱 안은 앱 홈을 부르지 못할 때만 */
    homeHref?: string;
  };
  /** 아이콘 줄 — 없으면 sections 만(문서 차례처럼 글 줄 묶음) */
  items?: SidebarItem[];
  /** 아이콘 줄 아래 · 최근 위 묶음 — 아이콘 없는 줄은 글만 · 접힘에서는 묶음마다 버튼 하나(title 이 그 버튼 이름) */
  sections?: SidebarSection[];
  /** 메뉴 영역 맨 아래 · 사용자 줄 위에 붙는 줄 — 관리 · 설정처럼 본 메뉴와 성격이 다른 줄 */
  bottomItems?: SidebarItem[];
  /** 헤더(서비스 표 · 이름) 바로 아래 제자리 칸 — 메뉴 검색 필드(TextField size="sm" type="search") 등 · 메뉴 영역만 넘기고 이 칸은 움직이지 않음 · 접힘에서는 숨기고 펼쳐 보기 · 드로어에서는 보임 */
  search?: ReactNode;
  current?: string;
  onNavigate?: (id: string) => void;
  /** 드로어에서는 보이지 않음 */
  recent?: {
    title: string;
    items: {
      label: string;
      tone?: Tone;
      onClick?: () => void;
    }[];
  };
  /** 맨 아래 사용자 줄 — 메뉴 줄 · wrap · onClick 가운데 하나가 있으면 버튼(role button · Enter/Space · 포커스 링 · 마우스 올림 면 · 오른쪽 위아래 셰브런) · 아무것도 없으면 셰브런 없는 글 줄. 접힘 · 드로어에서도 같은 버튼 */
  user?: {
    name: string;
    src?: string;
    workspace?: string;
    /** 메뉴 「사용자 정보」 줄 — 넘기면 줄이 생김 */
    onProfile?: () => void;
    /** 메뉴 「로그아웃」 줄 — 넘기면 줄이 생김 */
    onLogout?: () => void;
    /** 메뉴 줄 바꾸기 — 주면 「사용자 정보」 · 「로그아웃」 대신 이 줄들(Menu items 와 같은 꼴) */
    menu?: MenuItem[];
    /** 칸 통째로 — 사용자 줄 버튼을 감쌈(Popover 의 trigger 등 · 기준점 · 누름 · aria 는 그쪽이 붙임) · row 대신 제 요소를 돌려줘도 됨 · 주면 메뉴 줄보다 이김 */
    wrap?: (row: ReactElement) => ReactElement;
    /** 누름 — 메뉴 대신 창(Modal)을 띄울 때 · 메뉴 줄이 있으면 메뉴가 이김 */
    onClick?: () => void;
    /** onClick 으로 창을 띄울 때 넘기는 aria — 메뉴 · wrap 은 그쪽이 붙임 */
    "aria-haspopup"?: "menu" | "dialog" | boolean;
    "aria-expanded"?: boolean;
  };
  /** 접기 버튼(헤더 줄 · mod+B) — 아이콘 줄은 기본 켬 · 글 줄(icons false)은 true 를 줄 때만(접으면 헤더 펼치기 버튼만 남은 띠 · 펼쳐 보기 없음) */
  collapsible?: boolean;
  /** 줄 아이콘 — false 면 글 줄(줄 들여씀 12 · 묶음 하위 줄 16) · 접기는 collapsible 을 줄 때만 */
  icons?: boolean;
  /** 접는 묶음 하위 줄의 묶음 선 — vertical 은 헤더 아이콘 가운데 세로선 */
  line?: Line;
  storageKey?: string;
  /** 1024 미만에서 왼쪽 드로어로 연다 — 늘 펼친 모습 · 폭 320(오른쪽 스크림 56 은 남김) · 줄은 터치 크기 44 · 1024 이상에서는 무시 */
  open?: boolean;
  /** 드로어를 닫을 때 — 스크림 · Esc · 줄 누름 · 닫기 버튼 · 단축키(mod+B) */
  onClose?: (why: "scrim" | "esc" | "navigate" | "button" | "shortcut") => void;
  /** 드로어를 단축키(mod+B)로 열 때 — 없으면 드로어 열기 단축키는 꺼짐 */
  onOpen?: () => void;
  /** 드로어 꼴(1024 미만)에서 화면 가운데를 오른쪽으로 쓸면 드로어를 열기(onOpen 이 있을 때 · 기본 false) — iOS 왼쪽 끝 40px · 입력칸 · 옆으로 넘치는 칸 · 차트 그림 · 쓸기 구역(`[data-swipe]`) · 떠 있는 패널이 열린 동안은 받지 않음 */
  swipeOpen?: boolean;
  /** 단축키 mod+B(Mac ⌘B · Windows Ctrl+B) — 넓은 화면은 접기 · 펴기, 드로어는 열기 · 닫기 · false 면 끔(기본 true) */
  shortcut?: boolean;
  style?: CSSProperties;
}

/**
 * Sidebar — PC(1024↑). 펼침 248 ↔ 접힘 68 · 접힘에서 「최근」에 올리면 잠시 펼쳐 보기 · 접힘 상태 기억
 * @param sections  아이콘 줄 아래 · 최근 위 묶음 — 아이콘 없는 줄은 글만(글 시작선은 아이콘 줄과 같음) · collapsible = 헤더 줄(묶음 아이콘 · 제목 · 셰브런)을 눌러 접었다 펴기 · 하위 줄은 아이콘 없이 글 줄(헤더 제목 글자 x)(접은 묶음은 storageKey 로 기억 · 지금 줄이 든 묶음은 펴서 그림) · 접힘에서는 묶음마다 버튼 하나(올리거나 누르면 잠시 펼쳐 보기 · Esc 로 닫으면 그 버튼으로 포커스)
 * @param bottomItems  메뉴 영역 맨 아래 · 사용자 줄 위에 붙는 줄(관리 · 설정처럼 본 메뉴와 성격이 다른 줄)
 * @param open  1024 미만에서 왼쪽 드로어로 연다(스크림 · Esc · 줄 누름으로 onClose) — 드로어는 늘 펼친 모습이고 최근 칸 · 좁힘 버튼이 없다 · 1024 이상에서는 무시
 */
export declare function Sidebar(props: SidebarProps): JSX.Element | null;
