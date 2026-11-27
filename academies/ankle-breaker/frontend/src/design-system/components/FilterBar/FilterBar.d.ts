import type { JSX, CSSProperties, Ref, HTMLAttributes, ReactNode } from "react";

export interface FilterBarProps extends Omit<
  HTMLAttributes<HTMLDivElement>,
  "className" | "style"
> {
  ref?: Ref<HTMLDivElement>;
  /** 안의 칸 · 버튼 크기 — sm(기본) · md. 찾기 · 조건 칸(TextField · Dropdown · DatePicker · TimePicker)과 행동 버튼이 이 값 하나를 따른다(칸 · 버튼에 size 를 줘도 이 값 — 한 줄에 크기를 섞지 않음) */
  size?: "sm" | "md";
  /** 검색 필드 — TextField(type="search") · 폰에서는 한 줄 전체 */
  search?: ReactNode;
  /** 조건 칸 — Dropdown · Chip · DatePicker · 좁으면 다음 줄로 */
  children?: ReactNode;
  /** 오른쪽 끝 행동(내려받기 등) — Button variant="outline"(주 행동 하나는 secondary) · 표 작업 줄 행동과 같은 자리 · 같은 꼴 */
  actions?: ReactNode;
  className?: string;
  style?: CSSProperties;
}

/**
 * FilterBar — 표 · 목록 위 [찾기 | 조건 | 오른쪽 행동] 한 줄. 칸을 새로 만들지 않고 자리만 잡는다
 */
export declare function FilterBar(props: FilterBarProps): JSX.Element;
