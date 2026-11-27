import type {
  JSX,
  CSSProperties,
  Ref,
  HTMLAttributes,
  ReactNode,
  MouseEvent,
} from "react";
import type { Icon } from "../../types";

/** 아바타 지름 — sm 32 · md 36(기본) · lg 40 · xl 44(조작 크기 단계 · 목록 앞 칸 아이콘 원과 같은 단계) · xs 24(작은 표시) */
type AvatarSize = "xs" | "sm" | "md" | "lg" | "xl";

export interface AvatarProps extends Omit<
  HTMLAttributes<HTMLSpanElement>,
  "className" | "name" | "src" | "icon" | "size" | "status" | "style"
> {
  ref?: Ref<HTMLSpanElement>;
  className?: string;
  name?: string;
  /** 사진 주소(blob · data URL 도 됨) — 주면 사진 · 못 받으면 이름 첫 글자 */
  src?: string;
  /** 사람이 아닌 것(부서 · 모임)의 아이콘 원(react-icons/lu) — 사진이 없을 때 이름 글자 대신 */
  icon?: Icon;
  size?: AvatarSize;
  status?: "none" | "online" | "away" | "offline";
  /** 사진이 없을 때 원 안 글자 — family 성 첫 글자(기본 · 김민준 → 김) · given 성을 뺀 이름 두 글자(김민준 → 민준 · 남궁민수 → 민수 · 외자는 한 글자 · 한글이 아니면 첫 글자 · 글자 한 단계 작게) */
  initial?: "family" | "given";
  style?: CSSProperties;
}

/**
 * @param size  sm 32 · md 36 · lg 40 · xl 44 · xs 24
 */
export declare function Avatar(props: AvatarProps): JSX.Element;

export interface AvatarGroupProps extends Omit<
  HTMLAttributes<HTMLSpanElement>,
  "className" | "people" | "max" | "size" | "onClick" | "children" | "style"
> {
  ref?: Ref<HTMLElement>;
  className?: string;
  people: {
    name?: string;
    src?: string;
    icon?: Icon;
    initial?: "family" | "given";
  }[];
  max?: number;
  /** 아바타 크기 — 묶음 꼴이 따라옴: 겹침 xs 4 · sm 6 · md · lg 8 · xl 10(지름의 약 1/5) · 뒤 글 xs 12 · sm · md · lg 14 · xl 16 · 아바타 ↔ 글 6 · 8 · 8 · 8 · 10 · +n 은 그 크기 Avatar 글자 */
  size?: AvatarSize;
  /** 누르면(고른 사람 목록 열기 등) — 그룹이 버튼이 되고 올림 · 누름 면 · 포커스를 맡음 */
  onClick?: (e: MouseEvent<HTMLButtonElement>) => void;
  /** 아바타 뒤 글(「12명」 등) — 누름 면 안에 함께 */
  children?: ReactNode;
  style?: CSSProperties;
}

export declare function AvatarGroup(props: AvatarGroupProps): JSX.Element;
