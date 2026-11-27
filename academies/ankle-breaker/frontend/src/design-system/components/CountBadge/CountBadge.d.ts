import type { JSX, CSSProperties, Ref, HTMLAttributes } from "react";

export interface CountBadgeProps extends Omit<
  HTMLAttributes<HTMLSpanElement>,
  "className" | "count" | "max" | "style"
> {
  ref?: Ref<HTMLSpanElement>;
  className?: string;
  count: number;
  max?: number;
  style?: CSSProperties;
}

/** Count Badge — 0 이면 숨김 · max 넘으면 99+ */
export declare function CountBadge(props: CountBadgeProps): JSX.Element | null;
