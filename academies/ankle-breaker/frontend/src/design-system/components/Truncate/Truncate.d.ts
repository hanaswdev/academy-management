import type { ReactNode, JSX, CSSProperties, Ref, HTMLAttributes } from "react";

export interface TruncateProps extends Omit<
  HTMLAttributes<HTMLSpanElement>,
  "mode" | "className" | "children" | "style"
> {
  ref?: Ref<HTMLSpanElement>;
  mode?: "ellipsis" | "fade";
  className?: string;
  children?: ReactNode;
  style?: CSSProperties;
}

/**
 * Truncate — 한 줄 글 끝 처리. 칸 폭까지 줄고 넘친 끝을 「…」 또는 흐림으로
 * @param mode  fade = 넘칠 때만 끝 24px 흐림(다 들어가면 흐림 없음)
 */
export declare function Truncate(props: TruncateProps): JSX.Element;
