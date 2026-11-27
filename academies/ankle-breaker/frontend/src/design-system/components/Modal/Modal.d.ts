import type {
  ReactNode,
  ReactPortal,
  CSSProperties,
  Ref,
  HTMLAttributes,
} from "react";
import type { Tone } from "../../types";
import type { ButtonProps } from "../Button/Button";

export interface ModalProps extends Omit<
  HTMLAttributes<HTMLDivElement>,
  | "open"
  | "onClose"
  | "title"
  | "description"
  | "children"
  | "size"
  | "width"
  | "height"
  | "maxHeight"
  | "actions"
  | "onConfirm"
  | "confirmTone"
  | "icon"
  | "dirty"
  | "shortcut"
  | "confirmProps"
  | "cancelProps"
  | "note"
  | "trail"
  | "className"
  | "style"
> {
  ref?: Ref<HTMLDivElement>;
  open: boolean;
  onClose?: (why: string) => void;
  title: ReactNode;
  description?: ReactNode;
  children?: ReactNode;
  /** 창 폭 — sm 400(기본) · md 560 · lg 800 · xl 960(--dialog-width-*) */
  size?: "sm" | "md" | "lg" | "xl";
  /** 상한 폭(숫자 = px · 글 = CSS 길이) — size 대신 · 창은 그 안에서 화면에 맞춤 · 폰(639 이하)에서는 무시하고 화면 폭에 맞춤 */
  width?: number | string;
  /** 고정 높이 — 넘치는 내용은 본문 스크롤 · 화면 높이 − 위아래 여백을 넘지 않음 */
  height?: number | string;
  /** 높이 상한만(기본은 화면 높이 − 위아래 여백) */
  maxHeight?: number | string;
  actions?: 1 | 2;
  onConfirm?: () => void;
  /** 확인 버튼 — primary 대표색(기본) · error 위험(danger-solid 버튼 · 경고 아이콘) */
  confirmTone?: Extract<Tone, "primary" | "error">;
  /** 제목 앞 아이콘(안내 · error 면 경고) — 제목 글과 한 묶음(사이 8 · 가운데 모달에서는 묶음째 가운데) */
  icon?: boolean;
  dirty?: boolean;
  /** 확인 단축키 mod+Enter(Mac ⌘↵ · Windows Ctrl+Enter · 입력 필드 안에서도) — false 면 끔(기본 true) */
  shortcut?: boolean;
  /** 확인 버튼 설정 — Button props(누름은 창이 맡아 onClick 은 뺌) · children 이 글(없으면 「확인」) · disabled 면 버튼과 mod+Enter 를 막음 */
  confirmProps?: Omit<ButtonProps, "onClick">;
  /** 취소 버튼 설정 — Button props(onClick 뺌) · children 이 글(없으면 「취소」) */
  cancelProps?: Omit<ButtonProps, "onClick">;
  /** 아래 줄 메모 — 폰은 버튼 위 한 줄 · 640 이상은 버튼 왼쪽(BottomBar note 와 같은 글자) */
  note?: ReactNode;
  /** 제목 줄 오른쪽 칸 — × 앞에 직접 넣는 것(스위치 · 작은 버튼 · PageHeader · AppHeader `trail` 과 같은 이름) · 제목 요소 밖 · 폰 가운데 모달은 × 와 함께 오른쪽 칸 */
  trail?: ReactNode;
  className?: string;
  style?: CSSProperties;
  /** 카드(Card · List 카드 · Accordion contained · 카드 면 표)를 품으면 한 단 낮은 바탕(--color-bg-grouped) — 안 주면 품은 카드를 보고 자동 · false 면 떠 있는 패널 면 그대로 · true 면 늘 낮은 바탕 */
  grouped?: boolean;
}

/**
 * Modal — 가운데 모달. 폰(639px 이하)은 폭 280(md 400) · 가운데 정렬(OS 경고창) · 화면 키보드가 덮으면 그 위로.
 * 버튼 2개면 취소 · 확인(OS 순서 · 실행이 오른쪽). 헤더 오른쪽 닫기(×)는 내용 창(md · lg · xl · 폭을 정한 창)에 · 확인 모달(sm)은 버튼으로 닫음.
 * @param size  400 · 560 · 800 · 960 — 그 밖의 폭은 width · 높이는 height · maxHeight(폰은 화면에 맞춤 · 전체 화면 꼴 없음)
 * @param dirty  true 인 채 닫으려 하면 「작성 중인 내용이 있습니다」 확인(dirtyGuard)
 */
export declare function Modal(props: ModalProps): ReactPortal | null;

/** 함수로 여는 창의 설정 — Modal props 에서 open · onClose · actions 를 뺀 것(description 글의 줄바꿈 \n 은 줄로) */
export type ModalDialogOptions = Omit<
  ModalProps,
  "open" | "onClose" | "actions"
>;

export declare namespace Modal {
  /**
   * 확인 모달(취소 · 확인)을 함수로 연다 — 확인이면 true · 취소 · 바깥 누름 · Esc · 닫기면 false
   * @example const ok = await Modal.confirm({ title: "삭제할까요?", confirmTone: "error", confirmProps: { children: "삭제" } });
   */
  function confirm(options: ModalDialogOptions): Promise<boolean>;
  /** 알림 창(확인 하나)을 함수로 연다 — 닫히면 끝남 */
  function alert(
    options: Omit<ModalDialogOptions, "cancelProps">,
  ): Promise<void>;
}
