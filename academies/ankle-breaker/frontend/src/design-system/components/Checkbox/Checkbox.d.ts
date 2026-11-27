import type {
  ChangeEvent,
  ReactNode,
  JSX,
  CSSProperties,
  Ref,
  InputHTMLAttributes,
} from "react";
import type { Line } from "../../types";

export interface CheckboxProps extends Omit<
  InputHTMLAttributes<HTMLInputElement>,
  | "checked"
  | "indeterminate"
  | "onChange"
  | "label"
  | "description"
  | "leading"
  | "line"
  | "disabled"
  | "aria-label"
  | "className"
  | "style"
> {
  ref?: Ref<HTMLInputElement>;
  checked?: boolean;
  indeterminate?: boolean;
  onChange?: (checked: boolean, e: ChangeEvent<HTMLInputElement>) => void;
  label?: ReactNode;
  description?: ReactNode;
  /** 이름 앞 칸(Avatar 등) — 주면 목록 꼴 선택 줄 */
  leading?: ReactNode;
  /** 묶음 선 — horizontal 이웃한 줄 사이 가로선(둥근 줄 면은 선에서 뗌 — 줄 안 위 2 · 아래 1) */
  line?: Exclude<Line, "vertical">;
  disabled?: boolean;
  /** 이름 글 없이 쓸 때 — 글 칸을 그리지 않고 input 에 이름 */
  "aria-label"?: string;
  className?: string;
  style?: CSSProperties;
}

/**
 * Checkbox — 누를 곳은 줄 전체
 * @param indeterminate  묶음 「전체」 줄의 일부 선택
 * @param aria-label  이름 글 없이 쓸 때 — 글 칸을 그리지 않고 input 에 이름(Switch 와 같음 · 틈 없음)
 */
export declare function Checkbox(props: CheckboxProps): JSX.Element;
