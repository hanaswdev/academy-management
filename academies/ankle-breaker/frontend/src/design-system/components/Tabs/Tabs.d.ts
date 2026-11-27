import type { ReactNode, JSX, CSSProperties, Ref, HTMLAttributes } from "react";
import type { Icon, Shape } from "../../types";

export interface TabItem<V extends string = string> {
  value: V;
  label: ReactNode;
  count?: number;
  icon?: Icon;
  /** 남는 폭을 이 칸이 채움(fullWidth · width 일 때) — 기본 false. grow 칸이 하나도 없으면 칸들이 폭을 똑같이 나눔 */
  grow?: boolean;
}

export interface TabsProps<V extends string = string> extends Omit<
  HTMLAttributes<HTMLDivElement>,
  | "className"
  | "shape"
  | "items"
  | "value"
  | "onChange"
  | "variant"
  | "size"
  | "fullWidth"
  | "width"
  | "label"
  | "iconPosition"
  | "style"
> {
  ref?: Ref<HTMLDivElement>;
  /** 모서리 — corner(기본) · round 알약. 한 줄에 놓이는 칸 · 버튼 · 세그먼트는 같은 shape */
  shape?: Shape;
  className?: string;
  items: TabItem<V>[];
  value: V | null;
  onChange?: (v: V) => void;
  variant?: "segment" | "underline";
  size?: "sm" | "md" | "lg";
  /** 부모 폭을 채움 — 칸은 grow 칸이 남는 폭을 채우고, grow 칸이 없으면 똑같이 나눔 */
  fullWidth?: boolean;
  /** 묶음 폭 — 숫자는 px · 글은 CSS 길이. 칸 나눔은 fullWidth 와 같음 */
  width?: number | string;
  label?: string;
  /** 항목 아이콘(items[].icon) 자리 — start(기본) · end */
  iconPosition?: "start" | "end";
  style?: CSSProperties;
}

/**
 * @param variant  segment = 보기 전환 · underline = 화면 나눔
 * @param size  32 · 36 · 40
 */
export declare function Tabs<V extends string = string>(
  props: TabsProps<V>,
): JSX.Element;
