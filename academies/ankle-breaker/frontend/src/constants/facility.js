// 시설관리 (06_FACILITY_CHECKLIST.md) 코드 → 이름

const options = (labels) => Object.entries(labels).map(([value, label]) => ({ value, label }));

export const ITEM_TYPES = { cleaning: "청소", tidying: "정리", inspection: "점검", order: "주문" };
export const ITEM_TYPE_TONES = { cleaning: "blue", tidying: "green", inspection: "amber", order: "purple" };
export const ITEM_TYPE_OPTIONS = options(ITEM_TYPES);

export const FREQUENCIES = { daily: "매일", weekly: "매주", monthly: "매월", as_needed: "수시" };
export const FREQUENCY_OPTIONS = options(FREQUENCIES);

export const DUE_TIMINGS = { none: "없음", before_open: "영업 시작 전", after_close: "영업 종료 후" };
export const DUE_TIMING_OPTIONS = options(DUE_TIMINGS);

// ISO 요일 1(월) ~ 7(일)
export const WEEKDAYS = { 1: "월", 2: "화", 3: "수", 4: "목", 5: "금", 6: "토", 7: "일" };
export const WEEKDAY_OPTIONS = Object.entries(WEEKDAYS).map(([value, label]) => ({ value, label: `${label}요일` }));
export const DAY_OPTIONS = Array.from({ length: 31 }, (_, i) => ({ value: String(i + 1), label: `${i + 1}일` }));

export const WASTE_TYPES = {
  general: "일반",
  recycle: "재활용",
  food: "음식물",
  bulky: "대형",
  vinyl: "비닐류",
  nonflammable: "불연성",
};
export const WASTE_TYPE_TONES = {
  general: "neutral",
  recycle: "blue",
  food: "amber",
  bulky: "purple",
  vinyl: "teal",
  nonflammable: "red",
};
export const WASTE_TYPE_OPTIONS = options(WASTE_TYPES);

/** "매주 · 수요일", "매월 · 25일" */
export function frequencyText(item) {
  const base = FREQUENCIES[item.frequency] ?? item.frequency;
  if (item.frequency === "weekly" && item.base_weekday) return `${base} · ${WEEKDAYS[item.base_weekday]}요일`;
  if (item.frequency === "monthly" && item.base_day) return `${base} · ${item.base_day}일`;
  return base;
}
