import type { HTMLAttributes, JSX, ReactNode, Ref } from "react";
import type { Icon } from "../../types";

export interface TreeNode {
  /** 마디 키 — 고름 · 펼침 값 */
  id: string | number;
  /** 이름 — 한 줄 「…」(잘렸을 때만 팝오버) */
  label: ReactNode;
  /** 줄 오른쪽 끝 표지 — 숫자 · 글이면 작은 Tag(인원 수 등) */
  meta?: ReactNode;
  /** 앞 아이콘 — Tree icon 대신 이 줄만(null 이면 빈 칸) */
  icon?: Icon | null;
  /** 하위 마디 — 있으면 셰브런 · 펼침 */
  children?: TreeNode[];
  disabled?: boolean;
}

/** 나무 선 — none(기본 · 들여쓰기만) · vertical(위 단 셰브런 가운데 세로선) · elbow(세로선 + 줄마다 가로 가지) · horizontal(줄 사이 선) */
export type TreeLine = "none" | "vertical" | "elbow" | "horizontal";

/** 하나 고르기(기본) 마디 id 또는 null · multiple 고른 끝 마디 id 배열 */
type TreeValue<M extends boolean> = M extends true
  ? (string | number)[]
  : string | number | null;

/** 지금 줄(multiple 만) — 마디 id 또는 null · 하나 고르기는 value 가 그 줄이라 받지 않음 */
type TreeActive<M extends boolean> = M extends true
  ? string | number | null
  : never;

/** 지금 줄이 바뀔 때(multiple 만) — 누른 마디 id · 마디 */
type TreeActiveChange<M extends boolean> = M extends true
  ? (id: string | number, node: TreeNode) => void
  : never;

export interface TreeProps<M extends boolean = false> extends Omit<
  HTMLAttributes<HTMLUListElement>,
  "onChange"
> {
  ref?: Ref<HTMLUListElement>;
  items: TreeNode[];
  /** 고른 마디 id · multiple 이면 고른 끝 마디 id 배열 */
  value?: TreeValue<M>;
  /** 하나 고르기: 줄을 누르면(고르기) — 하위가 있으면 함께 펼침 · 이미 고른 줄을 누르면 펼침 · 접힘만 바뀌고 부르지 않음. multiple: 고른 끝 마디 id 배열 · 누른 마디 */
  onChange?: (value: TreeValue<M>, node: TreeNode) => void;
  /** 체크(multiple)와 함께 쓰는 지금 줄 — 옆 패널에 보이는 줄 하나(고른 줄 면 · 화면 읽기 aria-current). 주면(또는 onActiveChange) 줄 누름 · Enter = 지금 줄(하위가 있으면 함께 펼침 · 지금 줄을 다시 누르면 펼침 · 접힘) · 셰브런 누름 = 펼침 · 접힘 · 박스 누름 · Space = 체크(셰브런 · 박스는 제 면). 주지 않으면 체크만 */
  active?: TreeActive<M>;
  /** 지금 줄이 바뀔 때 — 누른 마디 id · 마디(하나 고르기 onChange 와 같은 꼴) · 지금 줄을 다시 누르면 펼침 · 접힘만 바뀌고 부르지 않음 */
  onActiveChange?: TreeActiveChange<M>;
  /** 펼친 마디 id(바깥이 가질 때) */
  expanded?: (string | number)[];
  /** 처음 펼친 마디 id(안에서 가질 때) */
  defaultExpanded?: (string | number)[];
  onExpandedChange?: (ids: (string | number)[]) => void;
  /** 선 — none(기본) · vertical(세로선 · 아래 단 면과 9) · elbow(세로선이 마지막 자식 줄 가운데까지 + 줄마다 가로 가지) · horizontal(줄 사이 선 · 위 · 아래 두 줄 가운데 덜 들여쓴 줄의 셰브런 칸부터 · 맨 위 줄 위에는 없음). 꼴과 관계없이 줄 면 박스 · 들여쓰기 · 이름 자리는 같다 */
  line?: TreeLine;
  /** 체크박스로 여럿 고르기 — 셰브런 칸 바로 뒤 박스(줄 끝 자리 없음) · 위를 고르면 아래 끝 마디 전부 · 일부면 일부 표시 · 꺼진 마디는 빠짐. 하위가 있는 줄은 줄 누름 = 펼침 · 접힘 · 박스 누름(Space) = 고르기 · 끝 마디는 줄 누름도 고르기(active 를 쓰면 줄 누름은 지금 줄) */
  multiple?: M;
  /** 앞 아이콘(모든 줄) — 주면 아이콘 칸이 켜짐(셰브런 → 박스 → 아이콘 → 이름 · 칸 폭 고정) · 줄마다 바꾸려면 마디 icon */
  icon?: Icon;
  /** 경로 한 줄 — 스크롤 칸(ScrollArea 등) 안에 둘 때 내리면 맨 위에 보이는 줄의 지나온 위 단을 한 줄로 겹쳐 띄움(자리를 차지하지 않음 · 높이 = 줄 하나 · 넷을 넘으면 처음 · ⋯ · 끝 둘 · 칸을 누르면 그 줄로). Tree 는 스크롤을 갖지 않고 놓인 칸을 따름 */
  stickyPath?: boolean;
  /** 화면 읽기 이름 */
  label: string;
}

/**
 * Tree — 나무(부서 · 폴더 · 묶음). 줄 면 하나 = 동작 하나(셰브런 칸부터 줄 끝 — 누르면 고르기 + 펼치기 · 고른 줄을 다시 누르면 접기 · 끝 마디는 고르기만).
 * 줄 32(손가락 기기 44) · 한 단 24 = 셰브런 칸 · 줄 면은 줄 안 위 2 · 아래 1 을 비운 박스(이웃 면 사이 3) · 깊이 한도 없음(단마다 24 · 이름 한 줄 「…」 · 이름이 최소 폭에 닿으면 나무 안 가로 스크롤) · 표지는 줄 오른쪽 끝 · 폭 · 높이는 놓인 칸을 따름.
 * 하위 줄 묶음은 높이만 열리고(줄은 제자리) 셰브런이 90° 돈다(--transition-fold · 동작 줄이기면 바로).
 * 키보드: Enter · Space 누름(multiple 은 Space = 체크 · active 를 쓰면 Enter = 지금 줄) · → 펼침 / 첫 하위 · ← 접음 / 위 마디 · ↑↓ 보이는 줄 · Home · End.
 */
export declare function Tree<M extends boolean = false>(
  props: TreeProps<M>,
): JSX.Element;
