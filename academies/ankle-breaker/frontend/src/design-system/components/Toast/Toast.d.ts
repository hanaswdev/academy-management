import type { ReactNode, JSX, CSSProperties, Ref, HTMLAttributes } from "react";
import type { Tone } from "../../types";

export interface ToastOptions {
  message: ReactNode;
  /** 색 — success · error · warning 은 아이콘이 붙는다(기본 success) · 그 밖의 이름은 아이콘 없음 */
  tone?: Tone;
  action?: {
    label: string;
    onClick?: () => void;
  };
  /** ms — 없으면 4초 · 행동이 있으면 10초 */
  duration?: number;
}

export interface ToastProviderProps {
  duration?: number;
  children?: ReactNode;
}

export interface ToastItemProps
  extends
    ToastOptions,
    Omit<
      HTMLAttributes<HTMLDivElement>,
      | "duration"
      | "onDone"
      | "persist"
      | "className"
      | "style"
      | "message"
      | "tone"
      | "action"
    > {
  ref?: Ref<HTMLDivElement>;
  duration?: number;
  onDone?: () => void;
  persist?: boolean;
  className?: string;
  style?: CSSProperties;
}

type ShowToast = (opt: ToastOptions | string) => void;

/**
 * ToastProvider — 서비스에서 한 번. 새 토스트는 이전 것을 바꿔 끼움(stack: replace).
 * @param duration  모든 토스트 시간(ms) — 없으면 4초 · 행동이 있으면 10초
 */
export declare function ToastProvider(props: ToastProviderProps): JSX.Element;

/** const toast = useToast(); toast({ tone:'success', message:'저장했습니다', action:{ label:'되돌리기', onClick } }) */
export declare const useToast: () => ShowToast;

/**
 * Toast 한 개 — ToastProvider 없이 직접 그릴 때
 * @param tone  success · error · warning 만 아이콘
 */
export declare function ToastItem(props: ToastItemProps): JSX.Element;
