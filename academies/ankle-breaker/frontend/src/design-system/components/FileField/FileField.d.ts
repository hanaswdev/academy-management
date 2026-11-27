import type {
  ReactNode,
  JSX,
  CSSProperties,
  Ref,
  InputHTMLAttributes,
} from "react";

export interface FileFieldProps extends Omit<
  InputHTMLAttributes<HTMLInputElement>,
  | "label"
  | "hint"
  | "error"
  | "value"
  | "onChange"
  | "accept"
  | "multiple"
  | "placeholder"
  | "variant"
  | "size"
  | "required"
  | "disabled"
  | "className"
  | "style"
  | "title"
  | "height"
> {
  ref?: Ref<HTMLInputElement>;
  label?: ReactNode;
  /** 없으면 accept 로 만든 도움말(이미지 · XLSX 파일 등) */
  hint?: ReactNode;
  error?: ReactNode;
  value?: File[];
  onChange?: (files: File[]) => void;
  /** 예: ".xlsx" · "image/*" */
  accept?: string;
  multiple?: boolean;
  placeholder?: string;
  /** 놓는 칸 안 제목(drop) — 아이콘 아래 굵은 한 줄(EmptyState 제목과 같은 글) · placeholder 는 그 아래 설명 · 화면 읽기 이름에 들어감(이름표 + 제목) · field 꼴은 입력 요소의 title 속성 */
  title?: ReactNode;
  /** 놓는 칸 높이(drop · 숫자 = px · 글 = CSS 길이) — 놓는 칸이 그 높이에 서고 아이콘 · 제목 · 설명은 가운데 · 안 주면 최소 132(내용만큼) · 폭은 감싸는 칸이 정함 · field 꼴은 받지 않음 */
  height?: number | string;
  /** field = 입력 필드 한 줄 · drop = 끌어 놓는 큰 칸 + 고른 파일 목록 */
  variant?: "field" | "drop";
  size?: "sm" | "md" | "lg";
  required?: boolean;
  disabled?: boolean;
  className?: string;
  style?: CSSProperties;
}

/**
 * FileField — 파일 칸. TextField 와 같은 이름 · 도움말 · 오류 모양 · 누르면 OS 파일 고르기 · 넓은 화면은 끌어 놓기 · 고른 파일 이름(여럿이면 「이름 외 n」) · ✕ 로 비움
 * @param value  고른 파일(하나만 받아도 배열)
 * @param accept  '.xlsx' · 'image/*' — 끌어 놓은 파일도 같은 조건으로 거름
 * @param variant  field = 입력 필드 한 줄 · drop = 끌어 놓는 큰 칸(파일 올리기가 화면의 주 행동일 때) + 고른 파일 목록
 * @param title  drop 놓는 칸 안 제목 — 빈 화면을 겸하는 놓는 칸(「이 주 식단 없음」 + placeholder 설명)
 */
export declare function FileField(props: FileFieldProps): JSX.Element;
