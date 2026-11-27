import type {
  JSX,
  CSSProperties,
  Ref,
  AnchorHTMLAttributes,
  ReactNode,
} from "react";
import type { Tone } from "../../types";

export interface LinkProps extends Omit<
  AnchorHTMLAttributes<HTMLAnchorElement>,
  "className" | "style"
> {
  ref?: Ref<HTMLAnchorElement>;
  href: string;
  /** 새 창 — target · rel 을 붙이고 끝에 아이콘 · 화면 읽기에는 「(새 창)」 */
  external?: boolean;
  /** 밑줄 늘 보임 — 없으면 올림 · 포커스 때만(색만으로 링크가 드러나지 않는 곳 · 긴 본문) */
  underline?: boolean;
  /** primary 링크 색(기본) · neutral 둘레 글자색(줄 끝 · 표 칸처럼 링크인 것이 자리로 드러날 때) */
  tone?: Extract<Tone, "primary" | "neutral">;
  children: ReactNode;
  className?: string;
  style?: CSSProperties;
}

/**
 * Link — 문장 안 · 줄 끝 글자 링크. 버튼 모양 링크는 Button href
 */
export declare function Link(props: LinkProps): JSX.Element;
