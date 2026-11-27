import type { ReactNode, JSX, CSSProperties, Ref, HTMLAttributes } from "react";

export interface LoadingProps extends Omit<
  HTMLAttributes<HTMLDivElement>,
  | "loading"
  | "type"
  | "size"
  | "label"
  | "preset"
  | "children"
  | "className"
  | "style"
> {
  ref?: Ref<HTMLDivElement>;
  loading: boolean;
  type?: "spinner" | "skeleton" | "overlay";
  size?: "sm" | "md" | "lg";
  label?: string;
  preset?: "list" | "card" | "text";
  children?: ReactNode;
  className?: string;
  style?: CSSProperties;
}

/**
 * Loading — 0.3초 지나도 안 끝나면 표시
 * 한번 보이면 최소 0.5초 유지 · 뼈대 · 원 → 내용은 겹쳐 바뀜 · 다시 받는 동안(이미 내용을 보였으면) 내용은 그대로 두고 위에 가는 진행 바
 */
export declare function Loading(props: LoadingProps): JSX.Element;
