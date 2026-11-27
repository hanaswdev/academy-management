import type { JSX, CSSProperties, Ref, HTMLAttributes, ReactNode } from "react";

export interface ShowMoreProps extends Omit<
  HTMLAttributes<HTMLDivElement>,
  "className" | "style"
> {
  ref?: Ref<HTMLDivElement>;
  /** 더 보기 — 서버에서 다음 묶음을 받거나(이어 받기) 이미 받은 줄을 더 그림(펼치기) */
  onMore: () => void;
  /** 주면 펼친 뒤(expanded) 「접기」 — 받은 줄을 다 펼친 목록 */
  onLess?: () => void;
  /** 다 펼침 — onLess 와 함께 「접기」로 바뀜 */
  expanded?: boolean;
  /** 받는 중 — 버튼 안 Spinner · 누름 막음(글 그대로) */
  loading?: boolean;
  /** 남은 수 — 주면 「12건 더 보기」 · 모르면(이어 받기) 「더 보기」 */
  count?: number;
  /** 남은 수 단위 — 건(기본) · 개 · 명 */
  unit?: string;
  /** outline 패널 밖 · 목록 아래(기본) · ghost 패널 · 표 안 끝 줄 */
  variant?: "outline" | "ghost";
  /** md 패널 밖(기본) · sm 패널 · 표 안 */
  size?: "sm" | "md";
  /** 글 바꾸기 — 「이전 기록 더 보기」처럼 무엇을 더 보는지 밝힐 때 */
  label?: ReactNode;
  className?: string;
  style?: CSSProperties;
}

/**
 * ShowMore — 목록 아래 가운데 「더 보기」 한 줄. 이어 받기(전체 수를 모름 · loading)와 펼치기(count · onLess 로 「접기」) 둘 다. 펼치기는 남은 줄을 목록 안 Collapse 에 담아 높이가 열리고 닫히게(셰브런은 돌아감).
 * 더 볼 것이 없으면 그리지 않는다(쓰는 쪽이 조건으로) · 페이지 번호로 옮겨 다니는 표는 Pagination.
 * @param count  남은 수 — 이어 받기처럼 모르면 주지 않음
 */
export declare function ShowMore(props: ShowMoreProps): JSX.Element;
