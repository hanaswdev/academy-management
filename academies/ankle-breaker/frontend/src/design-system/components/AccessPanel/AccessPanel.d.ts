import type { CSSProperties, HTMLAttributes, JSX, ReactNode, Ref } from "react";
import type { TextFieldProps } from "../TextField/TextField";

/** 권한 줄 하나 — 이름 · 부제(ID 등) · 끝 Switch */
export interface AccessItem {
  id: string;
  label: string;
  /** 이름 아래 보조 글(「ID 1002」) — 찾기에도 쓴다 */
  description?: string;
  /** 켜고 끌 수 없음 — 줄은 보이고 Switch 가 꺼짐 */
  disabled?: boolean;
}

/** 헤더의 사람 — 아바타 · 이름 직위(굵게) · 아래 줄(소속 · 사번 등) */
export interface AccessPerson {
  name: string;
  /** 이름 뒤에 붙는 직위 */
  description?: string;
  /** 사진 주소(OrgPerson.src 와 같은 이름 — OrgPicker detail 이 넘기는 사람을 그대로 줘도 됨) — 없으면 이름 첫 글자 */
  src?: string;
  /** 아래 줄 글(소속 경로 · 사번) */
  path?: string;
}

export interface AccessPanelProps extends Omit<
  HTMLAttributes<HTMLElement>,
  "className" | "style" | "onChange"
> {
  ref?: Ref<HTMLElement>;
  /** 놓인 꼴 — card(기본) 리스트 카드 하나(네 모서리 · 카드 밖에 홀로 놓일 때) · plain 끝에서 끝(모서리 · 테두리 없음 — 시트 · 모달 몸통 · 폰 상세처럼 폭 전체) · List variant 와 같은 이름 · 뜻 */
  variant?: "card" | "plain";
  /** 헤더의 사람 — 없으면 헤더에 「n / N 접근 가능」만 */
  person?: AccessPerson;
  /** 권한 줄 — 불러오는 동안 undefined(목록 뼈대) */
  items?: AccessItem[];
  /** 허용한 id */
  value?: string[];
  /** 줄 하나를 켜고 끌 때마다 — 바뀐 값 전체와 바뀐 줄(id · on). 저장 버튼은 없다(줄마다 바로 저장하는 서비스는 change 를 쓴다) */
  onChange?: (value: string[], change: { id: string; on: boolean }) => void;
  /** 검색 필드(이름 · 부제) — 기본 true */
  searchable?: boolean;
  /** 검색 필드(TextField) 설정 — value · onChange 는 AccessPanel 몫 */
  searchProps?: Omit<
    Partial<TextFieldProps>,
    "value" | "defaultValue" | "onChange" | "onValueChange"
  >;
  /** 모든 줄을 끔 */
  disabled?: boolean;
  /** 목록의 접근성 이름 */
  label?: string;
  className?: string;
  style?: CSSProperties;
}

/**
 * AccessPanel — 한 사람에게 줄 권한 패널(리스트 카드 하나).
 * 헤더 왼쪽 아바타 · 이름 직위 · 아래 줄(소속 · 사번) · 오른쪽 「n / N 접근 가능」(허용 수 크게). 그 아래 검색 필드 · 세그먼트(전체 · 허용 · 미허용 — 수는 늘 전체 기준 · 보는 거르기만).
 * 줄은 이름 · 부제 · 끝 Switch — 줄 어디를 눌러도 켜고 끔 · 줄 사이 선 없음 · 놓인 곳에 높이가 있으면 채우고 줄 칸만 스크롤.
 * OrgPicker `detail`(한 사람 고르기의 상세)에 넣거나 따로 쓴다.
 */
export declare function AccessPanel(props: AccessPanelProps): JSX.Element;
