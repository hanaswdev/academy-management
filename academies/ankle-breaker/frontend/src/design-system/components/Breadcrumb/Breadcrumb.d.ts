import type { ReactNode, JSX, CSSProperties, Ref, HTMLAttributes } from "react";

export type Crumb = {
  label: ReactNode;
  href?: string;
  /** 누름 — 주소(href) 없이 주면 버튼으로 그린다 */
  onClick?: () => void;
};

export interface BreadcrumbProps extends Omit<
  HTMLAttributes<HTMLElement>,
  "className" | "items" | "maxItems" | "style"
> {
  ref?: Ref<HTMLElement>;
  className?: string;
  items: Crumb[];
  /** 보이는 칸 수 — 넘으면 첫 칸 · ⋯ · 끝 (maxItems - 1)칸 · 1 이면 ⋯ · 끝 칸(지금 화면)만 — ⋯ 를 누르면 모두(그 칸 안 가로 넘김 · 끝 맞춤 · 넘치는 동안 옆 쓸기는 경로가 먼저 받음) · 경로가 바뀌면 다시 접힘 */
  maxItems?: number;
  style?: CSSProperties;
}

/** Breadcrumb — 마지막 칸은 지금 화면(누르지 않음) · 칸이 모자라면 앞 칸이 먼저 줄고 지금 화면은 마지막에 */
export declare function Breadcrumb(props: BreadcrumbProps): JSX.Element;
