import type { RefObject } from "react";

/** 스크롤이 시작되면 true — Header 의 선 · 그림자 */
export declare function useScrolled(
  target?: RefObject<HTMLElement | null>,
  on?: boolean,
): boolean;
