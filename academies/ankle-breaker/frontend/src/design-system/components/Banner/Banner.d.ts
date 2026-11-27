import type { ReactNode, JSX, CSSProperties, Ref, HTMLAttributes } from "react";
import type { Icon, Tone } from "../../types";

export interface BannerProps extends Omit<
  HTMLAttributes<HTMLDivElement>,
  | "className"
  | "tone"
  | "title"
  | "description"
  | "action"
  | "onDismiss"
  | "icon"
  | "style"
> {
  ref?: Ref<HTMLDivElement>;
  className?: string;
  /** 색 — 옅은 면 · 테두리 · 아이콘 색(기본 info). info · success · warning · error 는 아이콘이 붙는다 */
  tone?: Tone;
  title: ReactNode;
  description?: ReactNode;
  /** 넣은 키로 동작 — href 링크 · onClick 누름 · detail 배너 아래로 펼침(「자세히」 ↔ 「접기」) */
  action?: {
    label: string;
    href?: string;
    onClick?: () => void;
    detail?: ReactNode;
  };
  onDismiss?: () => void;
  /** 앞 아이콘 — 없으면 tone 아이콘(info · success · warning · error 만) · false 면 없음 */
  icon?: Icon | false;
  style?: CSSProperties;
}

/**
 * Banner (Inline Message) — 화면 · 영역 안에 머무는 안내. 행동은 오른쪽(좁으면 글 아래 줄 오른쪽) · 왼쪽 시작(아이콘)은 배너 왼끝 12 — 입력 필드 글 시작선과 같은 선
 */
export declare function Banner(props: BannerProps): JSX.Element;
