// 날짜 계산 도우미. 날짜는 늘 지역 시각의 'YYYY-MM-DD' 문자열로 다룬다.

const pad = (n) => String(n).padStart(2, "0");
export const WEEKDAY_LABELS = ["일", "월", "화", "수", "목", "금", "토"];

export const toDate = (s) => {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, m - 1, d);
};
export const fmt = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const today = () => fmt(new Date());
export const addDays = (s, n) => {
  const d = toDate(s);
  d.setDate(d.getDate() + n);
  return fmt(d);
};
export const weekday = (s) => toDate(s).getDay(); // 0 일 ~ 6 토
export const weekStart = (s) => addDays(s, -weekday(s));
export const monthOf = (s) => s.slice(0, 7);
export const monthStart = (s) => `${monthOf(s)}-01`;

/** 월간 격자: 그 달 1일이 든 주의 일요일 ~ 말일이 든 주의 토요일 */
export function monthGrid(s) {
  const first = toDate(monthStart(s));
  const last = new Date(first.getFullYear(), first.getMonth() + 1, 0);
  const start = weekStart(fmt(first));
  const end = addDays(fmt(last), 6 - last.getDay());
  const weeks = [];
  for (let d = start; d <= end; d = addDays(d, 7)) {
    weeks.push(Array.from({ length: 7 }, (_, i) => addDays(d, i)));
  }
  return { start, end, weeks };
}

/** 보기별 조회 기간 */
export function rangeOf(view, anchor) {
  if (view === "month") {
    const { start, end } = monthGrid(anchor);
    return { start, end };
  }
  if (view === "week") {
    const start = weekStart(anchor);
    return { start, end: addDays(start, 6) };
  }
  return { start: anchor, end: anchor };
}

/** '11월 26일 (목)' */
export const dayLabel = (s, withYear = false) => {
  const d = toDate(s);
  return `${withYear ? `${d.getFullYear()}년 ` : ""}${d.getMonth() + 1}월 ${d.getDate()}일 (${WEEKDAY_LABELS[d.getDay()]})`;
};
/** '11-26 목' */
export const shortDay = (s) => `${s.slice(5)} ${WEEKDAY_LABELS[weekday(s)]}`;

/** 날짜별 아이템 목록 { 'YYYY-MM-DD': [item] } (여러 날 일정은 걸친 날마다) */
export function byDay(items, start, end) {
  const map = {};
  for (const it of items) {
    const from = it.start_date < start ? start : it.start_date;
    const to = it.end_date > end ? end : it.end_date;
    for (let d = from; d <= to; d = addDays(d, 1)) (map[d] ??= []).push(it);
  }
  return map;
}

/** 시간 글: 하루 종일 / 10:00–11:00 / 여러 날이면 날짜 포함 */
export function timeText(it) {
  const multi = it.start_date !== it.end_date;
  if (it.all_day) return multi ? `${it.start_date.slice(5)} ~ ${it.end_date.slice(5)}` : "하루 종일";
  if (multi) return `${it.start_date.slice(5)} ${it.start_time} ~ ${it.end_date.slice(5)} ${it.end_time}`;
  return `${it.start_time}–${it.end_time}`;
}
