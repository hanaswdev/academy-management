import type { ReactNode, JSX, CSSProperties, Ref, HTMLAttributes } from "react";

export type DateRange = {
  start: string;
  end: string;
  startTime?: string;
  endTime?: string;
};

export type DateMode =
  | "day"
  | "day-time"
  | "week"
  | "month"
  | "quarter"
  | "year"
  | "range"
  | "range-time";

/** 값 — 기간(range · range-time)은 DateRange · 나머지는 'YYYY-MM-DD' · 'YYYY-MM-DDTHH:MM' · 'YYYY-MM' · 'YYYY-Q1' · 'YYYY' */
export type DateValue = string | DateRange;

export type Holiday = {
  date: string;
  name: string;
};

export type Preset = {
  label: string;
  start: string;
  end: string;
};

export interface CalendarProps extends Omit<
  HTMLAttributes<HTMLDivElement>,
  | "mode"
  | "value"
  | "onChange"
  | "holidays"
  | "onViewChange"
  | "min"
  | "max"
  | "onDone"
  | "minuteStep"
  | "weekStart"
  | "weekendColor"
  | "presets"
  | "layout"
  | "label"
  | "className"
  | "style"
> {
  ref?: Ref<HTMLDivElement>;
  mode?: DateMode;
  value?: DateValue;
  /** 값 꼴은 mode 가 정한다 — string 이나 DateRange 하나만 받는 함수도 넘길 수 있다 */
  onChange?(v: DateValue): void;
  holidays?: Holiday[];
  /** 보는 달이 바뀔 때(year, month 1~12) — 그 해 공휴일을 불러올 때(useHolidays) · 달 · 분기 보기는 그 해 1월 · 해 보기(10년)는 부르지 않음 */
  onViewChange?: (year: number, month: number) => void;
  min?: string;
  max?: string;
  onDone?: () => void;
  minuteStep?: number;
  /** 한 주의 시작 — sun 일 ~ 토(기본) · mon 월 ~ 일 · 달력 줄 · 주 고르기 값(그 주 첫날)이 따름 */
  weekStart?: "sun" | "mon";
  /** 주말 색 — 일요일 빨강 · 토요일 파랑(기본 true) · 공휴일 빨강은 늘 */
  weekendColor?: boolean;
  presets?: boolean | Preset[];
  layout?: "grid" | "list";
  label?: ReactNode;
  className?: string;
  style?: CSSProperties;
}

/**
 * Calendar — 달력만 (DatePicker 안에서 씀, 화면에 바로 둘 수도 있음)
 */
export declare function Calendar(props: CalendarProps): JSX.Element;
