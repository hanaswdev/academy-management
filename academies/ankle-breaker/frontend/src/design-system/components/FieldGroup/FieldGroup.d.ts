import type {
  ReactNode,
  JSX,
  CSSProperties,
  Ref,
  FieldsetHTMLAttributes,
} from "react";

export interface FieldGroupProps extends Omit<
  FieldsetHTMLAttributes<HTMLFieldSetElement>,
  | "label"
  | "description"
  | "error"
  | "orientation"
  | "children"
  | "className"
  | "style"
> {
  ref?: Ref<HTMLFieldSetElement>;
  /** 묶음 이름(legend) */
  label?: ReactNode;
  description?: ReactNode;
  /** 글이 있으면 묶음 오류 — 설명 자리에 */
  error?: ReactNode;
  /** vertical(기본) · horizontal(짧은 칸 짝) · inline(칸마다 이름표 왼쪽 9em) — 639 이하는 모두 세로 */
  orientation?: "vertical" | "horizontal" | "inline";
  children: ReactNode;
  className?: string;
  style?: CSSProperties;
}

/** FieldGroup — 양식 칸 묶음. 묶음 이름 · 설명 · 오류를 한 번 달고 안쪽 칸(TextField · Dropdown 등)을 놓는다 */
export declare function FieldGroup(props: FieldGroupProps): JSX.Element;
