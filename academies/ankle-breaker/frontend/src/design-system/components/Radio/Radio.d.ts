import type {
  ReactNode,
  JSX,
  CSSProperties,
  Ref,
  InputHTMLAttributes,
  HTMLAttributes,
} from "react";
import type { Line } from "../../types";

export interface RadioProps extends Omit<
  InputHTMLAttributes<HTMLInputElement>,
  | "className"
  | "name"
  | "value"
  | "checked"
  | "onChange"
  | "label"
  | "description"
  | "leading"
  | "line"
  | "disabled"
  | "aria-label"
  | "style"
> {
  ref?: Ref<HTMLInputElement>;
  className?: string;
  name: string;
  value: string;
  checked?: boolean;
  onChange?: (v: string) => void;
  label?: ReactNode;
  description?: ReactNode;
  /** 이름 앞 칸(Avatar 등) — 주면 목록 꼴 선택 줄 */
  leading?: ReactNode;
  /** 묶음 선 — horizontal 이웃한 줄 사이 가로선(둥근 줄 면은 선에서 뗌 — 줄 안 위 2 · 아래 1) */
  line?: Exclude<Line, "vertical">;
  disabled?: boolean;
  /** 이름 글 없이 쓸 때 — 글 칸을 그리지 않고 input 에 이름 */
  "aria-label"?: string;
  style?: CSSProperties;
}

/**
 * Radio — 같은 name 끼리 묶음. RadioGroup 을 쓰면 편함
 * @param aria-label  이름 글 없이 쓸 때 — 글 칸을 그리지 않고 input 에 이름(Switch 와 같음 · 틈 없음)
 */
export declare function Radio(props: RadioProps): JSX.Element;

export interface RadioGroupProps extends Omit<
  HTMLAttributes<HTMLDivElement>,
  | "className"
  | "label"
  | "options"
  | "line"
  | "value"
  | "onChange"
  | "disabled"
  | "style"
> {
  ref?: Ref<HTMLDivElement>;
  className?: string;
  label?: ReactNode;
  options: {
    value: string;
    label: ReactNode;
    description?: ReactNode;
    leading?: ReactNode;
    disabled?: boolean;
  }[];
  /** 묶음 선 — none · horizontal(줄 사이 가로선 · 양쪽 여백 안) — 줄 채움 · 선은 CheckboxGroup 과 같음 */
  line?: Exclude<Line, "vertical">;
  value?: string;
  onChange?: (v: string) => void;
  disabled?: boolean;
  style?: CSSProperties;
}

/** RadioGroup — options: [{ value, label, description?, leading?, disabled? }] · 줄 전체가 누르는 칸 · 올림 · 누름 칠은 줄 전체 */
export declare function RadioGroup(props: RadioGroupProps): JSX.Element;
