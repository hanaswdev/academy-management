import type {
  ReactNode,
  JSX,
  CSSProperties,
  Ref,
  InputHTMLAttributes,
} from "react";

export interface SliderProps extends Omit<
  InputHTMLAttributes<HTMLInputElement>,
  | "value"
  | "onChange"
  | "min"
  | "max"
  | "step"
  | "unit"
  | "label"
  | "disabled"
  | "className"
  | "style"
> {
  ref?: Ref<HTMLInputElement>;
  value: number;
  onChange?: (value: number) => void;
  min?: number;
  max?: number;
  step?: number;
  /** 값 뒤 단위(%, 명 등) */
  unit?: string;
  label?: ReactNode;
  disabled?: boolean;
  className?: string;
  style?: CSSProperties;
}

/** Slider — 범위 안 값 하나를 끌어서 고름. 값은 이름 오른쪽에 숫자로 · 정확한 값이 필요하면 TextField */
export declare function Slider(props: SliderProps): JSX.Element;
