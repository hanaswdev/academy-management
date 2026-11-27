import type { ReactNode, JSX, CSSProperties, Ref, HTMLAttributes } from "react";
import type { Icon, Tone } from "../../types";

export interface TagProps extends Omit<
  HTMLAttributes<HTMLSpanElement>,
  "className" | "tone" | "size" | "children" | "icon" | "iconPosition" | "style"
> {
  ref?: Ref<HTMLSpanElement>;
  className?: string;
  /** 색 — 안 주면 gray. 값으로 색을 정할 때는 tone={statusTone(표, 값)}(표는 서비스가 한 번 만든 Record<string, Tone>) */
  tone?: Tone;
  size?: "sm" | "md";
  children?: ReactNode;
  /** 아이콘(react-icons/lu) */
  icon?: Icon;
  /** start 앞(뜻 · 기본) · end 뒤(방향 · 상태) */
  iconPosition?: "start" | "end";
  style?: CSSProperties;
}

export type StatusProps = Omit<TagProps, "icon" | "iconPosition">;

/**
 * Tag · Status — 보여 주기만. 색은 tone 하나(안 주면 gray) · 값 → 색 표는 도우미 statusTone(표, 값)으로 tone 에 넣는다
 */
export declare function Tag(props: TagProps): JSX.Element;

export declare function Status(props: StatusProps): JSX.Element;
