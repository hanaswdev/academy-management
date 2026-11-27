// 유니폼・백넘버(18_UNIFORM.md) 코드 → 이름・색

const options = (labels) => Object.entries(labels).map(([value, label]) => ({ value, label }));

export const UNIFORM_ITEMS = { set: "세트", top: "상의", bottom: "하의" };
export const UNIFORM_SIZES = ["5S", "4S", "3S", "2S", "S", "M", "L", "XL", "2XL", "3XL", "4XL", "5XL"];
export const UNIFORM_SIZE_OPTIONS = UNIFORM_SIZES.map((s) => ({ value: s, label: s }));
export const UNIFORM_STATUSES = {
  unpaid: "입금전",
  paid: "입금확인",
  waiting_order: "주문대기",
  ordered: "주문완료",
  arrived: "입고완료",
  delivered: "전달완료",
  cancelled: "취소",
};
export const UNIFORM_STATUS_TONES = {
  unpaid: "warning",
  paid: "info",
  waiting_order: "purple",
  ordered: "blue",
  arrived: "success",
  delivered: "gray",
  cancelled: "error",
};
export const UNIFORM_METHODS = { transfer: "계좌이체", card: "카드", cash: "현금", toss: "토스(온라인)" };
export const UNIFORM_METHOD_OPTIONS = options(UNIFORM_METHODS);
export const VENDOR_METHOD_OPTIONS = options({ transfer: "계좌이체", card: "카드", cash: "현금" });
/** 되돌리면 가는 단계 */
export const REVERT_TO = { paid: "unpaid", waiting_order: "paid", ordered: "waiting_order", arrived: "ordered", delivered: "arrived" };

export const sizesText = (u) => `${u.top_size ?? "-"} / ${u.bottom_size ?? "-"}`;
/** 멤버 상세 등에서 한 줄 요약 */
export const uniformText = (u) =>
  [`상의 ${u.top_size ?? "-"} · 하의 ${u.bottom_size ?? "-"}`, u.lettering != null ? `등번호 ${u.lettering}` : null, u.marking_name].filter(Boolean).join(" · ");
