import type { Shape } from "../../types";
import type {
  ReactNode,
  RefObject,
  JSX,
  CSSProperties,
  Ref,
  ButtonHTMLAttributes,
} from "react";
import type { DateMode, Preset, DateRange, Holiday } from "./Calendar";

interface DatePickerBase extends Omit<
  ButtonHTMLAttributes<HTMLButtonElement>,
  | "className"
  | "opener"
  | "shape"
  | "label"
  | "hint"
  | "error"
  | "required"
  | "mode"
  | "value"
  | "onChange"
  | "holidays"
  | "onViewChange"
  | "min"
  | "max"
  | "size"
  | "variant"
  | "placeholder"
  | "disabled"
  | "minuteStep"
  | "weekStart"
  | "weekendColor"
  | "presets"
  | "layout"
  | "trigger"
  | "nav"
  | "needConfirm"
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
  holidays?: Holiday[];
  /** 보는 달이 바뀔 때(year, month 1~12) — 그 해 공휴일을 불러올 때(useHolidays) · 달 · 분기 보기는 그 해 1월 · 해 보기(10년)는 부르지 않음 */
  onViewChange?: (year: number, month: number) => void;
  min?: string;
  max?: string;
  size?: "sm" | "md" | "lg" | "xl";
  /** 면 꼴 — outline 테두리(기본 · 양식) · soft 회색 면(필터 줄 · FilterBar 안에서는 기본) */
  variant?: "outline" | "soft";
  placeholder?: string;
  disabled?: boolean;
  /** 칸(또는 trigger) 양옆에 이전 · 다음 버튼 — PeriodNav 와 한 구현 · mode 의 한 단위(날 · 주 · 달 · 분기 · 해 · 기간 길이)만큼 값을 옮김 · ← → 키도 · min · max 를 넘는 쪽은 꺼짐 */
  nav?: boolean;
  /** 「확인」(mod+Enter)에서 onChange 를 한 번 부르고 닫기(STYLE 9.2) — 기본: 기간 · 시각이 든 mode 는 true · 값 하나 mode 는 false(고르면 닫힘) */
  needConfirm?: boolean;
  minuteStep?: number;
  /** 한 주의 시작 — sun 일 ~ 토(기본) · mon 월 ~ 일 · 달력 줄 · 주 고르기 값(그 주 첫날)이 따름 */
  weekStart?: "sun" | "mon";
  /** 주말 색 — 일요일 빨강 · 토요일 파랑(기본 true) · 공휴일 빨강은 늘 */
  weekendColor?: boolean;
  presets?: boolean | Preset[];
  layout?: "grid" | "list";
  /** 여는 꼴 셋(opener)에 없는 꼴 — 서비스 버튼으로 열기 · 팝업 자리는 ref 를 붙인 버튼 기준 · text = 칸에 보일 글(없으면 "") */
  trigger?: (s: {
    open: boolean;
    text: string;
    toggle: () => void;
    ref: RefObject<HTMLElement | null>;
  }) => ReactNode;
  style?: CSSProperties;
}

/** 값 꼴은 mode 가 정한다 — 기간(range · range-time)은 DateRange, 나머지는 글 */
export type DatePickerProps = DatePickerBase &
  (
    | {
        mode?: Exclude<DateMode, "range" | "range-time">;
        value?: string;
        onChange?: (v: string) => void;
      }
    | {
        mode: "range" | "range-time";
        value?: DateRange;
        onChange?: (v: DateRange) => void;
      }
  );

/**
 * DatePicker
 * @param mode  값 'YYYY-MM-DD'(주는 그 주 첫날 — weekStart) · 'YYYY-MM-DDTHH:MM'(day-time · min 도 같은 꼴) · 'YYYY-MM' · 'YYYY-Q1' · 'YYYY'
 * @param minuteStep  day-time · range-time 시각 분 간격(기본 10) — 시각 다이얼 · 휠 · 숫자 입력은 STYLE 9.2
 * @param layout  달 · 분기 · 해 — grid = 칸 · list = 이번 기간부터 거꾸로 ✓ 목록(조회 기간)
 * @param presets  기간 빠른 선택(range · range-time) — true = 오늘 · 1주일 · 1개월 · 3개월(오늘까지)
 * @param value  'YYYY-MM-DD'
 * @param holidays  서버가 넘김(useHolidays · STYLE 9.2)
 * @param trigger  입력 필드 대신 서비스 버튼으로 열기 — 팝업 자리는 그 버튼(ref) 기준 · Esc 로 닫거나 고르면 포커스가 그 버튼으로
 */
export declare function DatePicker(props: DatePickerProps): JSX.Element;
