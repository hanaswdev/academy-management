import type { HTMLAttributes, JSX, ReactNode, Ref } from "react";

export interface SectionTitleProps extends Omit<
  HTMLAttributes<HTMLDivElement>,
  "title"
> {
  ref?: Ref<HTMLDivElement>;
  /** 제목 — 제목 요소 h2 · 14 · 600 · 보조 글색(List title 과 같은 글 값) · 길면 줄바꿈 */
  title: ReactNode;
  /** 제목 옆 보조 글 — 개수 · 날짜 · 상태 표지(Tag) · 12 · 보조 글색 · 숫자 폭 같음 · 제목 기준선 · 줄바꿈 없음 */
  meta?: ReactNode;
  /** 오른쪽 행동 — 「추가」 · 「전체 보기」 버튼(sm) · 링크 */
  actions?: ReactNode;
}

/**
 * SectionTitle — 구역 제목(카드 밖 위 제목 줄 · 구역 = 구역 제목 + 카드). 목록 밖 · 카드 격자 위에 둔다.
 * 글 시작은 아래 카드 안 글 시작선(카드 테두리 1 + 폰 16 · PC 24) · 행동은 오른쪽 끝 · 구역 제목 ↔ 카드 8 은 바깥(ds-stack--item).
 * List 의 카드 밖 제목(title · actions)도 이 꼴이다. 나머지 속성(id 등)은 바깥 요소로.
 */
export declare function SectionTitle(props: SectionTitleProps): JSX.Element;
