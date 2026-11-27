import type { ReactNode, JSX, CSSProperties, Ref, HTMLAttributes } from "react";

export interface DrawerProps extends Omit<
  HTMLAttributes<HTMLDivElement>,
  | "open"
  | "onClose"
  | "title"
  | "size"
  | "width"
  | "footer"
  | "dirty"
  | "modal"
  | "children"
  | "className"
  | "style"
> {
  ref?: Ref<HTMLDivElement>;
  open: boolean;
  onClose?: (why: string) => void;
  title: ReactNode;
  /** 패널 폭 — sm 400 · md 560(기본) · lg 800(--dialog-width-*) */
  size?: "sm" | "md" | "lg";
  /** 패널 폭(숫자 = px · 글 = CSS 길이) — size 대신 · 화면 폭을 넘지 않음 · 폰은 BottomSheet 라 무시 */
  width?: number | string;
  /** 아래 버튼 줄 */
  footer?: ReactNode;
  /** true 인 채 닫으려 하면 「작성 중인 내용이 있습니다」 확인 */
  dirty?: boolean;
  /** false 면 스크림 없이 — 뒤 목록을 계속 쓰면서 패널을 둔다(넓은 화면만) */
  modal?: boolean;
  children?: ReactNode;
  className?: string;
  style?: CSSProperties;
  /** 카드(Card · List 카드 · Accordion contained · 카드 면 표)를 품으면 한 단 낮은 바탕(--color-bg-grouped) — 안 주면 품은 카드를 보고 자동 · false 면 떠 있는 패널 면 그대로 · true 면 늘 낮은 바탕 */
  grouped?: boolean;
}

/**
 * Drawer — 넓은 화면 오른쪽에서 밀려 나오는 패널(목록을 둔 채 상세 · 편집). 폰(639 이하)은 BottomSheet(full)로 뜬다
 * @param modal  false 면 스크림 · 스크롤 잠금 · 포커스 가둠 없이 뒤 목록을 계속 쓴다
 */
export declare function Drawer(props: DrawerProps): JSX.Element | null;
