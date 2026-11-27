import type { ReactNode, JSX, CSSProperties, Ref, HTMLAttributes } from "react";

export interface TooltipProps extends Omit<
  HTMLAttributes<HTMLSpanElement>,
  "content" | "placement" | "children" | "className" | "style"
> {
  ref?: Ref<HTMLSpanElement>;
  /** 풍선 글(짧게 한 줄) */
  content: ReactNode;
  /** top(기본) · bottom · left · right — 화면이나 가장 가까운 자르는 칸(스크롤 칸 · 모달 몸통) 밖으로 나가면 반대쪽 */
  placement?: "top" | "bottom" | "left" | "right";
  children: ReactNode;
  className?: string;
  style?: CSSProperties;
}

/** Tooltip — 풍선 도움말. 올림 · 포커스에 뜨고 Esc · 벗어나면 사라진다. 꼭 알아야 하는 내용은 넣지 않는다 */
export declare function Tooltip(props: TooltipProps): JSX.Element;
