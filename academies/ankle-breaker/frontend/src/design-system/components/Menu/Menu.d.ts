import type {
  ReactElement,
  JSX,
  CSSProperties,
  Ref,
  HTMLAttributes,
} from "react";
import type { Icon } from "../../types";

export interface MenuItem {
  label: string;
  icon?: Icon;
  onClick?: () => void;
  /** 지우기 · 끊기 */
  danger?: boolean;
  disabled?: boolean;
}

export interface MenuProps extends Omit<
  HTMLAttributes<HTMLElement>,
  "trigger" | "items" | "className" | "style"
> {
  ref?: Ref<HTMLElement>;
  /** 여는 버튼(Button · IconButton) — 누름 · aria 속성을 Menu 가 붙인다 */
  trigger: ReactElement;
  items: MenuItem[];
  className?: string;
  style?: CSSProperties;
}

/** Menu — 버튼을 누르면 뜨는 행동 목록. ↑↓ · Enter · Esc · 바깥 누름으로 닫힘. 값 고르기는 Dropdown */
export declare function Menu(props: MenuProps): JSX.Element;
