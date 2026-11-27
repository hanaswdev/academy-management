import type { ReactNode, JSX, CSSProperties, Ref, HTMLAttributes } from "react";
import type { Icon, Tone } from "../../types";
import type { ButtonVariant } from "../Button/Button";

/** success = 완료 화면(초록 체크) · login = 로그인 필요 · desktop = PC 화면 필요(폰 · 좁은 창에서 막는 관리 화면) */
type EmptyKind =
  | "empty"
  | "no-result"
  | "error"
  | "forbidden"
  | "login"
  | "desktop"
  | "offline"
  | "success";

export interface EmptyStateProps extends Omit<
  HTMLAttributes<HTMLDivElement>,
  | "className"
  | "kind"
  | "size"
  | "fullScreen"
  | "tone"
  | "icon"
  | "title"
  | "description"
  | "action"
  | "style"
> {
  ref?: Ref<HTMLDivElement>;
  className?: string;
  kind?: EmptyKind;
  size?: "sm" | "md";
  /** 화면 전체 — 창 높이 가운데 · 화면 바탕(bg-secondary) · 위아래 안전 영역만큼 비움. PageShell 밖에서 화면을 막을 때(로그인 필요 · 계정 · 서버 오류 · PC 화면 필요) */
  fullScreen?: boolean;
  /** 완료 아이콘 원 색 — 기본 success · kind="success" 일 때만 칠함(다른 kind 는 무채색) */
  tone?: Tone;
  /** 아이콘 — 없으면 kind 가 정함(empty 박스 · no-result 돋보기 · error 느낌표 · forbidden 자물쇠 · login 들어가기 · desktop 모니터 · offline 끊긴 와이파이 · success 체크) */
  icon?: Icon;
  title?: ReactNode;
  description?: ReactNode | false;
  action?: {
    label: string;
    onClick?: () => void;
    variant?: ButtonVariant;
    icon?: Icon;
  };
  style?: CSSProperties;
}

/**
 * EmptyState — 빈 화면 · 결과 없음 · 오류 · 권한 · 로그인 필요 · PC 화면 필요 · 오프라인 · 완료(success)
 * @param size  카드 · 표 안은 sm — 행동 버튼도 같은 size
 * @param fullScreen  PageShell 대신 이것 하나로 화면을 막음 — PageShell 안(본문 한 자리)에서는 주지 않음
 */
export declare function EmptyState(props: EmptyStateProps): JSX.Element;
