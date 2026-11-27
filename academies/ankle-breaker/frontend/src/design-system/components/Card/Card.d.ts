import type { HTMLAttributes, ReactNode, JSX, Ref } from "react";

export interface CardProps extends Omit<
  HTMLAttributes<HTMLElement>,
  "title" | "width" | "height"
> {
  ref?: Ref<HTMLElement>;
  /** plain 패널(기본 — 흰 면 · 테두리 없음) · subtle 패널 안의 패널(bg-subtle 면) · outline 은 plain 의 옛 이름(같은 모습) */
  variant?: "plain" | "subtle" | "outline";
  /** 폰에서 화면 폭을 채우는 패널 — 모서리 없이 화면 끝까지 */
  flush?: boolean;
  title?: ReactNode;
  description?: ReactNode;
  /** 헤더 줄 오른쪽 버튼 */
  actions?: ReactNode;
  /** 패널 폭(숫자 = px · 글 = CSS 길이) — 놓인 칸을 넘지 않음 · 기본은 칸을 채움 */
  width?: number | string;
  /** 고정 높이 — 넘치면 패널 안 스크롤 */
  height?: number | string;
}

/** Card — 패널. 회색 화면 위 흰 면 · 테두리 없이 화면 바탕과 면 대비로 구분 · 그림자 없음(그림자는 떠 있는 것에만) */
export declare function Card(props: CardProps): JSX.Element;
