import type {
  ChangeEvent,
  ReactNode,
  JSX,
  CSSProperties,
  Ref,
  InputHTMLAttributes,
} from "react";

export interface SwitchProps extends Omit<
  InputHTMLAttributes<HTMLInputElement>,
  | "className"
  | "checked"
  | "onChange"
  | "label"
  | "description"
  | "disabled"
  | "aria-label"
  | "style"
> {
  ref?: Ref<HTMLInputElement>;
  className?: string;
  checked?: boolean;
  onChange?: (checked: boolean, e: ChangeEvent<HTMLInputElement>) => void;
  label?: ReactNode;
  description?: ReactNode;
  disabled?: boolean;
  /** 이름 글(label)을 두지 않는 줄 안 스위치의 이름 */
  "aria-label"?: string;
  style?: CSSProperties;
}

/**
 * Switch — 이름 왼쪽 · 스위치 오른쪽. 이름 글을 두지 않는 줄 안 스위치는 aria-label 필수(눌러도 줄 누름으로 번지지 않음)
 */
export declare function Switch(props: SwitchProps): JSX.Element;
