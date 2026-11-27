import type { ReactNode, JSX, CSSProperties, Ref, HTMLAttributes } from "react";
import type { Line } from "../../types";
import type { TextFieldProps } from "../TextField/TextField";

/** 사람 한 명 — description 은 이름 아래 줄(직위 · 사번 등) */
export interface OrgPerson {
  id: string;
  name: string;
  description?: string;
  /** 사진 주소 — 없거나 못 불러오면 이름 첫 글자(Avatar) */
  src?: string;
  /** 고를 수 없음 — 줄은 보이고 누름이 빠지고 체크 · 라디오가 꺼짐 · 부서 통째 고르기에서 빠짐 */
  disabled?: boolean;
  /** 부제 뒤 글 — disabled 의 까닭(「등록된 관리자」) · 고를 수 있는 사람의 표시(「휴직 중」) */
  note?: string;
}

/** 부서 하나 — 아래 부서 · 사람 */
export interface OrgNode {
  id: string;
  name: string;
  children?: OrgNode[];
  people?: OrgPerson[];
}

/** multiple(기본) 끝 줄 id 목록 · multiple={false} 한 사람 id 또는 null */
export type OrgPickerValue<M extends boolean> = M extends false
  ? string | null
  : string[];

export interface OrgPickerProps<M extends boolean = true> extends Omit<
  HTMLAttributes<HTMLDivElement>,
  "className" | "style" | "onChange"
> {
  ref?: Ref<HTMLDivElement>;
  /** 조직도 — 쓰는 쪽이 불러와 넘긴다 */
  nodes: OrgNode[];
  /** true(기본) 여럿 고르기(사람 줄 끝 체크 · 카드 헤더 「전체 선택」) · false 한 사람 고르기(사람 줄 끝 라디오 · 고르기 칸 없는 부서 줄) */
  multiple?: M;
  /** 고른 id — 여럿: 끝 줄 id(사람 · 사람도 아래 부서도 없는 끝 부서) · 「전체 선택」은 그 부서 아래 끝 줄 모두(disabled 사람 빼고) · 한 사람: 사람 id 또는 null */
  value?: OrgPickerValue<M>;
  onChange?: (value: OrgPickerValue<M>) => void;
  /** 위에 검색 필드(기본 true · false 면 끔) — 이름 · 직위 · 소속 조직 이름으로 찾아 평평한 목록(부서 줄 → 이름 맞은 사람 → 소속만 맞은 사람 · 줄 아래 소속 경로) · 넓은 꼴은 지금 부서 아래(조직도 칸에서 고른 부서 · 헤더 띠 「<부서> 안 · 결과 n」 · 「전체에서」) · 좁은 꼴은 전체 조직 */
  searchable?: boolean;
  /** 검색 필드(TextField) 설정 — 칸 크기(size) 등 · value · onChange 는 OrgPicker 몫 */
  searchProps?: Omit<
    Partial<TextFieldProps>,
    "value" | "defaultValue" | "onChange" | "onValueChange"
  >;
  /** 꼴 — wide(기본) 세 칸(조직도 Tree · 지금 부서 카드 · 고른 사람 — 같은 폭 · 칸 최소 240 · 자리가 줄면 세 칸이 함께 줆 · 세 칸 높이 같음 · 큰 모달은 Modal width 1032 — 칸 320) · 놓인 칸이 752 보다 좁거나(창 sm · md · 드로어 md · PageShell 기본 단) 폰이면 좁은 꼴 · auto 놓인 칸 992 이상(칸을 줄이지 않는 폭)일 때만 세 칸 · narrow 늘 찾기 · 고른 것 띠 · 지금 부서 카드(폰 화면 · 시트 · 좁은 팝오버). 폭은 화면이 아니라 놓인 칸 */
  layout?: "wide" | "auto" | "narrow";
  /** 놓인 곳 높이를 채움 — 위 칸은 제자리 · 카드 몸(넓은 꼴은 칸마다 몸)만 스크롤. 모달 · 시트 · 드로어 · 팝오버 몸통 안이면 몸통 높이(창은 height 를 줌) · 화면 본문(PageShell)에 바로 두면 화면 아래 끝(붙은 아래 띠가 있으면 그 위)까지 · 그 밖은 놓인 칸의 높이(기본 false — 내용 높이 · 문서 스크롤) */
  fill?: boolean;
  /** @deprecated 받되 쓰지 않음 — 검색 필드는 기본 높이 · 줄 높이는 목록 값 */
  size?: "md" | "lg";
  disabled?: boolean;
  /** 고른 것 띠(좁은 꼴 · 여럿 고르기 · 고른 차례) — 다섯 칸까지 하나씩(누르면 빠짐) · 넘으면 요약 줄(겹친 아바타 + n명 → 고른 목록) · 비면 접히고 첫 사람을 고르면 펼침 · 바깥에 고른 목록이 따로 있으면 false(기본 true) */
  summary?: boolean;
  /**
   * 한 사람의 상세(한 사람 고르기 multiple={false} 에서만) — 고른 사람(소속 경로 글 path 를 붙임)과 놓인 꼴(place.variant)을 받아 그릴 것.
   * 넓은 꼴은 셋째 칸(세 칸 1 : 1 : 1.5 · 고른 사람 칸 대신 · 고르기 전은 「사람을 고르세요」 · variant card),
   * 좁은 꼴은 사람 줄 끝이 셰브런이 되고 누르면 그 사람을 고르며 같은 카드 안에 밀어 넣는 보기(push · variant plain · fill 이면 카드 몸은 스크롤하지 않고 상세가 남는 높이를 채움 — AccessPanel 은 헤더 · 도구 줄 제자리 · 줄 칸만 스크롤 · 위 검색 필드는 접음 · 뒤로 = 헤더 「‹ 조직도」 · 오른쪽 쓸기 · ←).
   * 예: detail={(p, place) => <AccessPanel {...place} person={p} items={items} value={allowed} onChange={save} />}
   */
  detail?: (
    person: OrgPerson & { path: string },
    place: { variant: "card" | "plain" },
  ) => ReactNode;
  /** 묶음 이름 — 목록의 접근성 이름 */
  label?: ReactNode;
  /** @deprecated 받되 쓰지 않음 — 세로선 · 펼치는 패널이 없는 꼴 */
  line?: Line;
  /** @deprecated 받되 쓰지 않음 — 펼치는 패널이 없는 꼴(지금 부서 카드에서 들어감) */
  defaultExpanded?: string[];
  /** @deprecated 받되 쓰지 않음 — 놓인 곳 높이를 채우고 카드 몸만 스크롤하려면 fill */
  sticky?: boolean;
  className?: string;
  style?: CSSProperties;
}

