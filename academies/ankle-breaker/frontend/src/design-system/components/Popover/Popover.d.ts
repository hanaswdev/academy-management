import type {
  ReactElement,
  ReactNode,
  JSX,
  CSSProperties,
  Ref,
  HTMLAttributes,
} from "react";

export interface PopoverProps extends Omit<
  HTMLAttributes<HTMLElement>,
  | "trigger"
  | "children"
  | "title"
  | "className"
  | "style"
  | "width"
  | "maxHeight"
> {
  ref?: Ref<HTMLElement>;
  /** 여는 버튼(Button · IconButton) — 누름 · aria 속성을 Popover 가 붙인다 */
  trigger: ReactElement;
  /** 패널 안 내용(짧은 설명 · 작은 양식) — 안에서 일을 마치고 닫으려면 ({ close }) => 내용 */
  children: ReactNode | ((api: { close: () => void }) => ReactNode);
  /** bottom(기본) · top · left · right — 모자라면 반대쪽, 좌우가 둘 다 모자라면 아래 */
  placement?: "top" | "bottom" | "left" | "right";
  /** 패널 맨 위 제목 */
  title?: ReactNode;
  /** 패널 폭(숫자 = px · 글 = CSS 길이) — 내용 폭 대신 · 화면 폭 − 여백을 넘지 않음 */
  width?: number | string;
  /** 높이 상한(기본 480 · 화면 안 자리에 맞춰 더 줄 수 있음) — 넘치면 패널 안 스크롤 */
  maxHeight?: number | string;
  /** className · style 은 떠 있는 패널에 */
  className?: string;
  style?: CSSProperties;
  /** 카드(Card · List 카드 · Accordion contained · 카드 면 표)를 품으면 한 단 낮은 바탕(--color-bg-grouped) — 안 주면 품은 카드를 보고 자동 · false 면 떠 있는 패널 면 그대로 · true 면 늘 낮은 바탕 */
  grouped?: boolean;
}

/** Popover — 버튼을 누르면 기준 옆에 뜨는 작은 패널. Esc · 바깥 누름으로 닫힘. 글 한 줄은 Tooltip · 행동 목록은 Menu · 긴 양식은 Modal */
export declare function Popover(props: PopoverProps): JSX.Element;
