import type { RefObject, JSX, CSSProperties, Ref, HTMLAttributes } from "react";
import type { Icon } from "../../types";

export interface TabBarProps extends Omit<
  HTMLAttributes<HTMLElement>,
  | "className"
  | "items"
  | "current"
  | "onNavigate"
  | "variant"
  | "fill"
  | "hideOnScroll"
  | "scrollRef"
  | "style"
> {
  ref?: Ref<HTMLElement>;
  className?: string;
  /** 메뉴 3 ~ 5개 */
  items: {
    id: string;
    label: string;
    icon: Icon;
    badge?: number;
  }[];
  current?: string;
  onNavigate?: (id: string) => void;
  /** capsule = 떠 있는 유리 캡슐(기본) · docked = 아래에 붙음 · pill = 1.1.0 이름(capsule + fill="solid" 로 그림) */
  variant?: "capsule" | "docked" | "pill";
  /** capsule 면 — glass 유리(기본) · solid 흰 면 + 테두리 + 그림자 */
  fill?: "glass" | "solid";
  hideOnScroll?: boolean;
  scrollRef?: RefObject<HTMLElement | null>;
  style?: CSSProperties;
}

/**
 * TabBar — 폰 아래 메뉴(3~5개)
 * @param variant  capsule = 떠 있는 유리 캡슐(기본) · docked = 아래에 붙음
 * @param hideOnScroll  아래로 스크롤하면 숨김
 */
export declare function TabBar(props: TabBarProps): JSX.Element;
