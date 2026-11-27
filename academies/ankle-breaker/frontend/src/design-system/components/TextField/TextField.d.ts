import type { InputHTMLAttributes, ReactNode, JSX, Ref } from "react";
import type { Icon, Shape } from "../../types";

type InputMode = "text" | "numeric" | "decimal" | "tel" | "email";

/** className · style 은 바깥 칸(.ds-field)에 · 나머지 input 속성은 입력 요소에 */
export interface TextFieldProps extends Omit<
  InputHTMLAttributes<HTMLInputElement>,
  | "size"
  | "inputMode"
  | "value"
  | "defaultValue"
  | "prefix"
  | "min"
  | "max"
  | "step"
  | "height"
> {
  ref?: Ref<HTMLInputElement>;
  label?: ReactNode;
  hint?: ReactNode;
  error?: ReactNode;
  variant?: "outline" | "underline" | "soft";
  /** 모서리 — corner(기본) · round 알약. 한 줄에 놓이는 칸 · 버튼 · 세그먼트는 같은 shape */
  shape?: Shape;
  /** outline 전용 · 회색 면 = 읽기 전용(고르기 · 복사 됨) · 표준 readOnly 도 같은 모양 */
  filled?: boolean;
  /** sm 표 · 필터 · 인라인 검색 · md 양식 기본 · lg 큰 양식 · xl 로그인 · 가입(PC 48 · 모바일 56 · 글자는 lg 와 같음 · 같은 줄 버튼도 xl) */
  size?: "sm" | "md" | "lg" | "xl";
  /** 앞(또는 뒤) 아이콘 — type="search" 이면 주지 않아도 돋보기 */
  icon?: Icon;
  /** 값이 있을 때 지우기 버튼 — type="search" 이면 기본 켬 */
  clearable?: boolean;
  /** search 면 찾기 꼴 — 앞 돋보기 · 지우기 버튼 · 키보드 「검색」 키(enterKeyHint) 가 기본 · 브라우저 기본 지우기(×)는 숨김. 지연 · 결과 목록은 서비스가 */
  type?: string;
  /** 글자 수 한도 — 아래 줄 오른쪽 「n / limit」 · 넘으면 오류 모양(입력은 막지 않음) */
  limit?: number;
  /** 여러 줄 — 내용만큼 늘어남(3 ~ 12줄) */
  multiline?: boolean;
  /** 여러 줄 칸 높이(숫자 = px · 글 = CSS 길이) — 칸(테두리 박스)이 처음부터 그 높이 · 넘치는 내용은 칸 안 스크롤 · 안 주면 내용만큼 늘어남(3 ~ 12줄) · multiline 일 때만 */
  height?: number | string;
  /** 값 뒤 글(단위 「원」 · 「명」 등) */
  suffix?: ReactNode;
  inputMode?: InputMode;
  value?: string;
  defaultValue?: string;
  onValueChange?: (v: string) => void;
  [data: `data-${string}`]: string | undefined;
  /** 아이콘 자리 — start 앞(뜻 · 기본) · end 뒤(방향 · 상태) */
  iconPosition?: "start" | "end";
  /** 값 앞 글(₩ · +82 등) — suffix 와 짝 */
  prefix?: ReactNode;
  /** 숫자 칸(inputMode numeric · decimal) 범위 — 넘으면 칸을 벗어날 때 맞춤 */
  min?: number;
  max?: number;
  /** 숫자 칸 한 칸 — ↑↓ 키 · 증감 버튼이 이만큼 · 칸을 벗어날 때 min 기준 칸에 맞춤(기본 1) */
  step?: number;
  /** 숫자 칸 끝 − · + 버튼 */
  stepper?: boolean;
}

/**
 * TextField
 * @param variant  관리 화면 outline · 직원 양식 underline · 필터 줄 soft(회색 면 · FilterBar 안에서는 기본)
 * @param filled  outline 전용 · 회색 면 = 읽기 전용 · 표준 readOnly 도 같은 모양
 * @param size  sm 표 · 필터 · 인라인 검색 · md 양식 기본 · 검색 바 · lg 로그인 · 가입 — PC 32 · 36 · 40 / 모바일 36 · 44 · 52
 * @param icon  앞 아이콘 (react-icons/lu) · type="search" 면 돋보기
 * @param type  search 면 찾기 꼴 — 돋보기 · 지우기 버튼 · 「검색」 키가 기본
 * @param error  문구가 있으면 오류 상태
 * @param inputMode  폰 키보드 · numeric/decimal/tel 은 자동 형식
 * @param limit  글자 수 한도 — 아래 줄 오른쪽 「n / limit」 · 넘으면 오류 모양(입력은 막지 않음)
 * @param multiline  여러 줄 — 내용만큼 늘어남(3 ~ 12줄) · rows 로 처음 높이 · height 로 높이를 정하면 그 높이 그대로(넘치면 칸 안 스크롤)
 * @param suffix  값 뒤 글(단위 「원」 · 「명」 등)
 * @param min · max · step  숫자 칸(numeric · decimal) — 칸을 벗어날 때 범위 · 칸에 맞춤 · ↑↓ 키로 한 칸씩(0 이상)
 * @param stepper  숫자 칸 끝 − · + 버튼
 */
export declare function TextField(props: TextFieldProps): JSX.Element;
