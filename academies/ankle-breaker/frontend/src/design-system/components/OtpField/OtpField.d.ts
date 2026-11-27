import type {
  ReactNode,
  JSX,
  CSSProperties,
  Ref,
  InputHTMLAttributes,
} from "react";

export interface OtpFieldProps extends Omit<
  InputHTMLAttributes<HTMLInputElement>,
  | "length"
  | "variant"
  | "value"
  | "onChange"
  | "label"
  | "hint"
  | "error"
  | "disabled"
  | "className"
  | "style"
> {
  ref?: Ref<HTMLInputElement>;
  /** 자릿수(기본 6) */
  length?: number;
  /** outline 칸마다 박스(기본) · underline 아래 선만 — TextField 와 같은 값 */
  variant?: "outline" | "underline";
  /** 채워진 숫자만 이은 글(예: "123456") — 가운데 칸만 지우고 고칠 수 있고, 빈칸이 있는 동안은 길이가 자릿수보다 짧다 */
  value?: string;
  onChange?: (value: string) => void;
  label?: ReactNode;
  hint?: ReactNode;
  /** 글이 있으면 오류 */
  error?: ReactNode;
  disabled?: boolean;
  className?: string;
  style?: CSSProperties;
}

/** OtpField — 인증 번호 입력. 칸마다 숫자 하나 · 다음 칸으로 넘어감 · 붙여 넣기 · 문자로 온 번호 자동 채움 · 입력 대기 칸 선은 다른 입력 필드의 포커스 선과 같은 대표색(오류는 error) */
export declare function OtpField(props: OtpFieldProps): JSX.Element;
