import type {
  ReactNode,
  ReactPortal,
  CSSProperties,
  Ref,
  HTMLAttributes,
} from "react";

export interface BottomSheetProps extends Omit<
  HTMLAttributes<HTMLDivElement>,
  | "open"
  | "onClose"
  | "title"
  | "height"
  | "dirty"
  | "wide"
  | "width"
  | "children"
  | "footer"
  | "shortcut"
  | "note"
  | "className"
  | "style"
> {
  ref?: Ref<HTMLDivElement>;
  open: boolean;
  onClose?: (why: string) => void;
  title: ReactNode;
  /** fit 내용만큼(88%까지 · 기본) · full 88% · 숫자 px · 글 CSS 길이 = 고정 높이(88% 를 넘지 않음 · 넘치면 본문 스크롤) */
  height?: "fit" | "full" | number | string;
  /** true 인 채 닫으려 하면 「작성 중인 내용이 있습니다」 확인 */
  dirty?: boolean;
  /** 640px 이상 가운데 모달 폭을 넓게(--dialog-width-lg) — 폰은 그대로 */
  wide?: boolean;
  /** 패널 폭(숫자 = px · 글 = CSS 길이) — 640 이상 가운데 모달 폭(wide 대신) · 폰(639 이하)은 무시하고 화면 폭 */
  width?: number | string;
  children?: ReactNode;
  footer?: ReactNode;
  /** 주 버튼 단축키 mod+Enter — footer 의 채운 버튼(primary · danger-solid)를 누른다 · false 면 끔(기본 true) */
  shortcut?: boolean;
  /** 아래 줄 메모 — 폰은 버튼 위 한 줄 · 640 이상은 버튼 왼쪽(BottomBar note 와 같은 글자) */
  note?: ReactNode;
  className?: string;
  style?: CSSProperties;
  /** 카드(Card · List 카드 · Accordion contained · 카드 면 표)를 품으면 한 단 낮은 바탕(--color-bg-grouped) — 안 주면 품은 카드를 보고 자동 · false 면 떠 있는 패널 면 그대로 · true 면 늘 낮은 바탕 */
  grouped?: boolean;
}

/**
 * BottomSheet — 640px 이상에서는 가운데 모달로.
 * @param height  fit = 내용만큼(88%까지)
 * @param dirty  true 인 채 닫으려 하면 「작성 중인 내용이 있습니다」 확인(Modal 과 같음) — 저장한 뒤에는 dirty 를 내리고 닫는다
 * @param wide  640px 이상 가운데 모달 폭을 넓게(--dialog-width-lg · 표 · 조직도) — 폰은 그대로
 */
export declare function BottomSheet(
  props: BottomSheetProps,
): ReactPortal | null;
