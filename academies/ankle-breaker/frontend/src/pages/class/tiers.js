// 세션 할인 구간 값 변환・요약 (14・15)
import { rangeText, rateText } from "../../constants/classes";

const num = (v) => (v == null ? "" : String(v));

/** 서버 구간 → 편집 값 */
export const tiersToDraft = (tiers = []) => tiers.map((t) => ({ min_sessions: num(t.min_sessions), max_sessions: num(t.max_sessions), rate: num(t.rate), prepay_rate: num(t.prepay_rate) }));

/** 편집 값 → 서버 본문 */
export const draftToTiers = (rows, prepay) =>
  rows.map((r) => ({
    min_sessions: r.min_sessions,
    max_sessions: r.max_sessions === "" ? null : r.max_sessions,
    rate: r.rate,
    ...(prepay ? { prepay_rate: r.prepay_rate === "" ? null : r.prepay_rate } : {}),
  }));

/** 구간 한 줄 요약: "4~9회 16.67% · 10회 이상 20%" */
export const tiersSummary = (tiers = [], prepay = false) =>
  tiers
    .filter((t) => t.rate > 0 || (prepay && t.prepay_rate > 0))
    .map((t) => `${rangeText(t.min_sessions, t.max_sessions)} ${rateText(t.rate)}${prepay && t.prepay_rate ? `(선등록 ${rateText(t.prepay_rate)})` : ""}`)
    .join(" · ");
