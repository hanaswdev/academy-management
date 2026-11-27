import type { Shape } from "../../types";
import type { JSX, CSSProperties, Ref, HTMLAttributes } from "react";
import type { DropdownProps } from "../Dropdown/Dropdown";

export interface PaginationProps extends Omit<
  HTMLAttributes<HTMLDivElement>,
  | "className"
  | "size"
  | "shape"
  | "page"
  | "total"
  | "pageSize"
  | "onChange"
  | "onPageSizeChange"
  | "pageSizeOptions"
  | "showTotal"
  | "pageSizeSelect"
  | "pageSizeProps"
  | "group"
  | "variant"
  | "style"
> {
  ref?: Ref<HTMLDivElement>;
  /** 크기 — sm 32(기본 · 터치 36) · md 36(터치 44) — 페이지 번호 · 화살표 · 쪽 크기 고르기(Dropdown)에 물려줌 */
  size?: "sm" | "md";
  /** 모서리 — corner(기본) · round 알약. 한 줄에 놓이는 칸 · 버튼 · 세그먼트는 같은 shape */
  shape?: Shape;
  className?: string;
  page: number;
  total: number;
  pageSize?: number;
  onChange?: (page: number) => void;
  onPageSizeChange?: (size: number) => void;
  pageSizeOptions?: number[];
  showTotal?: boolean;
  pageSizeSelect?: boolean;
  /** 쪽 크기 고르기(Dropdown) 설정 — size · shape 를 물려받고 같은 키는 이것이 이김(value · onChange · options 는 Pagination 몫) */
  pageSizeProps?: Omit<
    Partial<DropdownProps>,
    "value" | "onChange" | "options"
  >;
  group?: number;
  /** 지금 쪽 — primary 대표색 채움(기본 · Button primary) · secondary 대표색 옅은 면(Button secondary) */
  variant?: "primary" | "secondary";
  style?: CSSProperties;
}

/**
 * ‹ = 이전 묶음의 끝 쪽 · › = 다음 묶음 첫 쪽 · « » = 처음 · 끝 (묶음 5쪽 · 칸이 좁으면 들어가는 만큼으로 줄임 — 칸 폭이 바뀌면 다시 잼)
 */
export declare function Pagination(props: PaginationProps): JSX.Element;
