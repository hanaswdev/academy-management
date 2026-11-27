import type {
  ButtonHTMLAttributes,
  ReactNode,
  JSX,
  CSSProperties,
  Ref,
  HTMLAttributes,
} from "react";
import type { Icon } from "../../types";

export interface FloatDockProps extends Omit<
  HTMLAttributes<HTMLDivElement>,
  "className" | "children" | "style"
> {
  ref?: Ref<HTMLDivElement>;
  className?: string;
  children?: ReactNode;
  style?: CSSProperties;
}

/**
 * FloatDock · FloatButton — 떠 있는 바로 가기. 오른쪽 아래 · 버튼마다 따로 뜨는 알약 · 아래 줄이 있으면 그 위 · 키보드가 열리면 숨김.
 * 맨 아래 버튼이 자리를 지키고, show 를 준 버튼은 값이 바뀔 때 뒤 버튼 밑에서 위로 미끄러져 나오고 들어감. 주 버튼(primary)는 맨 아래.
 * PageShell 안에 두면 본문 끝이 버튼 밑에 깔리지 않음.
 */
export declare function FloatDock(props: FloatDockProps): JSX.Element;

export interface FloatButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  ref?: Ref<HTMLButtonElement>;
  icon?: Icon;
  label: ReactNode;
  primary?: boolean;
  /** 주면 값이 바뀔 때 뒤 버튼 밑에서 미끄러져 나오고 들어감 */
  show?: boolean;
}

export declare function FloatButton(props: FloatButtonProps): JSX.Element;
