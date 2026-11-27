import type { ReactNode, JSX, CSSProperties, Ref, HTMLAttributes } from "react";

export type PeriodMode = "day" | "week" | "month" | "quarter" | "year";

export interface PeriodNavProps extends Omit<
  HTMLAttributes<HTMLDivElement>,
  "className" | "style" | "onChange"
> {
  ref?: Ref<HTMLDivElement>;
  /** 한 칸의 단위 — 값 꼴은 DatePicker 와 같다(날 · 주 'YYYY-MM-DD'(주는 그 주 첫날) · 달 'YYYY-MM' · 분기 'YYYY-Q1' · 해 'YYYY') */
  mode?: PeriodMode;
  /** 지금 보는 기간 */
  value: string;
  onChange?: (value: string) => void;
  /** 넘길 수 있는 기간(오름차순) — 데이터가 있는 기간만 오갈 때. 없으면 한 단위씩(min · max 안) */
  options?: string[];
  /** 'YYYY-MM-DD' — 이 날이 든 기간까지(DatePicker min · max 와 같은 꼴) */
  min?: string;
  max?: string;
  /** 한 주의 시작 — sun 일 ~ 토(기본) · mon 월 ~ 일 · 주 값 · 「이번 주」가 따름 */
  weekStart?: "sun" | "mon";
  /** 묶음 이름(aria-label) — 「주 선택」 · 「기준 기간」 */
  label: string;
  /** md 두 줄(기간 16 굵게 + 보조 글 12 · 기본) · sm 한 줄 14(패널 헤더 · 도구 줄 · 보조 글 없음) */
  size?: "sm" | "md";
  /** 놓인 줄 폭을 채움 — 화살표가 양 끝 · 기간과 보조 글이 한 줄로 가운데(폰 띠) */
  fullWidth?: boolean;
  /** 기간 이름을 누르면 DatePicker 팝업으로 고름(기본 true) · options 가 있으면 그 밖의 기간은 고르지 않음 */
  picker?: boolean;
  /** 보조 글 — 이번 주 · 지난주 · 3주 전 · 2개월 후(기본 true · sm 은 없음) */
  relative?: boolean;
  /** 지금 기간이 아닐 때 돌아가기 버튼(오늘 · 이번 주 · 이번 달 · 이번 분기 · 올해 — outline sm) · 지금 기간이 options · min · max 밖이면 없음 */
  today?: boolean;
  /** 기간 이름을 바꿀 때 — 없으면 11월 16일 – 22일 · 2026년 11월 꼴(날 · 주는 올해가 아니면 해를 붙임) */
  format?: (value: string) => ReactNode;
  disabled?: boolean;
  className?: string;
  style?: CSSProperties;
}

/**
 * PeriodNav — 기간 넘기기. [‹ 기간 ›] 한 묶음 + 지금 기간으로 돌아가기 버튼.
 * ‹ › 는 한 단위(또는 options 이웃) · 끝이면 꺼짐 · ← → 키는 묶음 안 어디서나 한 기간씩 · 이름 칸은 aria-live 로 바뀐 기간을 읽음.
 * 바뀌는 내용은 ViewSwitch(onPrev · onNext)로 감싸면 폰에서 쓸어 넘김도 같은 방향으로 들어온다.
 * @param options  데이터가 있는 기간만 오갈 때 — 빈 기간을 건너뜀
 * @param today  다른 기간을 볼 때만 보임 — 폰은 떠 있는 바로 가기(FloatDock)를 따로 두면 주지 않음
 */
export declare function PeriodNav(props: PeriodNavProps): JSX.Element;
