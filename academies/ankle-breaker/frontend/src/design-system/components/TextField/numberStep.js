/** 숫자 칸 값 맞춤 · 증감 — TextField 의 min · max · step(다른 모듈을 불러오지 않음 · check:logic 이 읽는다) */
const places = (x) => (String(x).split(".")[1] ?? "").length;

/** 범위 안으로 · step 칸(min 기준)에 맞춤 · 소수 자리는 step 을 따른다 */
export function fitNumber(n, { min, max, step } = {}) {
  if (!Number.isFinite(n)) return n;
  if (step > 0) {
    const base = min ?? 0;
    n = base + Math.round((n - base) / step) * step;
    n = Number(n.toFixed(Math.max(places(step), places(base))));
  }
  if (min != null) n = Math.max(min, n);
  if (max != null) n = Math.min(max, n);
  return n;
}

/** 한 칸 올림(dir 1) · 내림(-1) — 빈 값은 min(없으면 0)에서 시작 */
export function stepNumber(n, dir, { min, max, step } = {}) {
  const from = Number.isFinite(n) ? n : (min ?? 0);
  const next = Number.isFinite(n) ? from + dir * (step || 1) : from;
  return fitNumber(next, { min, max, step });
}
