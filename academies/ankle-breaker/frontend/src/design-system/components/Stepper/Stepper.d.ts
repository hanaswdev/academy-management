import type {
  ReactNode,
  JSX,
  CSSProperties,
  Ref,
  OlHTMLAttributes,
} from "react";

export interface StepperProps extends Omit<
  OlHTMLAttributes<HTMLOListElement>,
  | "className"
  | "steps"
  | "current"
  | "orientation"
  | "error"
  | "marker"
  | "style"
> {
  ref?: Ref<HTMLOListElement>;
  className?: string;
  steps: {
    label: ReactNode;
    description?: ReactNode;
  }[];
  /** 1부터 */
  current?: number;
  /** 5단계↑ 이나 좁은 폭은 vertical · auto = 폰 세로 · 넓은 화면 가로 */
  orientation?: "horizontal" | "vertical" | "auto";
  error?: boolean;
  /** number = 숫자 원 · dot = 작은 점 */
  marker?: "number" | "dot";
  style?: CSSProperties;
}

export declare function Stepper(props: StepperProps): JSX.Element;
