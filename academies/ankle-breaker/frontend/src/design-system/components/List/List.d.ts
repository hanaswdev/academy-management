import type { ReactNode, JSX, CSSProperties, Ref, HTMLAttributes } from "react";
import type { Line } from "../../types";

/** 담는 꼴 */
type ListVariant = "plain" | "card" | "cards";
/** 묶음의 줄 선 — 줄마다 카드(cards)는 가로선이 없다(none · vertical) */
type ListLine<V extends ListVariant> = V extends "cards"
  ? Exclude<Line, "horizontal">
  : Line;

export interface ListProps<V extends ListVariant = "card"> extends Omit<
  HTMLAttributes<HTMLElement>,
  "title" | "line" | "size" | "children" | "className" | "style"
> {
  ref?: Ref<HTMLElement>;
  /** 담는 꼴 — card(기본) 한 카드(리스트 카드 하나 · 줄 사이 가로선) · cards 줄마다 카드(건 하나 = 카드 하나 · 사이 8 · 줄 사이 선 없음 · 하위 줄(depth)은 카드를 단계만큼 들여 놓음 — 카드 안 글 시작선 그대로) · plain 카드 없는 묶음 — 놓인 면 끝에서 끝(부모 폭 · 모서리 · 테두리 없음 · 줄 좌우 폰 16 · PC 24 · 올림 면 끝에서 끝). plain 은 시트 · 창 · 드로어 · 팝오버 몸통 안(놓인 곳이 옆 여백 목록으로 그림)과 좁은 패널 안에 쓴다 — 폰 화면 바탕에 화면 폭으로 두지 않는다. card · cards 는 List 가 카드를 그린다 — Card 로 감싸지 않는다 */
  variant?: V;
  /** 목록 제목(card · cards) — 날짜 · 부서 같은 묶음 이름도 이것 */
  title?: ReactNode;
  /** 제목 줄 오른쪽 행동(card · cards) — 「추가」 · 「전체 선택」 · 「전체 보기」 버튼 · 링크 */
  actions?: ReactNode;
  /** 제목 자리 — outside(기본) 카드 밖 위(글 시작 = 카드 안 줄 글 시작선) · inside 카드 안 맨 위 헤더 띠(card 만 · cards 는 늘 밖) */
  titlePosition?: "outside" | "inside";
  /** 카드 안 헤더 띠의 면 — tint(기본) 옅은 면(표 헤더와 같은 --color-bg-table-head) + 아래 선 · plain 면 없이 아래 선만 */
  header?: "tint" | "plain";
  /** 줄이 없을 때 카드 안에 보일 것(EmptyState 등) — 제목 · 행동 자리는 그대로 */
  empty?: ReactNode;
  /** 카드 아래 설명(card · cards) — 카드 밖 아래 8 · 글 시작은 카드 안 줄 글 시작선 · 보조 글 작은 글자(「90일마다 바꾸기를 권장」) */
  note?: ReactNode;
  /** 안의 줄 선 — 묶음이 정하고 하위 줄(depth)도 따른다(한 목록에 가로선과 세로선을 함께 두지 않음). 안 주면 놓인 꼴의 기본 — card · 패널 밖 plain 은 horizontal(글 시작선부터 · 단계가 다른 두 줄 사이는 덜 들여쓴 줄의 글 시작선) · 옆 여백 목록 · cards 는 없음. none 이면 선 없이(줄 여백은 같음) · vertical 은 하위 줄 왼쪽 세로선(위 줄 가로선 없음 · cards 는 들여 놓은 하위 카드 밖 틈 가운데). cards 는 none · vertical 만 */
  line?: ListLine<V>;
  /** @deprecated 받되 쓰지 않음 — 줄 높이는 안에 든 것이 정한다 */
  size?: "md" | "lg";
  children?: ReactNode;
  className?: string;
  style?: CSSProperties;
}

/**
 * List — ListItem 묶음(바깥 클래스 ds-list · card · cards 는 ds-listbox 가 감쌈). 담는 꼴 · 선 · 크기를 묶음에서 정한다.
 * 리스트 카드(card · cards)에는 줄만 둔다 — 세그먼트 · 찾기 · 「추가」는 카드 밖 위, 더 보기 · 페이지 번호는 카드 밖 아래. 카드 여백은 0 이고 줄이 여백을 가져 첫 줄 글 위 = 끝 줄 글 아래.
 * 줄 값: 폰 좌우 16 · 위아래 8 · 한 줄 52 · 앞 칸 44(그림 위아래 10) · 글까지 12 · 제목 ↔ 둘째 줄 4(두 줄 64) / PC 좌우 24 · 위아래 10 · 한 줄 44 · 앞 칸 36(그림 위아래 12) · 글까지 12.
 * 앞 칸은 폭이 하나인 칸 — 아바타 · 아이콘 원은 칸 폭(그림은 지름의 절반) · 체크 · 라디오 박스는 칸 가운데(글 시작선이 모든 줄에서 같음).
 * 줄 안 체크 · 라디오 · 스위치는 줄 높이에 들지 않는다(누르는 칸 44 는 줄 안에서 위아래로). 글이 세 줄 이상인 줄은 앞 칸 · 끝 칸 · 셰브런을 글 위 끝에 맞춘다(묶음이 재서 맞춤).
 * 앞 칸 그림(아이콘 원 · Avatar)이 있는 줄이 하나라도 있으면 모든 줄의 최소 높이가 앞 칸 줄 높이(그림 + 위아래)다 — 글이 여러 줄인 줄만 더 크다. ListItem 은 묶음 없이 혼자 써도 된다.
 * @param variant  card(같은 꼴 짧은 줄 · 설정 · 고르기) · cards(건마다 독립된 기록 · 제 상태나 행동) — 한 화면에 한 꼴
 * @param title  여러 묶음(날짜 · 부서)은 묶음마다 List 하나 + title · 묶음 사이 16 은 바깥 ds-stack
 */
export declare function List<V extends ListVariant = "card">(
  props: ListProps<V>,
): JSX.Element;
