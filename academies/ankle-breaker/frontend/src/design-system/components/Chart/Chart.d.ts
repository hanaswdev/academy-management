import type { JSX, CSSProperties, Ref, HTMLAttributes } from "react";

/** 계열 하나 — data 는 categories 와 같은 차례(null 은 값 없음 · 선이 끊김) */
export interface ChartSeries {
  name: string;
  data: (number | null)[];
  /** 뜻이 있는 색만(없으면 차례 색 — blue · green · purple · amber · teal · red, 일곱째부터 연하게) */
  color?: string;
  /** 점선(계획 · 목표) — 라인만 · 면 없이 */
  dash?: boolean;
  /** 바 multiple + stacked — 이름이 같은 계열끼리 한 묶음으로 쌓음(없으면 계열 이름) */
  stack?: string;
  /** 바 위 표시(바) — plan 칸을 잇는 점선 + 칸마다 점(계획 · 색 없으면 --color-chart-plan) · target 칸마다 바 묶음 폭의 선(전기 · 색 없으면 --color-chart-other). 바로 그리지 않고 축 · 툴팁 · 범례에 든다. 라인에서 plan 은 dash 와 같음 */
  mark?: "plan" | "target";
  /** 오른쪽 축(라인) — 단위가 다른 값. 눈금 단위는 rightUnit */
  axis?: "left" | "right";
  /** 범례에서 꺼진 채 시작(라인 · 바 · 계열이 둘 이상일 때) — 축은 켜진 계열 값으로 */
  defaultHidden?: boolean;
}

/** 다섯 종류가 같은 이름으로 받는 설정 */
interface ChartCommonProps {
  className?: string;
  style?: CSSProperties;
  /** 칸 이름 */
  categories: string[];
  series: ChartSeries[];
  /** 값 표시 — tooltip(올린 칸 툴팁) · hover(올린 칸 숫자) · none */
  values?: "tooltip" | "hover" | "none";
  /** 범례 자리 */
  legend?: "top" | "bottom" | "none";
  /** 범례 줄 정렬 */
  legendAlign?: "start" | "center" | "end";
  /** 값 뒤 단위 — 눈금(맨 위) · 툴팁 · 숫자 공통 */
  unit?: string;
  /** 그림 박스(role="group")의 요약 이름 */
  label: string;
}

/** 기준선 — 값 자리에 점선 하나와 이름(목표 · 평균) */
export interface ChartReference {
  value: number;
  label?: string;
}

/** 축이 있는 종류(라인 · 바)의 설정 — 계열이 둘 이상이면 범례를 눌러 끄고 켠다 */
interface ChartAxisProps {
  xAxis?: boolean;
  yAxis?: boolean;
  /** 그리드 — y(가로 선) · x(세로 선) · both · none. 기본은 값 눈금선(라인 · 세로 바 y · 가로 바 x) */
  grid?: "y" | "x" | "both" | "none";
  /** 그림 높이 — sm 200 · md 240(기본) · lg 280 · 숫자면 그 px */
  height?: "sm" | "md" | "lg" | number;
  /** 기준선 하나 또는 여럿 — 축은 기준선까지 담는다 */
  reference?: ChartReference | ChartReference[];
  /** 마지막 칸(가장 최근) 이름을 지금 칸 이름처럼 또렷하게 — 올린 칸이 없을 때 */
  markLast?: boolean;
  /** 밖에서 정한 지금 칸(categories 번호 · null 은 없음) — 띠 · 굵은 칸 이름 · 툴팁. 주면 올림 · 화살표는 onActiveChange 로 알리기만(고르기 규칙 · 여러 카드 맞추기는 서비스가) */
  active?: number | null;
  /** 지금 칸이 바뀔 때(올림 · 손가락 · 화살표 · 나감 null) */
  onActiveChange?: (index: number | null) => void;
  /** 칸을 누름 · Enter · Space */
  onPick?: (index: number) => void;
}

export interface LineChartProps
  extends
    ChartCommonProps,
    ChartAxisProps,
    Omit<
      HTMLAttributes<HTMLElement>,
      | "area"
      | "className"
      | "style"
      | "categories"
      | "series"
      | "values"
      | "legend"
      | "legendAlign"
      | "unit"
      | "label"
      | "xAxis"
      | "yAxis"
      | "grid"
      | "height"
      | "reference"
    > {
  ref?: Ref<HTMLElement>;
  /** 선 아래 면 — none(선만) · solid(반투명) · gradient(위 진함 → 바닥 투명) */
  area?: "none" | "solid" | "gradient";
  /** 오른쪽 축(series[].axis "right") 값 단위 — 없으면 unit */
  rightUnit?: string;
}

