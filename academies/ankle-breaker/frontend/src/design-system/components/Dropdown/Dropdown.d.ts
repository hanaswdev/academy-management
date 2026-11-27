import type { Shape } from "../../types";
import type { ReactNode, JSX, CSSProperties, Ref, HTMLAttributes } from "react";

export interface Option {
  value: string;
  label: string;
  description?: string;
  /** 항목 앞 칸(Avatar · 아이콘) */
  leading?: ReactNode;
  group?: string;
  disabled?: boolean;
}

type DropdownValue<M extends boolean> = M extends true ? string[] : string;

export interface DropdownProps<M extends boolean = false> extends Omit<
  HTMLAttributes<HTMLDivElement>,
  | "className"
  | "shape"
  | "label"
  | "hint"
  | "error"
  | "required"
  | "options"
  | "value"
  | "defaultValue"
  | "onChange"
  | "multiple"
  | "display"
  | "clearable"
  | "searchable"
  | "size"
  | "variant"
  | "placeholder"
  | "disabled"
  | "allLabel"
  | "shortcut"
  | "onClick"
  | "aria-label"
  | "style"
> {
  ref?: Ref<HTMLDivElement>;
  /** 모서리 — corner(기본) · round 알약. 한 줄에 놓이는 칸 · 버튼 · 세그먼트는 같은 shape */
  shape?: Shape;
  /** 폼 제출 이름 — 고른 값을 숨은 입력으로 싣는다(여럿 고르기는 같은 이름 여러 값) */
  name?: string;
  className?: string;
  label?: ReactNode;
  hint?: ReactNode;
  error?: ReactNode;
  required?: boolean;
  /** 고를 것 — 고르기 칸(onClick)이면 빈 배열 */
  options: Option[];
  value?: DropdownValue<M>;
  defaultValue?: DropdownValue<M>;
  onChange?: (v: DropdownValue<M>) => void;
  multiple?: M;
  /** 여러 개 고른 값 — summary 「A 외 n」(기본) · chips 칸 안 칩 + × */
  display?: "summary" | "chips";
  /** 고른 값 지우기 × */
  clearable?: boolean;
  searchable?: boolean;
  size?: "sm" | "md" | "lg" | "xl";
  /** 면 꼴 — outline 테두리(기본 · 양식) · soft 회색 면(필터 줄 · FilterBar 안에서는 기본) */
  variant?: "outline" | "soft";
  placeholder?: string;
  disabled?: boolean;
  /** 여럿 고르기 「전체」 글(기본 「전체」) — 목록 맨 위 전체 고르기 줄 · 고를 수 있는 것을 모두 고르면 칸 글도 이것(「전체 부서」처럼) · 일부면 「A 외 n」 */
  /** 고르기 칸 — 주면 목록을 열지 않고 이것을 부름(모달 · 시트는 서비스가 염 · Enter · Space 도 · 화면 읽기 aria-haspopup dialog) · 칸 글은 value 글 그대로(고른 값 요약 · 없으면 placeholder) · 칸 모양 · 이름표 · 도움말 · 오류 · 셰브런은 그대로 */
  onClick?: () => void;
  allLabel?: string;
  /** 여럿 고르기 적용 · 닫기 단축키 mod+Enter — false 면 끔(기본 true) */
  shortcut?: boolean;
  /** label 이 없을 때의 이름 */
  "aria-label"?: string;
  style?: CSSProperties;
}

/**
 * Dropdown (Select · Combobox)
 * @param searchable  true = 검색 필드(Combobox)
 * @param multiple  닫을 때 한 번 적용 · 「A 외 n」
 * @param display  여러 개 고른 값 — summary 「A 외 n」(기본) · chips 칸 안 칩 + ×(줄이 넘치면 칸이 자람)
 * @param clearable  고른 값 지우기 × — TextField 와 같은 이름
 * 찾을 때는 처음 고를 수 있는 항목이 늘 강조되어 Enter 로 바로 고른다
 * @param size  TextField 와 같은 크기
 */
export declare function Dropdown<M extends boolean = false>(
  props: DropdownProps<M>,
): JSX.Element;
