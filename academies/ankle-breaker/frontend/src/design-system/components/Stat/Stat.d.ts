import type { JSX, CSSProperties, Ref, HTMLAttributes, ReactNode } from "react";
import type { Tone } from "../../types";

export interface StatDelta {
  /** 차이 글(「12.4%」 · 「+320」) — 꼴은 쓰는 쪽이 정함 */
  value: ReactNode;
  direction: "up" | "down" | "flat";
  /** 결과 색(좋음 · 나쁨) — 방향 색을 덮는다. 없으면 ▲ upTone · ▼ downTone · 변동 없음 회색 */
  tone?: Tone;
}

export interface StatProps extends Omit<
  HTMLAttributes<HTMLDivElement>,
  "className" | "style"
> {
  ref?: Ref<HTMLDivElement>;
  label: ReactNode;
  value: ReactNode;
  /** 값 뒤 단위(「명」 · 「%」 · 「건」) */
  unit?: ReactNode;
  delta?: StatDelta;
  /** ▲ 증가 색 — 없으면 --color-chart-up(빨강) */
  upTone?: Tone;
  /** ▼ 감소 색 — 없으면 --color-chart-down(파랑) */
  downTone?: Tone;
  /** 숫자 크기 — md 24(기본) · lg 30 — 폰 20 · 22 */
  size?: "md" | "lg";
  className?: string;
  style?: CSSProperties;
}

/**
 * Stat — 숫자 요약 칸 하나. 여러 개는 Card 안이나 격자에 쓰는 쪽이 놓는다
 */
export declare function Stat(props: StatProps): JSX.Element;