/**
 * 라인(에리어) — 점을 곧은 선으로 잇는다(곡선 보간 없음)
 */
export declare function LineChart(props: LineChartProps): JSX.Element;

export interface BarChartProps
  extends
    ChartCommonProps,
    ChartAxisProps,
    Omit<
      HTMLAttributes<HTMLElement>,
      | "orientation"
      | "multiple"
      | "stacked"
      | "negative"
      | "stackShade"
      | "stackColor"
      | "colors"
      | "fill"
      | "className"
      | "style"
      | "categories"
      | "series"
      | "values"
      | "legend"
      | "legendAlign"
      | "unit"
      | "label"
      | "xAxis"
      | "yAxis"
      | "grid"
      | "height"
      | "reference"
    > {
  ref?: Ref<HTMLElement>;
  /** 바 방향 */
  orientation?: "vertical" | "horizontal";
  /** 계열을 칸 안에 나란히 — stacked 와 함께면 series[].stack 이 같은 것끼리 한 묶음 */
  multiple?: boolean;
  /** 묶음 안에서 쌓음 */
  stacked?: boolean;
  /** 0 아래 값을 0 아래로 그림(끄면 0 으로 봄) */
  negative?: boolean;
  /** 쌓임 색 — 같은 묶음은 한 색, 층마다 그 % 씩 연하게(기본 25 · 가장 연한 층도 25% 는 남김) */
  stackShade?: number;
  /** 쌓은 조각 색 — shade(묶음 한 색을 층마다 연하게 · 기본) · series(조각마다 계열 색) */
  stackColor?: "shade" | "series";
  /** 칸마다 바 색(categories 차례 · 빈 칸은 계열 색) — 묶음이 하나일 때(나란히 묶음은 계열 색). 쌓으면 그 색을 층마다 연하게 · 차트 토큰(--color-chart-*)으로 */
  colors?: (string | null | undefined)[];
  /** 바 안 채움 — gradient(값 끝 진함 → 바닥 옅음) · colored(한 색) */
  fill?: "gradient" | "colored";
}

/**
 * 바 — multiple · stacked · negative 는 서로 따로 켠다(셋 다 끄면 첫 계열만 그리는 regular)
 */
export declare function BarChart(props: BarChartProps): JSX.Element;

export interface PieChartProps
  extends
    ChartCommonProps,
    Omit<
      HTMLAttributes<HTMLElement>,
      | "size"
      | "fill"
      | "className"
      | "style"
      | "categories"
      | "series"
      | "values"
      | "legend"
      | "legendAlign"
      | "unit"
      | "label"
    > {
  ref?: Ref<HTMLElement>;
  /** 링 지름(px) */
  size?: number;
  /** 조각 채움 — gradient(안쪽 옅음 → 바깥 진함) · colored(한 색) */
  fill?: "gradient" | "colored";
  /** 조각마다 색(categories 차례 · 빈 칸은 차례 색 — 정한 색과 같은 차례 색은 건너뜀) — 차트 토큰(--color-chart-*)으로 */
  colors?: (string | null | undefined)[];
  /** 「기타」 조각의 칸 이름 — 그 조각은 --color-chart-other(회색) · 차례 색에서 빠짐 */
  other?: string;
  /** 가운데 글(올린 조각이 없을 때) — 없으면 계열 이름(또는 「합계」)과 합계. value 가 숫자면 unit 을 붙여 적음 */
  center?: { label?: string; value?: number | string | null };
  /** 전체 값 — 주면 data 의 null 칸은 전체에서 아는 값을 뺀 몫을 똑같이 나눈 조각(값 · 비중 글자는 「–」 · 숫자를 숨긴 칸) · 가운데 합계도 이 값 */
  total?: number;
  /** 밖에서 정한 지금 조각(categories 번호 · null 은 없음) — 주면 올림 · 화살표는 onActiveChange 로 알리기만(표 줄 연동 · 눌러 잠금은 서비스가) */
  active?: number | null;
  /** 지금 조각이 바뀔 때(올림 · 손가락 · 화살표 · 나감 null) */
  onActiveChange?: (index: number | null) => void;
  /** 조각을 누름 · Enter · Space */
  onPick?: (index: number) => void;
}

/**
 * 파이(도넛) — 첫 계열 값을 categories 조각으로(0 이하 값은 그리지 않음). 가운데는 합계, 올린 조각이 있으면 그 조각
 */
export declare function PieChart(props: PieChartProps): JSX.Element;

