import type { JSX, CSSProperties, Ref, HTMLAttributes, ReactNode } from "react";
import type { Line } from "../../types";

export interface DescriptionListItem {
  label: ReactNode;
  value: ReactNode;
}

export interface DescriptionListProps extends Omit<
  HTMLAttributes<HTMLDListElement>,
  "className" | "style"
> {
  ref?: Ref<HTMLDListElement>;
  items: DescriptionListItem[];
  /** 최대 단 수 — 실제 단 수는 놓인 칸 폭으로(한 단 최소 280) */
  columns?: 1 | 2 | 3;
  /** horizontal 이름표 옆(기본) · vertical 이름표 위 */
  orientation?: "horizontal" | "vertical";
  /** horizontal 줄 사이 가로선 */
  line?: Extract<Line, "none" | "horizontal">;
  className?: string;
  style?: CSSProperties;
}

/**
 * DescriptionList — 상세 화면의 「이름표 : 값」 묶음
 */
export declare function DescriptionList(
  props: DescriptionListProps,
): JSX.Element;
