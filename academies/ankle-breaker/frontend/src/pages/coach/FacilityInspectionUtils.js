// 시설 점검(22) 화면 도우미
import { DUE_TIMINGS, ITEM_TYPES, WEEKDAYS, frequencyText } from "../../constants/facility";

const KST_TIME = new Intl.DateTimeFormat("ko-KR", { timeZone: "Asia/Seoul", hour: "2-digit", minute: "2-digit", hour12: false });

/** ISO 시각 → "21:40" (KST) */
export const hm = (iso) => (iso ? KST_TIME.format(new Date(iso)) : "");

/** "2026-11-27" → "2026-11-27 (금)" */
export function dayWithWeekday(ymd) {
  const d = new Date(`${ymd}T00:00:00`);
  return `${ymd} (${WEEKDAYS[d.getDay() === 0 ? 7 : d.getDay()]})`;
}

/** 체크 기록 한 줄: "미나 21:40" (지난날이면 날짜 앞에) */
export function checkedText(check, day) {
  if (!check) return "";
  const when = check.check_date !== day ? `${check.check_date.slice(5).replace("-", "/")} ${hm(check.checked_at)}` : hm(check.checked_at);
  return `${check.checked_by_name ?? "알 수 없음"} ${when}`;
}

/** 항목 태그: 유형 · 마감 시점 · 기준 요일/일 · 사진 필수 */
export function itemTags(item) {
  const tags = [{ key: "type", label: ITEM_TYPES[item.item_type] ?? item.item_type, tone: "gray" }];
  if (item.due_timing && item.due_timing !== "none") {
    tags.push({ key: "due", label: DUE_TIMINGS[item.due_timing], tone: item.due_timing === "after_close" ? "amber" : "blue" });
  }
  if (item.base_weekday || item.base_day) tags.push({ key: "base", label: frequencyText(item), tone: "purple" });
  if (item.photo_required) tags.push({ key: "photo", label: "사진 필수", tone: "teal" });
  return tags;
}

export const STATUS_LABELS = { ok: "완료", issue: "이상 있음", missed: "미완료", open: "진행 중" };
export const STATUS_TONES = { ok: "green", issue: "red", missed: "amber", open: "gray" };

export const won = (n) => `${Number(n).toLocaleString("ko-KR")}원`;
