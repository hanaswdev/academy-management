import type {
  ReactNode,
  RefObject,
  JSX,
  CSSProperties,
  Ref,
  HTMLAttributes,
} from "react";

export interface PageShellProps extends Omit<
  HTMLAttributes<HTMLDivElement>,
  | "className"
  | "header"
  | "sidebar"
  | "aside"
  | "asideWidth"
  | "asidePosition"
  | "bottom"
  | "footer"
  | "wide"
  | "sticky"
  | "scrollRef"
  | "motion"
  | "screenKey"
  | "children"
  | "style"
> {
  ref?: Ref<HTMLDivElement>;
  className?: string;
  header?: ReactNode;
  /** 왼쪽 칸(Sidebar) — 창 위에서 아래까지 한 칸(따로 스크롤) · 상단 바는 그 오른쪽부터. 「사이드바가 먼저 · 상단 바는 그 옆」 화면 틀은 이 자리로만 만든다(AppHeader 를 PageShell 밖 위에 따로 두면 상단 바 아래 사이드바 꼴이 된다) */
  sidebar?: ReactNode;
  /** 옆 칸 — 1024 이상 본문 옆에 붙는 칸(상단 바 아래에 붙고 넘치면 칸 안 스크롤) · 1024 미만은 한 칸(asidePosition end 는 본문 아래 · start 는 본문 위) · 본문 ↔ 옆 칸은 구역 사이(--spacing-2xl) · wide 는 두 칸을 합친 줄의 상한(안 주면 본문 단 600 + 옆 칸 + 사이) */
  aside?: ReactNode;
  /** 옆 칸 폭(px) — 기본 320 */
  asideWidth?: number;
  /** 옆 칸 자리 — end(기본) 본문 오른쪽 · start 본문 왼쪽(1024 미만은 본문 위) */
  asidePosition?: "end" | "start";
  bottom?: ReactNode;
  /** 본문 아래 문구(안내 · 경고) — 짧은 화면에서도 맨 아래 */
  footer?: ReactNode;
  /** 본문 단 상한 — 없으면 양식 · 글 600 · table 목록 · 표 1200 · dashboard 대시보드 · 여러 칸 1440(그 안에서 격자로 나눔). 창이 좁으면 창 폭 · 넓으면 상한에서 가운데. 아래 문구 · 넓은 화면 아래 행동 줄도 같은 폭. true 는 dashboard 와 같고 숫자는 그 폭(px) — 1.x 쓰임 호환 */
  wide?: "table" | "dashboard" | boolean | number;
  /** @deprecated 받되 쓰지 않음 — PageShell 안의 위 바(AppHeader · 폰 PageHeader)는 늘 붙는다 · 위 바를 두지 않으려면 header 를 비운다 */
  sticky?: boolean;
  scrollRef?: RefObject<HTMLElement | null>;
  /** 화면이 바뀔 때 본문 들어옴 — auto(기본) · false 끔. 들어간 화면(push)은 폰 옆에서 · PC 아래에서 옅게 · 뒤로(pop)는 폰 반대쪽(iOS 뒤로는 시스템 몫이라 없음) · 처음 열 때 · 같은 층(replace)은 없음 · 동작 줄이기면 없음 */
  motion?: "auto" | false;
  /** PageShell 을 화면마다 새로 그리지 않고 레이아웃에 한 번 둘 때 — 화면 열쇠(React Router location.key) */
  screenKey?: string | number;
  children?: ReactNode;
  style?: CSSProperties;
}

/**
 * PageShell — 폰 페이지 틀. 상단 바(header) · 본문(page-margin · 최대 600) · 아래 줄(bottom — BottomBar · TabBar)을 한 틀로.
 * 아래 줄은 화면 아래에 붙어(sticky) 본문을 가리지 않고, 짧은 화면에서도 화면 끝에 놓인다
 * @param wide  본문 단 상한 — 없으면 600 · table 1200 · dashboard 1440. 본문 아래 문구 · 넓은 화면 아래 행동 줄도 같은 폭
 * @param footer  본문 아래 문구(안내 · 경고) — 짧은 화면에서도 맨 아래
 * @param sidebar  왼쪽 칸(Sidebar) — 창 위에서 아래까지 한 칸(따로 스크롤) · 상단 바 · 본문 · 아래 문구 · 아래 줄은 오른쪽 칸
 * @param aside  본문 옆에 붙는 칸(미리보기 · 요약) — 1024 이상 두 칸(asideWidth 기본 320 · asidePosition end · start) · 아래는 한 칸
 * @param scrollRef  안의 AppHeader · PageHeader · TabBar 가 따로 받지 않으면 이 스크롤 기준을 쓴다
 * @param motion  화면 열림 — 방향은 React Router 기록 순번(history.state.idx)으로 가린다(라우터가 없으면 움직임 없음)
 */
export declare function PageShell(props: PageShellProps): JSX.Element;
