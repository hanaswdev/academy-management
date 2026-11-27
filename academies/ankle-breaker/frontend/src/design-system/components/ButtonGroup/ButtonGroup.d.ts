import type { Shape } from "../../types";
import type { HTMLAttributes, JSX, Ref } from "react";

export interface ButtonGroupProps extends Omit<
  HTMLAttributes<HTMLDivElement>,
  "width"
> {
  ref?: Ref<HTMLDivElement>;
  /** 안 버튼 모서리 — corner 버튼마다(기본) · round 모두 알약(양 끝 알약) */
  shape?: Shape;
  /** horizontal 가로(기본) · vertical 세로 */
  orientation?: "horizontal" | "vertical";
  /** 묶음이 놓인 칸 폭을 채움 — 칸은 Button grow 를 준 것이 남는 폭을 채우고, grow 칸이 없으면 글이 있는 칸들이 폭을 똑같이 나눔(아이콘만 있는 칸은 제 폭) */
  fullWidth?: boolean;
  /** 묶음 폭(숫자 = px · 글 = CSS 길이) — 칸 나눔은 fullWidth 와 같음 */
  width?: number | string;
}

/**
 * ButtonGroup — 붙은 버튼 묶음. 붙이기 · 사이 선 · 양 끝 모서리만 맡고, 아이콘 · 크기는 안쪽 Button 마다 정한다.
 * 묶음 이름(aria-label) 필수 · 묶음에는 ghost 를 쓰지 않는다(가장자리가 없어 묶음으로 읽히지 않음).
 */
export declare function ButtonGroup(props: ButtonGroupProps): JSX.Element;
