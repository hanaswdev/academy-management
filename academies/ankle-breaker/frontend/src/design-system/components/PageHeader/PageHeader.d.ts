import type {
  ReactNode,
  RefObject,
  JSX,
  CSSProperties,
  Ref,
  HTMLAttributes,
} from "react";
import type { Action } from "../../types";
import type { PhoneHead } from "../AppHeader/headerParts";
import type { HeaderPanel } from "../AppHeader/headerPanel";

export interface PageHeaderProps
  extends
    PhoneHead,
    HeaderPanel,
    Omit<
      HTMLAttributes<HTMLElement>,
      | "title"
      | "description"
      | "onBack"
      | "trail"
      | "actions"
      | "onMore"
      | "sticky"
      | "blur"
      | "largeTitle"
      | "scrollRef"
      | "className"
      | "style"
      | "lead"
      | "onHome"
      | "atHome"
      | "homeSide"
      | "lift"
      | keyof HeaderPanel
    > {
  ref?: Ref<HTMLElement>;
  title: ReactNode;
  description?: ReactNode;
  onBack?: () => void;
  /** 오른쪽 칸 — 버튼 앞에 직접 넣는 것(범위 고르기 등) */
  trail?: ReactNode;
  actions?: Action[];
  onMore?: () => void;
  /** 폰 위 바 붙음(기본 true · PageShell 값을 따름) — 넓은 화면 제목 덩어리는 붙지 않는다 */
  sticky?: boolean;
  /** 바탕 — none 화면 바탕 위(넓은 화면 기본 · 글 시작 = 본문 시작) · card 카드 면 bg-primary(폰 바 기본). 폰 바에 none 을 주면 화면 바탕 색 바 · 들림 fade */
  surface?: "card" | "none";
  /** 폰 바 밑으로 내용이 지나갈 때의 표시 — shadow 아래 선 + 그림자(폰은 그림자만 · 다크는 선 + 그림자) / fade 바 아래로 옅어짐 / none · 기본은 surface 를 따름(card shadow · none fade) */
  lift?: "shadow" | "fade" | "none";
  /** 붙은 바를 서리 유리(뒤가 비침)로 — 기본 false 는 불투명(bg-primary) · 내용이 바 밑으로 지나가는 폰 화면에서만 */
  blur?: boolean;
  largeTitle?: boolean;
  scrollRef?: RefObject<HTMLElement | null>;
  className?: string;
  style?: CSSProperties;
}

/**
 * PageHeader — 내용 위 제목 줄. 폰에서는 주 버튼만 남고 나머지는 ⋯ 로 · 고정 바는 불투명(blur 를 주면 서리 유리)
 * @param actions  행동 버튼(Action) — 첫 번째가 주 버튼
 * @param largeTitle  폰: 큰 제목 → 스크롤하면 바 안 작은 제목
 * lead — 왼쪽 칸(폰 바 · 넓은 화면은 제목 위 줄 — 1024 미만 드로어 ≡ 등)
 * onHome · atHome · homeSide — 폰 바 홈 버튼 · 경로(breadcrumb)는 AppHeader 가 맡는다
 * @param trail  오른쪽 칸 — 버튼 앞에 직접 넣는 것(작은 세그먼트 등)
 */
export declare function PageHeader(props: PageHeaderProps): JSX.Element;
