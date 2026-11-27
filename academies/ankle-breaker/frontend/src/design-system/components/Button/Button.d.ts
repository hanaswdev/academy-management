import type { ButtonHTMLAttributes, JSX, Ref } from "react";
import type { Icon, Shape } from "../../types";

/** danger-solid = 확인 모달의 위험 실행 버튼(채움) · text = 주 버튼 아래 작은 밑줄 글자(드문 되돌림 행동) */
export type ButtonVariant =
  | "primary"
  | "contrast"
  | "secondary"
  | "outline"
  | "ghost"
  | "danger"
  | "danger-solid"
  | "text";

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  ref?: Ref<HTMLButtonElement>;
  variant?: ButtonVariant;
  /** PC 32 · 36 · 40 · 48 — 모바일 36 · 44 · 52 · 56(data-platform) · xl 은 로그인 · 가입(입력 필드 xl 과 같은 높이) */
  size?: "sm" | "md" | "lg" | "xl";
  shape?: Shape;
  icon?: Icon;
  iconPosition?: "start" | "end" | "only";
  loading?: boolean;
  /** 놓인 칸 폭 100% */
  fullWidth?: boolean;
  /** 묶음 · 가로 줄(flex) 안에서 남는 폭을 채움 — ButtonGroup 의 칸(예: [‹] [글] [›] 의 가운데) */
  grow?: boolean;
  /** 주면 링크(a) — 다른 화면 · 바깥 주소로 가는 버튼 */
  href?: string;
  target?: string;
  rel?: string;
}

/**
 * Button
 * @param variant  primary 는 화면의 주 행동 하나(목록 화면의 새로 만들기 포함) · secondary 는 카드 · 구역 안의 추가 · outline 은 짝 버튼의 취소 · 닫기와 보조 도구 · ghost 는 약한 행동 · danger 는 줄 안 위험 행동 · danger-solid 는 확인 모달의 실행 버튼 · contrast 는 진행을 멈추는 버튼(중단)에만(표 · 필터 행동 줄의 주 행동은 secondary sm) · text 는 드문 되돌림 행동을 주 버튼 아래에(12/600 · size 와 상관없음 · 손가락 기기 누를 곳 44)
 * @param size  PC 32 · 36 · 40 — 모바일 36 · 44 · 52(data-platform)
 * @param shape  corner = 모서리 · round = 알약(아이콘만이면 동그라미)
 * 긴 글은 칸 폭까지 줄고 끝 「…」
 * @param icon  react-icons/lu 아이콘 (예: LuPlus)
 * @param iconPosition  only 는 정사각 — aria-label 필수
 * @param loading  폭 유지 · 다시 못 누름
 */
export declare function Button(props: ButtonProps): JSX.Element;

export interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  ref?: Ref<HTMLButtonElement>;
  icon: Icon;
  label: string;
  size?: "sm" | "md";
  shape?: Shape;
  /** 아이콘 위 숫자(CountBadge — 0 이면 없음 · 99+) · 화면 읽기 이름에 「N건」이 붙음 */
  badge?: number;
}

/** 아이콘만 있는 버튼 — Button(ghost · iconPosition="only") · label 은 화면 읽기 이름 · shape corner(모서리) · round(동그라미) */
export declare function IconButton(props: IconButtonProps): JSX.Element;
