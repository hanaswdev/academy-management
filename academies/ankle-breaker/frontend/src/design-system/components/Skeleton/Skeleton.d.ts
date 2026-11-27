import type { JSX, CSSProperties, Ref, HTMLAttributes } from "react";

export interface SkeletonProps extends Omit<
  HTMLAttributes<HTMLElement>,
  "width" | "height" | "circle" | "className" | "style"
> {
  ref?: Ref<HTMLElement>;
  width?: number | string;
  height?: number | string;
  circle?: boolean;
  className?: string;
  style?: CSSProperties;
}

/** Skeleton — 모양만 */
export declare function Skeleton(props: SkeletonProps): JSX.Element;

export interface SkeletonPresetProps extends Omit<
  HTMLAttributes<HTMLDivElement>,
  "preset" | "rows" | "className" | "style"
> {
  ref?: Ref<HTMLDivElement>;
  preset?: "list" | "card" | "text";
  rows?: number;
  className?: string;
  style?: CSSProperties;
}

/** 자주 쓰는 Skeleton 묶음 */
export declare function SkeletonPreset(props: SkeletonPresetProps): JSX.Element;
