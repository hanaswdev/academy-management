import type {
  KeyboardEvent,
  MouseEvent,
  ReactNode,
  JSX,
  CSSProperties,
  Ref,
  HTMLAttributes,
} from "react";
import type { Icon } from "../../types";

export interface ListItemProps extends Omit<
  HTMLAttributes<HTMLDivElement>,
  | "icon"
  | "leading"
  | "title"
  | "meta"
  | "subtitle"
  | "subMeta"
  | "trailing"
  | "chevron"
  | "expanded"
  | "depth"
  | "selected"
  | "size"
  | "action"
  | "onClick"
  | "children"
  | "className"
  | "style"
> {
  ref?: Ref<HTMLDivElement>;
  /** 앞 칸 아이콘 원(부서 · 종류 등 · 회색 채움 원 — 앞 칸 폭 PC 36 · 폰 44 · 그림은 지름의 절반) — leading 앞에 */
  icon?: Icon;
  /** 앞 칸 — 사진(Avatar) · 체크 등 */
  leading?: ReactNode;
  title: ReactNode;
  /** 제목 줄 오른쪽 끝 작은 글(시각 · 기한 · 내선) — 제목은 칸의 절반(최대 8em)을 지키고 넘치면 meta 가 「…」 */
  meta?: ReactNode;
  /** 부제 — 두 줄까지 「…」(subMeta 가 있으면 한 줄) */
  subtitle?: ReactNode;
  /** 부제 줄 오른쪽 끝(시각 meta 아래 결과 태그 · 배지 — 셰브런 없는 줄의 오른쪽 위아래 두 칸) — 줄지 않고 부제가 먼저 「…」. 셰브런이 있는 줄의 상태 표는 trailing(셰브런 앞 — 한 묶음으로 줄 높이 가운데) */
  subMeta?: ReactNode;
  trailing?: ReactNode;
  chevron?: boolean;
  expanded?: boolean;
  depth?: number;
  /** 고른 줄(여러 줄 고름) — 고름 층 8 · 올리면 10 · 누르면 12. 누르는 줄(onClick)이면 화면 읽기에 눌림 상태(aria-pressed)로 알림 · 주지 않은 줄은 고르는 줄이 아님. aria-pressed 를 직접 주면 그것이 이김(고름 면 없이 눌림 상태 — 줄 끝 체크가 상태를 보일 때) */
  selected?: boolean;
  /** @deprecated 받되 쓰지 않음 — 줄 모습은 하나(제목 14 · regular) */
  size?: "md" | "lg";
  /** 행동 줄 — 줄 전체가 행동(제목 · 앞 칸 아이콘이 그 색 · 셰브런 · 뒤 칸 없이): primary 대표색(「대상자 추가」 · 열기) · danger 위험(나가기 · 지우기 — 버튼 danger 와 같은 낱말) */
  action?: "primary" | "danger";
  onClick?: (
    e: MouseEvent<HTMLDivElement> | KeyboardEvent<HTMLDivElement>,
  ) => void;
  children?: ReactNode;
  className?: string;
  style?: CSSProperties;
}

/**
 * ListItem — 리스트 줄(줄 하나 + 슬롯을 쌓는 규칙). 앞 칸(icon 아이콘 원 · leading 사진 · 체크) · 제목(<small> 은 작은 보조 글) · 제목 줄 오른쪽 meta · 부제(두 줄까지 「…」) · 부제 줄 오른쪽 subMeta · 아래 칸(children — 태그 줄) · 뒤 칸 · 셰브런.
 * 줄 사이 선은 글 시작선부터 오른쪽 줄 여백 앞까지(앞 칸 밑으로 긋지 않음 · 단계가 다른 두 줄 사이는 덜 들여쓴 줄의 글 시작선부터). 줄 여백 · 높이 · 앞 칸은 놓인 곳(리스트 카드 · 카드 없는 묶음 · 옆 여백 목록 · 혼자)과 관계없이 하나(PC 한 줄 44 · 앞 칸 줄 60 / 폰 52 · 64) — 좌우만 놓인 곳이 정함. 앞 · 뒤 칸의 버튼 · 체크는 눌러도 onClick 으로 번지지 않음. 앞 칸 체크의 label 은 화면 읽기에만 남음.
 * 조직도는 depth(단계마다 32 들여씀) · expanded(제목 앞 셰브런 — 펼치면 아래로 · 줄 누름 = 펼치기) — 접고 펴기는 Collapse · 단이 깊은 고르기 나무는 Tree
 * 뒤 칸 컴포넌트(체크 · 라디오 · 스위치 · 태그 · 시각 글)의 오른쪽 끝은 줄 오른쪽 여백 선 · 셰브런은 획 오른쪽 끝이 그 선보다 2 안쪽(시각 보정) · 뒤 칸이 둘이면(태그 + 셰브런) 한 묶음으로 줄 높이 가운데.
 * 앞 칸은 폭이 하나인 칸(폰 44 · PC 36) — 아바타 · 아이콘 원은 칸 폭 · 체크 · 라디오 박스는 칸 가운데라 글 시작선이 모든 줄에서 같다
 */
export declare function ListItem(props: ListItemProps): JSX.Element;
