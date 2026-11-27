import type { JSX, CSSProperties, Ref, HTMLAttributes } from "react";

export interface SpinnerProps extends Omit<
  HTMLAttributes<HTMLSpanElement>,
  "size" | "className" | "style"
> {
  ref?: Ref<HTMLSpanElement>;
  size?: "sm" | "md" | "lg";
  className?: string;
  style?: CSSProperties;
}

/** Spinner — sm 16 · md 24 · lg 36 */
export declare function Spinner(props: SpinnerProps): JSX.Element;