/**
 * OrgPicker — 조직도에서 고르기. 지금 부서 카드 하나 — 헤더 띠([경로 + 사람 수] · [전체 선택]) + 사람 줄(끝 체크 · 줄 누름) · 아래 부서 줄(「41명 · 3명 선택」 · 끝 셰브런 · 누르면 들어감).
 * 들어가면 카드 몸만 옆으로 밀림(계층 이동 · ViewSwitch depth — 같은 단 이동 · 찾기는 옅게) · 경로가 셋 이상이면 「… / 지금 부서」(펴면 그 칸 안 가로 넘김). 맨 위 부서가 하나면 그 부서가 시작 부서.
 * 부서 통째 고르기는 그 부서에 들어가 헤더 「전체 선택」 — 부서 줄에는 고르기 칸이 없음(사람이 없는 끝 부서도 같음).
 * 좁은 꼴(터치)은 오른쪽으로 쓸면 한 단 위 · 고른 목록이면 조직도로(손가락을 따라 움직이고 놓으면 넘어가거나 제자리 — ViewSwitch 쓸기 그대로) · 맨 위 · 찾기 결과는 없음 · 왼쪽(앞으로)은 없음 · 시트 · 창 안에서도 같음 · 키보드(←) · 경로 누름은 그대로 · 넓은 꼴은 쓸기 없음.
 * @param layout  wide(기본) 는 세 칸 — 조직도(Tree 세로선 · 부서만 · 누르면 그 부서 카드 · fill 이면 경로 한 줄) · 지금 부서 카드 · 고른 사람(좁은 꼴 고른 목록과 같은 목록 · 전체 해제) · 놓인 칸 752 미만 · 폰이면 좁은 꼴
 * @param fill  놓인 곳 높이를 채우고 카드 몸만 스크롤(문서는 스크롤되지 않음)
 * @param summary  고른 것 띠 — 많으면 요약 줄 → 고른 목록(부서 전체 묶음 · 개별 선택 · 제외)
 */
export declare function OrgPicker<M extends boolean = true>(
  props: OrgPickerProps<M>,
): JSX.Element;
