// 손으로 친 시각 — 순수 함수(다른 모듈을 import 하지 않는다 · check:logic 이 바로 읽는다)

const pad = (n) => String(n).padStart(2, "0");
/** 분 → 'HH:MM' */
const hm = (t) => `${pad(Math.floor(t / 60))}:${pad(t % 60)}`;

/** 친 숫자를 보이는 글로 — "9" · "09" · "09:3" · "09:30"(콜론은 셋째 숫자부터 자동) */
export function typedText(digits) {
  const d = String(digits ?? "").slice(0, 4);
  return d.length <= 2 ? d : `${d.slice(0, 2)}:${d.slice(2)}`;
}

/**
 * 친 숫자 → 시각. "9" · "09" = 9시 · "930" = 9:30 · "0930" = 09:30
 * 범위 밖(24시 · 60분 이상)은 가장 가까운 값 · minuteStep 이 있으면 가장 가까운 단계 · min('HH:MM')보다 이르면 그 뒤 첫 단계
 * 반환: { time: 'HH:MM', notes: ["range" | "step" | "min"] } · 숫자가 없으면 null
 */
export function parseTyped(digits, { minuteStep = 1, min } = {}) {
  const d = String(digits ?? "")
    .replace(/\D/g, "")
    .slice(0, 4);
  if (!d) return null;
  let h, m;
  if (d.length <= 2) [h, m] = [+d, 0];
  else if (d.length === 3) [h, m] = [+d[0], +d.slice(1)];
  else [h, m] = [+d.slice(0, 2), +d.slice(2)];
  const notes = [];
  if (h > 23 || m > 59) notes.push("range");
  h = Math.min(h, 23);
  m = Math.min(m, 59);
  const step = Math.max(1, minuteStep);
  const last = 23 * 60 + Math.floor(59 / step) * step;
  const s = Math.round(m / step) * step;
  if (s !== m) notes.push("step");
  let t = Math.min(h * 60 + s, last);
  const lo = /^(\d{1,2}):(\d{2})$/.exec(min ?? "");
  if (lo) {
    const lm = +lo[1] * 60 + +lo[2];
    if (t < lm) {
      t = Math.min(Math.ceil(lm / step) * step, last);
      notes.push("min");
    }
  }
  return { time: hm(t), notes };
}

/** 맞춘 까닭 글 — 쓰는 사람에게 보이는 한 줄(맞추지 않았으면 "") */
export function typedNote(notes, { from, to, minuteStep = 1 } = {}) {
  if (!notes?.length) return "";
  const why = notes.includes("min")
    ? "고를 수 있는 가장 이른 시각으로"
    : notes.includes("range")
      ? "가장 가까운 시각으로"
      : `${minuteStep}분 단위로`;
  return `${from} → ${to} · ${why} 맞췄습니다`;
}

/** 휠 한 칸에 친 숫자가 다 찼는지 — 두 자리이거나 숫자를 하나 더 붙이면 top(시 23 · 분 59)을 넘을 때 */
export const typedFull = (digits, top) =>
  digits.length >= 2 || +digits * 10 > top;

/** 휠 한 칸(part "h" 시 · "m" 분)에 친 숫자를 지금 시각(time 'HH:MM')에 넣음 — parseTyped 결과에 from(친 그대로의 시각 글)을 더함 */
export function typedPart(part, digits, time, opts) {
  const [h, m] = time.split(":");
  const d = digits.padStart(2, "0");
  const from = part === "h" ? `${d}:${m}` : `${h}:${d}`;
  return { ...parseTyped(from, opts), from };
}
