import type { ReactNode, JSX, CSSProperties, Ref, HTMLAttributes } from "react";

export interface CollapseProps extends Omit<
  HTMLAttributes<HTMLDivElement>,
  "open" | "className" | "children" | "style"
> {
  ref?: Ref<HTMLDivElement>;
  open?: boolean;
  /** 접힌 동안 내용을 그리지 않음 — 펼칠 때 그린 뒤 높이 움직임 · 접는 움직임이 끝나면 걷어 냄. children 에 함수를 주면 그릴 때만 부름 */
  unmount?: boolean;
  /** 움직임 없이 바로 펼치고 접음(줄이 아주 많은 가지 등) */
  instant?: boolean;
  className?: string;
  children?: ReactNode | (() => ReactNode);
  style?: CSSProperties;
}

/** Collapse — 칸이 생기고 없어질 때 높이를 부드럽게(접힌 동안은 inert) · 펼침 · 접힘 움직임의 한 곳(높이만 0 → 내용 높이로 열림 · 내용은 제자리 · 시간은 --transition-fold — 내용 높이 240 까지 300ms · 더 길면 늘려 500ms 에서 멈춤 · 동작 줄이기면 바로) */
export declare function Collapse(props: CollapseProps): JSX.Element;
