import type { ElementType } from "react";
import type { ButtonVariant } from "./components/Button/Button";

/** 아이콘 컴포넌트 — react-icons/lu 아이콘처럼 size · className · aria-hidden 을 받는다 */
export type Icon = ElementType;

/** 색 이름 — 역할 7 + 팔레트 8. 컴포넌트는 이 이름으로 design-system.css 의 색 짝(--tone-<이름>-*)을 고른다.
 * primary 대표색 채움 · secondary 대표색 옅은 면 · neutral = gray · success 초록 · warning 호박 · error 빨강 · info 파랑 */
export type Tone =
  | "primary"
  | "secondary"
  | "neutral"
  | "success"
  | "warning"
  | "error"
  | "info"
  | "red"
  | "amber"
  | "green"
  | "teal"
  | "blue"
  | "purple"
  | "pink"
  | "gray";

/** 뜻이 붙는 역할 이름 — 아이콘 · 읽어 주는 글이 붙는 tone */
export type ToneRole = Extract<
  Tone,
  "primary" | "secondary" | "neutral" | "success" | "warning" | "error" | "info"
>;

/** 모양 — corner 컴포넌트마다 제 모서리(기본) · round 알약(radius-full). 테두리 박스를 가진 조작 컴포넌트가 받는다 */
export type Shape = "corner" | "round";

/** 묶음 선 — none · horizontal(줄 사이 가로선) · vertical(하위 줄 왼쪽 세로선) */
export type Line = "none" | "horizontal" | "vertical";

/** 행동 자리 한 칸 — AppHeader · PageHeader 의 actions. 아이콘이 있으면 AppHeader 는 아이콘 버튼, 없으면 글 버튼 */
export type Action = {
  label: string;
  icon?: Icon;
  variant?: ButtonVariant;
  /** 아이콘 버튼 위 숫자 */
  badge?: number;
  onClick?: () => void;
};
