import { kstToday } from "./format";

export const QUICK_RANGES = [
  { days: 1, label: "오늘" },
  { days: 7, label: "7일" },
  { days: 30, label: "30일" },
  { days: 90, label: "90일" },
];

/** Last `days` days in KST, inclusive of today. */
export function quickRange(days) {
  return { from: kstToday(-(days - 1)), to: kstToday() };
}
