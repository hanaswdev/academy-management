import { useState } from "react";
import { formatTel } from "../../design-system";
import { ApiError } from "../../utils/api";

// 셔틀(21) 화면 공용: 코드 → 이름, 저장 상태, 폰 시트/PC 창

export const DIRECTIONS = { pickup: "등원", drop: "귀가" };
export const DIRECTION_ITEMS = [
  { value: "pickup", label: "등원(픽업)" },
  { value: "drop", label: "귀가(드롭)" },
];
/** ISO 요일 1=월 ~ 7=일 */
export const WEEKDAY_LABELS = ["월", "화", "수", "목", "금", "토", "일"];
export const WEEKDAY_OPTIONS = WEEKDAY_LABELS.map((l, i) => ({ value: String(i + 1), label: `${l}요일` }));
export const RUN_STATUS_TONES = { planned: "gray", ready: "info", running: "warning", ended: "success" };
export const RIDER_TONES = { boarded: "info", dropped: "success", absent: "gray" };
export const FREQ_LABELS = { daily: "매일", weekly: "매주", monthly: "매월" };

const pad = (n) => String(n).padStart(2, "0");
export const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const addDays = (s, n) => {
  const d = new Date(`${s}T00:00`);
  d.setDate(d.getDate() + n);
  return ymd(d);
};
/** 그 주 월요일 */
export const monday = (s) => {
  const d = new Date(`${s}T00:00`);
  return addDays(s, -((d.getDay() + 6) % 7));
};
/** ISO 일시 → HH:MM (기기 시간대 = KST 가정) */
export const hm = (iso) => {
  if (!iso) return "";
  const d = new Date(iso);
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
};
export const tel = (v) => (v ? formatTel(v) : "-");
export const place = (loc, detail) => [loc, detail].filter(Boolean).join(" ");
export const num = (n) => (n == null ? "-" : Number(n).toLocaleString("ko-KR"));
export const toInt = (v) => {
  const d = String(v ?? "").replace(/[^0-9]/g, "");
  return d ? Number(d) : null;
};

/** 저장 상태: run(async fn) → 성공이면 onDone(결과) */
export function useSubmit(onDone) {
  const [state, setState] = useState({ saving: false, error: null, errors: {} });
  const run = async (fn) => {
    setState({ saving: true, error: null, errors: {} });
    try {
      const out = await fn();
      setState({ saving: false, error: null, errors: {} });
      onDone(out);
    } catch (err) {
      setState({ saving: false, error: err.message, errors: err instanceof ApiError && err.fields ? err.fields : {} });
    }
  };
  return [state, run];
}

/** 안전수칙을 카테고리별로 묶고 전체 순서 번호를 붙인다 */
export function groupRules(rules) {
  const out = [];
  (rules ?? []).forEach((r, i) => {
    let g = out.find((x) => x.category === r.category);
    if (!g) out.push((g = { category: r.category, rules: [] }));
    g.rules.push({ ...r, no: i + 1 });
  });
  return out;
}
