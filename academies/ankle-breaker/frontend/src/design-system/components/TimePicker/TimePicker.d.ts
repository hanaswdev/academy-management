import type { Shape } from "../../types";
import type {
  ReactNode,
  JSX,
  CSSProperties,
  Ref,
  ButtonHTMLAttributes,
} from "react";

export interface TimePickerProps extends Omit<
  ButtonHTMLAttributes<HTMLButtonElement>,
  | "className"
  | "opener"
  | "shape"
  | "label"
  | "hint"
  | "error"
  | "required"
  | "value"
  | "onChange"
  | "minuteStep"
  | "min"
  | "size"
  | "variant"
  | "placeholder"
  | "disabled"
  | "style"
> {
  ref?: Ref<HTMLButtonElement>;
  /** 모서리 — corner(기본) · round 알약. 한 줄에 놓이는 칸 · 버튼 · 세그먼트는 같은 shape */
  shape?: Shape;
  /** 여는 꼴 — field 입력 필드 · 끝 아이콘(기본) · button 테두리 버튼 · 앞 아이콘 + 값 · text 테두리 없는 글 · 앞 아이콘(셰브런 없음). 이 셋에 없는 꼴만 trigger */
  opener?: "field" | "button" | "text";
  className?: string;
  label?: ReactNode;
  hint?: ReactNode;
  error?: ReactNode;
  required?: boolean;
  /** 'HH:MM'(24시간) */
  value?: string;
  onChange?: (v: string) => void;
  minuteStep?: number;
  /** 'HH:MM' — 이보다 이른 시각은 고를 수 없음 */
  min?: string;
  size?: "sm" | "md" | "lg" | "xl";
  /** 면 꼴 — outline 테두리(기본 · 양식) · soft 회색 면(필터 줄 · FilterBar 안에서는 기본) */
  variant?: "outline" | "soft";
  placeholder?: string;
  disabled?: boolean;
  style?: CSSProperties;
}

/**
 * TimePicker — 시각 칸 · 고르는 창은 취소 · 확인. 폰은 가운데 모달 · 넓은 화면은 칸 아래 팝업(STYLE 9.2 · 9.4)
 * @param value  'HH:MM'(24시간)
 * @param minuteStep  1 · 5 · 10 · 15 · 30 — 친 숫자도 이 간격 · min 으로 맞춘다
 * @param min  'HH:MM' — 이보다 이른 시각은 고를 수 없음
 */
export declare function TimePicker(props: TimePickerProps): JSX.Element;
