import type { ReactNode, JSX, CSSProperties, Ref, HTMLAttributes } from "react";

export interface TableColumn<R> {
  label: ReactNode;
  key?: string;
  render?: (row: R) => ReactNode;
  width?: string;
  /** 글 · 상태 왼쪽 · 수량 오른쪽 · 가운데는 짧은 기호 · 상태 칸 */
  align?: "left" | "center" | "right";
  /** 긴 글 칸 — 줄을 바꿈(기본은 한 줄) */
  wrap?: boolean;
  /** 헤더를 눌러 정렬(key 칸) */
  sortable?: boolean;
}

/** 표 선 — horizontal 가로선 · grid 가로선 + 칸 사이 세로선 · none · vertical(grid 의 다른 이름) */
export type TableLine = "none" | "horizontal" | "grid" | "vertical";

export interface TableProps<R> extends Omit<
  HTMLAttributes<HTMLDivElement>,
  | "columns"
  | "rows"
  | "rowKey"
  | "empty"
  | "line"
  | "header"
  | "label"
  | "onRowClick"
  | "className"
  | "sort"
  | "onSort"
  | "selected"
  | "onSelectChange"
  | "selectionActions"
  | "stickyHeader"
  | "surface"
  | "hover"
  | "style"
> {
  ref?: Ref<HTMLDivElement>;
  columns: TableColumn<R>[];
  rows: R[];
  rowKey?: (row: R, i: number) => string | number;
  empty?: ReactNode;
  /** 선 — horizontal 줄 사이 가로선(기본) · vertical 가로선 + 칸 사이 세로선 · none 선 없음(선은 자리를 바꾸지 않음) */
  /** 선 — horizontal 가로선(기본) · grid 가로선 + 칸 사이 세로선 · none 없음(vertical 은 grid 의 다른 이름 — 같은 꼴) */
  line?: TableLine;
  /** tint 헤더 줄 면 --color-bg-table-head(기본) · plain 헤더 글자만 */
  header?: "plain" | "tint";
  label?: string;
  /** 줄을 누르면(상세 열기) — 줄 안 버튼 · 링크는 따로 · Enter · Space 로도 열림 */
  onRowClick?: (row: R) => void;
  /** 마우스 기기에서 본문 줄 올림 면(기본 true) — false 면 누르는 줄(onRowClick)에만 */
  hover?: boolean;
  className?: string;
  /** 정렬 — 주면 바깥에서 정함 · 없으면 표가 기억 · 같은 값은 원래 차례(내림에서도) · 글 칸은 숫자 순서(「2층」 < 「10층」) */
  sort?: { key: string; dir: "asc" | "desc" } | null;
  /** 정렬이 바뀔 때 — 주면 줄은 그대로 두고 알리기만(서버 정렬) */
  onSort?: (sort: { key: string; dir: "asc" | "desc" } | null) => void;
  /** 고른 줄 키 — 주면 앞 칸에 체크 · 헤더 「전체 선택」은 지금 줄만 켜고 끈다(쪽을 나눈 표에서 다른 쪽 고름은 남음) */
  selected?: (string | number)[];
  onSelectChange?: (keys: (string | number)[]) => void;
  /** 줄을 고르면 표 위에 뜨는 작업 줄의 행동 버튼들 — [고른 수 · 「선택 해제」](표가 붙임) ··· [이 버튼들](오른쪽 끝 · FilterBar 행동과 같은 자리).
   * 꼴은 Button size="sm" variant="outline", 주 행동 하나는 variant="secondary" */
  selectionActions?: ReactNode;
  /** 헤더 줄 고정 — 표가 세로 스크롤 칸이 되고 헤더 줄은 그 위에 붙는다 · 높이 상한은 화면 높이(상단 바 아래) · style 의 maxHeight 나 높이를 정한 칸(Card 등) 안이면 그 높이 · 줄이 적으면 내용 높이 */
  stickyHeader?: boolean;
  /** 화면 위에서 card 카드 꼴(기본 — 놓인 면 바탕 · 모서리 · 투명 테두리 1 · 첫 칸 글 = 카드 제목 선) · none 바탕 없음. 패널(Card · 모달 · 시트 · 드로어 · 팝오버 · 접히는 카드) 안에서는 둘 다 바탕 없이 둘레 테두리 1 · 불투명 헤더 줄(놓인 자리가 정함) */
  surface?: "card" | "none";
  style?: CSSProperties;
}

/**
 * Table — 표. 헤더 · 줄 사이 선(끝까지) · 칸은 줄을 바꾸지 않고 좁으면 표 안에서 가로 스크롤(넘친 쪽 가장자리 흐림) · 긴 글 칸만 wrap · 줄이 없으면 empty 한 줄.
 * @param columns  align — 글 · 상태 · 사번 · 전화는 왼쪽(기본) · 수량(건수 · 금액 · %)은 오른쪽 · 헤더는 칸과 같은 쪽 · 가운데는 짧은 기호 · 상태 칸
 * @param label  표 이름 — 화면 읽기 · 가로 스크롤 영역 이름(없으면 「표」)
 * @param onRowClick  줄을 누르면(상세 열기) — 줄 안 버튼 · 링크는 따로 · Enter · Space 로도 열림
 * 묶음 헤더 · 칸 합치기처럼 불규칙한 표는 <table className="ds-table ds-table--tint"> 를 직접 쓴다(누르는 줄은 tr 에 is-click · 헤더 면 없이는 ds-table--tint 를 뺌)
 */
export declare function Table<R>(props: TableProps<R>): JSX.Element;
