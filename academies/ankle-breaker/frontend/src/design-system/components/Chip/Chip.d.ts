import type { ReactNode, JSX, CSSProperties, Ref, HTMLAttributes } from "react";
import type { Icon } from "../../types";

export interface ChipProps extends Omit<
  HTMLAttributes<HTMLElement>,
  | "className"
  | "variant"
  | "size"
  | "selected"
  | "check"
  | "disabled"
  | "onClick"
  | "onRemove"
  | "children"
  | "icon"
  | "iconPosition"
  | "style"
> {
  ref?: Ref<HTMLElement>;
  className?: string;
  variant?: "filter" | "input";
  /** 한 단 낮은 크기 — xs 24 · sm 28(기본) · md 32 / 모바일 28 · 32 · 36 */
  size?: "xs" | "sm" | "md";
  selected?: boolean;
  /** 고른 칩 앞 ✓ — 기본 true */
  check?: boolean;
  /** 꺼짐 — 누름 · 빼기(✕) 막음 */
  disabled?: boolean;
  onClick?: () => void;
  onRemove?: () => void;
  children?: ReactNode;
  /** 아이콘(react-icons/lu) */
  icon?: Icon;
  /** start 앞(뜻 · 기본) · end 뒤(방향 · 상태) */
  iconPosition?: "start" | "end";
  style?: CSSProperties;
}

/**
 * 누르는 칩 — filter(선택) · input(고른 값, ✕ 로 빼기) · 넘치면 한 줄 「…」 · size xs · sm(기본) · md — 크기 표 하나
 * @param disabled  꺼짐 — 꺼진 버튼과 같은 결 · 누름 · 빼기(✕) 막음
 */
export declare function Chip(props: ChipProps): JSX.Element;
