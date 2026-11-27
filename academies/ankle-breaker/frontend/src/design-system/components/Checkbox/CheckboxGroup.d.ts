import type { ReactNode, JSX, CSSProperties, Ref, HTMLAttributes } from "react";
import type { Line } from "../../types";

export interface CheckboxGroupItem {
  value: string;
  label: ReactNode;
  description?: ReactNode;
  /** 이름 앞 칸(Avatar · 아이콘) — 목록 꼴 선택 줄 */
  leading?: ReactNode;
  disabled?: boolean;
}

export interface CheckboxGroupProps extends Omit<
  HTMLAttributes<HTMLDivElement>,
  | "items"
  | "value"
  | "onChange"
  | "line"
  | "disabled"
  | "label"
  | "className"
  | "aria-label"
  | "style"
> {
  ref?: Ref<HTMLDivElement>;
  items: CheckboxGroupItem[];
  /** 고른 잎 값 */
  value?: string[];
  onChange?: (value: string[]) => void;
  /** 묶음 선 — none · horizontal(줄 사이 가로선 · 양쪽 여백 안 · 줄 면은 선에서 뗌 — 줄 안 위 2 · 아래 1) */
  line?: Exclude<Line, "vertical">;
  disabled?: boolean;
  label?: ReactNode;
  className?: string;
  "aria-label"?: string;
  style?: CSSProperties;
}

/**
 * CheckboxGroup — 체크 묶음(평평한 목록). 단계가 있는 고르기(부모를 고르면 아래 모두 · 아래가 일부면 부모는 일부)는 Tree multiple.
 * 박스 ↔ 제목 12 · 줄 전체가 누르는 칸 · 올림 · 누름 칠은 줄 전체.
 */
export declare function CheckboxGroup(props: CheckboxGroupProps): JSX.Element;
