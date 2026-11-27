import type { ReactNode, JSX, CSSProperties, Ref, HTMLAttributes } from "react";
import type { Tone } from "../../types";

export interface ProgressProps extends Omit<
  HTMLAttributes<HTMLDivElement>,
  | "className"
  | "value"
  | "label"
  | "size"
  | "tone"
  | "indeterminate"
  | "caption"
  | "style"
> {
  ref?: Ref<HTMLDivElement>;
  className?: string;
  value?: number;
  label?: ReactNode;
  size?: "sm" | "md";
  /** 바 색 — primary 대표색(--color-action-primary · 기본) · 그 밖의 이름은 색 짝의 점 단계(success · error 는 의미 상태색) */
  tone?: Tone;
  indeterminate?: boolean;
  caption?: ReactNode;
  style?: CSSProperties;
}

/**
 * @param size  굵기 4 · 8
 */
export declare function Progress(props: ProgressProps): JSX.Element;
