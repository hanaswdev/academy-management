import type { JSX, ReactNode, Ref } from "react";
import type { OrgNode, OrgPickerProps, OrgPickerValue } from "./OrgPicker";

export interface OrgPickerModalProps<M extends boolean = true> extends Omit<
  OrgPickerProps<M>,
  "nodes" | "value" | "onChange" | "fill" | "title" | "ref"
> {
  /** 안의 OrgPicker 뿌리 — 보이는 부서 줄(`[data-dept]`)을 관찰해 사람 사진(`OrgPerson.src`)을 늦게 채우는 훅을 붙일 때 · 창이 열려 nodes 가 있을 때만 붙음 */
  ref?: Ref<HTMLDivElement>;
  open: boolean;
  /** 닫을 때 — 취소 · ✕ · 바탕 · Esc(값 그대로) · 「완료」 뒤("confirm") */
  onClose?: (why: string) => void;
  /** 「완료」 — 안에서 고른 값 · 받은 뒤 창은 닫힘(onClose "confirm") */
  onConfirm?: (value: OrgPickerValue<M>) => void;
  title: ReactNode;
  /** 열 때의 값 — 안에서는 따로 고치고 「완료」 때만 onConfirm 으로 넘김 · 바꾼 채 닫으려 하면 확인 모달 */
  value?: OrgPickerValue<M>;
  /** 조직도 — 불러오는 동안 undefined(목록 뼈대) */
  nodes?: OrgNode[];
}

/**
 * OrgPickerModal — 조직도에서 고르는 창. 서비스는 열고 닫기 · 받은 값만 맡는다.
 * PC 큰 모달(폭 1032 · 높이 min(640px, 80vh) · 세 칸 · [취소][완료]) · 폰(639 이하) 꽉 찬 시트(좁은 꼴 · 아래 「완료」).
 * 안의 OrgPicker 는 fill · 찾기 · 여럿 고르기 그대로 — 그 밖의 OrgPicker props(searchable · searchProps · summary · layout · disabled · label)는 그대로 넘김.
 */
export declare function OrgPickerModal<M extends boolean = true>(
  props: OrgPickerModalProps<M>,
): JSX.Element | null;
