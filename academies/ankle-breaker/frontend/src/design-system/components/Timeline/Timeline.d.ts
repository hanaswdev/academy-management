import type {
  JSX,
  CSSProperties,
  Ref,
  OlHTMLAttributes,
  ReactNode,
} from "react";
import type { Icon, Tone } from "../../types";

export interface TimelineItem {
  /** 시각 글(「11.18 14:02」) — 꼴은 쓰는 쪽이 정함 */
  time: ReactNode;
  title: ReactNode;
  description?: ReactNode;
  /** 점 색 — 상태 색 이름 · 없으면 gray */
  tone?: Tone;
  /** 점 대신 아이콘 원(react-icons/lu) */
  icon?: Icon;
}

export interface TimelineProps extends Omit<
  OlHTMLAttributes<HTMLOListElement>,
  "className" | "style"
> {
  ref?: Ref<HTMLOListElement>;
  /** 지난 것부터 또는 최근 것부터 — 차례는 쓰는 쪽이 정함 */
  items: TimelineItem[];
  /** sm = 설명 12 · 줄 사이 16 · md = 설명 14 · 줄 사이 24(기본) */
  size?: "sm" | "md";
  className?: string;
  style?: CSSProperties;
}

/**
 * Timeline — 지나간 기록 줄. 앞으로 할 단계는 Stepper
 */
export declare function Timeline(props: TimelineProps): JSX.Element;
