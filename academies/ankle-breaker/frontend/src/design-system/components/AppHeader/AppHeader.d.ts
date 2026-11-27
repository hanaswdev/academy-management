import type {
  ReactNode,
  RefObject,
  JSX,
  CSSProperties,
  Ref,
  HTMLAttributes,
} from "react";
import type { Action } from "../../types";
import type { Crumb } from "../Breadcrumb/Breadcrumb";
import type { PhoneHead } from "./headerParts";
import type { HeaderPanel } from "./headerPanel";

/** actions 한 칸 — 공통 Action 과 같다 */
export type HeaderAction = Action;

export interface AppHeaderProps
  extends
    Pick<PhoneHead, "lift">,
    HeaderPanel,
    Omit<
      HTMLAttributes<HTMLElement>,
      | "className"
      | "title"
      | "breadcrumb"
      | "onBack"
      | "onSearch"
      | "shortcut"
      | "actions"
      | "trail"
      | "onMore"
      | "user"
      | "sticky"
      | "scrollRef"
      | "style"
      | "lift"
      | keyof HeaderPanel
    > {
  ref?: Ref<HTMLElement>;
  className?: string;
  title?: ReactNode;
  breadcrumb?: Crumb[];
  onBack?: () => void;
  /** 찾기 — 버튼을 누르거나 단축키 mod+K · /(입력 필드 밖)로 부른다 */
  onSearch?: () => void;
  /** 찾기 단축키 mod+K · / 와 버튼의 표기(⌘K · Ctrl+K) — false 면 끔(기본 true) */
  shortcut?: boolean;
  actions?: HeaderAction[];
  /** 오른쪽 칸 — 찾기 · 버튼 앞에 직접 넣는 것(작은 세그먼트 등) */
  trail?: ReactNode;
  onMore?: () => void;
  user?: {
    name: string;
    src?: string;
    onClick?: () => void;
  };
  sticky?: boolean;
  scrollRef?: RefObject<HTMLElement | null>;
  style?: CSSProperties;
}

/**
 * AppHeader — 화면 맨 상단 바. 맨 위에서는 선 · 그림자 없음, 내용이 밑으로 지나갈 때만 생김 · 고정 바도 불투명(bg-primary)
 * @param scrollRef  스크롤 되는 요소(없으면 window)
 * @param actions  행동 버튼(Action) — 아이콘이 있으면 아이콘 버튼 · 폰은 1개 · 나머지는 ⋯(onMore)
 * 폰 바의 왼쪽 칸(lead) · 홈 버튼은 PageHeader 가 맡는다
 * @param trail  오른쪽 칸 — 찾기 · 버튼 앞에 직접 넣는 것(작은 세그먼트 등)
 * @param lift  내용이 밑으로 지나갈 때 — shadow = 아래 선 + 그림자(폰은 그림자만 · 다크는 폰도 선 + 그림자) · fade = 바 아래로 옅어짐 · none = 그대로
 */
export declare function AppHeader(props: AppHeaderProps): JSX.Element;