export interface DumbbellChartProps
  extends
    ChartCommonProps,
    Omit<
      HTMLAttributes<HTMLElement>,
      | "xAxis"
      | "yAxis"
      | "grid"
      | "className"
      | "style"
      | "categories"
      | "series"
      | "values"
      | "legend"
      | "legendAlign"
      | "unit"
      | "label"
    > {
  ref?: Ref<HTMLElement>;
  /** 위 눈금 줄(0 · 25 · 50 · 75 · 100) */
  xAxis?: boolean;
  /** 줄 이름 칸 */
  yAxis?: boolean;
  /** x 면 25 · 50 · 75 세로선 */
  grid?: "x" | "none";
}

/**
 * 덤벨 — 줄마다 첫 · 둘째 계열 두 값을 0 ~ 100 축 위 두 점과 잇는 선으로 · 오른쪽 칸은 차이
 */
export declare function DumbbellChart(props: DumbbellChartProps): JSX.Element;

export interface HeatmapChartProps
  extends
    ChartCommonProps,
    Omit<
      HTMLAttributes<HTMLElement>,
      | "xAxis"
      | "yAxis"
      | "className"
      | "style"
      | "categories"
      | "series"
      | "values"
      | "legend"
      | "legendAlign"
      | "unit"
      | "label"
    > {
  ref?: Ref<HTMLElement>;
  /** 위 칸 이름 줄 */
  xAxis?: boolean;
  /** 줄 이름 칸 */
  yAxis?: boolean;
  /** 색 단계 값 범위 [최소, 최대] — 주면 그 범위를 다섯 단계로 고르게(0 ~ 100 이면 0 ~ 20 · 20 ~ 40 …) · 범례 구간도 그 값 · 범위 밖 값은 끝 단계 · 안 주면 그림 안 값의 최소 ~ 최대 */
  range?: [number, number];
  /** 밖에서 정한 지금 칸(row = series 번호 · col = categories 번호 · null 은 없음) — 주면 올림 · 포커스는 onActiveChange 로 알리기만 */
  active?: { row: number; col: number } | null;
  /** 지금 칸이 바뀔 때(올림 · 포커스 · 나감 null) */
  onActiveChange?: (cell: { row: number; col: number } | null) => void;
  /** 칸을 누름 · Enter · Space */
  onPick?: (cell: { row: number; col: number }) => void;
}

/**
 * 히트맵 — 줄 = 계열, 칸 = categories. 값의 자리(최소 ~ 최대)를 다섯 단계로 연하게(가장 옅은 단계도 그 색 32%).
 * 범례 단계에 올리거나 누르면(고정) 그 단계 칸만 또렷하고 나머지는 흐려진다
 */
export declare function HeatmapChart(props: HeatmapChartProps): JSX.Element;

/** 범례 한 칸 */
export interface ChartLegendItem {
  /** 끄고 켤 때 알아보는 값(없으면 label) */
  key?: string | number;
  label: string;
  /** 표지 색 — 계열 색과 같게 */
  color: string;
  /** 표지 — box 칸(기본) · line 선 · dash 점선(계획 · 목표) · dot 점 */
  mark?: "box" | "line" | "dash" | "dot";
  /** 누를 수 없는 표시 항목(칸 색 묶음 등) */
  static?: boolean;
}

export interface ChartLegendProps extends Omit<
  HTMLAttributes<HTMLUListElement>,
  "className" | "style" | "hidden" | "onToggle" | "onSelect"
> {
  ref?: Ref<HTMLUListElement>;
  items: ChartLegendItem[];
  /** 꺼진 항목의 key */
  hidden?: (string | number)[] | ReadonlySet<string | number>;
  /** 주면 항목이 버튼 — 누르면 그 key · 켜진 것이 하나면 끌 수 없음 */
  onToggle?: (key: string | number) => void;
  /** 고르는 범례 — 고른 항목 key(눌린 모양 · 히트맵 단계) */
  selected?: string | number | null;
  /** 주면 항목이 고르는 버튼 — 누르면 그 key, 고른 것을 다시 누르면 null(onToggle 보다 앞) */
  onSelect?: (key: string | number | null) => void;
  /** 고르는 범례에 마우스를 올리거나 포커스 — 그 key · 나가면 null */
  onHover?: (key: string | number | null) => void;
  align?: "start" | "center" | "end";
  className?: string;
  style?: CSSProperties;
}

/**
 * 차트 범례 — 차트 다섯이 쓰는 범례 줄을 서비스가 직접 그린 차트에도
 */
export declare function ChartLegend(props: ChartLegendProps): JSX.Element;
