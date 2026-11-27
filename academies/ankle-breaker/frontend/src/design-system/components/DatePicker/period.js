// 기간 값 계산 — DatePicker nav · PeriodNav 가 같이 쓴다(다른 모듈을 import 하지 않음 · check:logic 이 바로 읽음)
// 값 꼴: day 'YYYY-MM-DD' · day-time 'YYYY-MM-DDTHH:MM' · week 그 주 첫날 'YYYY-MM-DD' · month 'YYYY-MM' · quarter 'YYYY-Q1' · year 'YYYY' · range { start, end }
const pad = (n) => String(n).padStart(2, "0");
const iso = (d) =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const date = (s) =>
  new Date(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10));
const plus = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const DAY = 864e5;
const WEEK = ["일", "월", "화", "수", "목", "금", "토"];

/** 값을 dir(±1 · 0 = 그대로) 단위만큼 옮긴 새 값과 그 기간의 처음 · 끝 날 — 값이 없으면 null */
export function stepValue(mode, value, dir) {
  if (!value) return null;
  if (mode === "range" || mode === "range-time") {
    if (!value.start || !value.end) return null;
    const s = date(value.start),
      e = date(value.end);
    const n = Math.round((e - s) / DAY) + 1;
    const v = {
      ...value,
      start: iso(plus(s, dir * n)),
      end: iso(plus(e, dir * n)),
    };
    return { v, from: v.start, to: v.end };
  }
  if (mode === "year") {
    const y = +value + dir;
    return { v: String(y), from: `${y}-01-01`, to: `${y}-12-31` };
  }
  if (mode === "quarter") {
    const t = +value.slice(0, 4) * 4 + (+value.slice(-1) - 1) + dir;
    const y = Math.floor(t / 4),
      q = (t % 4) + 1;
    const last = iso(new Date(y, q * 3, 0));
    return { v: `${y}-Q${q}`, from: `${y}-${pad(q * 3 - 2)}-01`, to: last };
  }
  if (mode === "month") {
    const d = new Date(+value.slice(0, 4), +value.slice(5, 7) - 1 + dir, 1);
    const v = iso(d).slice(0, 7);
    return {
      v,
      from: `${v}-01`,
      to: iso(new Date(d.getFullYear(), d.getMonth() + 1, 0)),
    };
  }
  const day = iso(plus(date(value), dir * (mode === "week" ? 7 : 1)));
  const v = mode === "day-time" ? day + value.slice(10) : day;
  return {
    v,
    from: day,
    to: mode === "week" ? iso(plus(date(day), 6)) : day,
  };
}

/** 오늘(now)이 든 기간의 값 — weekStart 0 일 · 1 월 */
export function currentPeriod(mode, now = new Date(), weekStart = 0) {
  const y = now.getFullYear(),
    m = now.getMonth();
  if (mode === "year") return String(y);
  if (mode === "quarter") return `${y}-Q${Math.floor(m / 3) + 1}`;
  if (mode === "month") return `${y}-${pad(m + 1)}`;
  if (mode === "week")
    return iso(plus(now, -((now.getDay() - weekStart + 7) % 7)));
  return iso(now);
}

/** a 에서 b 까지 몇 기간인가(b 가 뒤면 양수) */
export function periodsBetween(mode, a, b) {
  if (mode === "year") return +b - +a;
  const idx = (v) =>
    mode === "quarter"
      ? +v.slice(0, 4) * 4 + +v.slice(-1)
      : +v.slice(0, 4) * 12 + +v.slice(5, 7);
  if (mode === "quarter" || mode === "month") return idx(b) - idx(a);
  const days = Math.round((date(b) - date(a)) / DAY);
  return mode === "week" ? Math.round(days / 7) : days;
}

const REL = {
  day: ["오늘", "어제", "내일", "일"],
  week: ["이번 주", "지난주", "다음 주", "주"],
  month: ["이번 달", "지난달", "다음 달", "개월"],
  quarter: ["이번 분기", "지난 분기", "다음 분기", "분기"],
  year: ["올해", "지난해", "내년", "년"],
};
/** 지금 기간으로 돌아가는 버튼 글 — 오늘 · 이번 주 · 이번 달 · 이번 분기 · 올해 */
export const currentWord = (mode) => REL[mode][0];

/** 보조 글 — 지금 기간에서 떨어진 정도(이번 주 · 지난주 · 3주 전 · 2개월 후) */
export function relativeLabel(mode, value, now = new Date(), weekStart = 0) {
  const n = periodsBetween(mode, currentPeriod(mode, now, weekStart), value);
  const [is, prev, next, unit] = REL[mode];
  if (n === 0) return is;
  if (n === -1) return prev;
  if (n === 1) return next;
  return n < 0 ? `${-n}${unit} 전` : `${n}${unit} 후`;
}

/** 기간 이름 — 날 11월 20일 (금) · 주 11월 16일 – 22일 · 달 2026년 11월 · 분기 2026년 4분기 · 해 2026년. 날 · 주는 올해가 아니면 해를 붙인다 */
export function periodLabel(mode, value, now = new Date()) {
  if (mode === "year") return `${value}년`;
  if (mode === "quarter")
    return `${value.slice(0, 4)}년 ${value.slice(-1)}분기`;
  if (mode === "month") return `${value.slice(0, 4)}년 ${+value.slice(5, 7)}월`;
  const s = date(value);
  const yr = (d) =>
    d.getFullYear() === now.getFullYear() ? "" : `${d.getFullYear()}년 `;
  const md = (d) => `${d.getMonth() + 1}월 ${d.getDate()}일`;
  if (mode === "day") return `${yr(s)}${md(s)} (${WEEK[s.getDay()]})`;
  const e = plus(s, 6);
  const end =
    e.getFullYear() !== s.getFullYear()
      ? `${e.getFullYear()}년 ${md(e)}`
      : e.getMonth() !== s.getMonth()
        ? md(e)
        : `${e.getDate()}일`;
  const head =
    e.getFullYear() !== s.getFullYear() ? `${s.getFullYear()}년 ` : yr(s);
  return `${head}${md(s)} – ${end}`;
}

/** 값 목록(options · 오름차순) 안에서 dir 쪽 이웃 값 — 목록 밖 값이면 그 자리에서 가장 가까운 쪽 · 없으면 null */
export function neighborOption(options, value, dir) {
  if (dir < 0) {
    for (let i = options.length - 1; i >= 0; i--)
      if (options[i] < value) return options[i];
    return null;
  }
  for (const o of options) if (o > value) return o;
  return null;
}
