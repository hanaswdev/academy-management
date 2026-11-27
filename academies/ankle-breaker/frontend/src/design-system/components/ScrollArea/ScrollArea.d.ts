import type {
  CSSProperties,
  HTMLAttributes,
  JSX,
  ReactNode,
  Ref,
  RefObject,
} from "react";

export interface ScrollAreaProps extends HTMLAttributes<HTMLDivElement> {
  /** 감싸개(크기 · 배치를 받는 바깥 요소) */
  ref?: Ref<HTMLDivElement>;
  /** 스크롤 방향 — y 세로(기본) · x 가로 한 줄 · both 둘 다(표) */
  axis?: "y" | "x" | "both";
  /** 겹쳐 뜨는 핸들 — false 면 핸들 없이 바만 숨긴 칸(가로 한 줄 띠 · 경로 칸 · 넘친 쪽은 fade 로) */
  bar?: boolean;
  /** 넘친 쪽 가장자리 흐림 — 스크롤 칸 가장자리 표시(글 끝 처리로 쓰지 않음) · 스크롤하는 축 쪽만(가로 칸은 좌우 · 세로 칸은 위아래) */
  fade?: boolean;
  /** 처음 자리 — end 는 끝(가로 오른쪽 · 세로 아래)으로 맞춰 두고 내용이 바뀌어도 끝을 지킴(경로 칸) · 사용자가 끝에서 벗어나면 그 자리 */
  align?: "start" | "end";
  /** 핸들 길 위 여백 — 칸 안에 고정된 헤더(sticky)가 있으면 그 요소(높이가 바뀌면 따라감) 또는 px */
  top?: number | RefObject<HTMLElement | null>;
  /** 보는 칸(스크롤하는 요소) — scrollTo · 스크롤 자리 저장 */
  viewportRef?: Ref<HTMLDivElement>;
  /** 보는 칸 class — 안쪽 여백 · 배치 */
  viewportClassName?: string;
  /** 보는 칸 속성 — role · aria-label · tabIndex · onScroll · style */
  viewportProps?: HTMLAttributes<HTMLDivElement> & { style?: CSSProperties };
  children?: ReactNode;
}

/**
 * ScrollArea — 스크롤 칸. 네이티브 스크롤(휠 · 키보드 · 터치 · 읽기 도구)은 그대로 두고, 마우스 기기에서는 네이티브 바를 숨긴 뒤
 * 핸들을 내용 위에 겹쳐 그린다(트랙 투명 · 핸들만 · 자리를 차지하지 않아 배치를 밀지 않음). 터치는 기기 표시기.
 * 크기(height · max-height · flex)는 감싸개(className · style)에, 안쪽 여백은 보는 칸(viewportClassName)에 준다.
 */
export declare function ScrollArea(props: ScrollAreaProps): JSX.Element;
