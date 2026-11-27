import type { ReactNode } from "react";

/** 펼침 패널이 닫힌 까닭 — 여는 요소 · Esc · 바깥 누름 · 포커스가 헤더 · 패널 밖으로 · 패널 안 링크 */
export type HeaderPanelReason =
  "toggle" | "esc" | "outside" | "focus" | "navigate";

/** 상단 바 펼침 패널 — AppHeader · PageHeader 가 같이 받는다(헤더 아래 화면 폭 · 본문을 덮음 · 열린 동안 바도 불투명) */
export interface HeaderPanel {
  /** 패널 내용 — 주면 패널 자리가 생긴다(PC 메가 메뉴 · 폰 바 펼침). 일부 칸 아래 작은 패널은 Popover · Menu */
  panel?: ReactNode;
  /** 펼침(제어) · 안 제어하면 defaultOpen(false)으로 시작 */
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean, reason: HeaderPanelReason) => void;
  /** 패널 이름(aria-label) — 없으면 「제목 메뉴」 */
  panelLabel?: string;
  /**
   * 여는 쪽 — none 은 헤더 안 요소에 useHeaderPanel().toggleProps 를 단다 · title 은 제목 옆 ⌄ 버튼 ·
   * header 는 title 에 더해 바 빈 곳 누름(바 안 버튼 · 링크는 제 일)
   */
  panelTrigger?: "none" | "title" | "header";
  /** 패널 안 a[href] · [data-close] 를 누르면 닫음(기본 true) */
  closeOnNavigate?: boolean;
}

export interface HeaderPanelControls {
  open: boolean;
  /** 패널 id — 헤더 밖 여는 요소의 aria-controls 에 */
  panelId?: string;
  toggle: () => void;
  close: () => void;
  /** 여는 요소에 펼침 — aria-expanded · aria-controls · onClick */
  toggleProps: {
    "aria-expanded"?: boolean;
    "aria-controls"?: string;
    onClick?: () => void;
  };
}

/** 헤더(AppHeader · PageHeader) 안 요소를 패널을 여는 쪽으로 — 헤더 밖에서는 아무 일도 하지 않는다 */
export declare function useHeaderPanel(): HeaderPanelControls;
