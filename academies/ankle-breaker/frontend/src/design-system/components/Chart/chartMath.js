// 차트 계산 — 색 차례 · 눈금 · 글자 폭 · 값 글자 자리. 다른 모듈을 import 하지 않는다(check:logic 이 node 로 바로 읽는다)

/** 계열 색 차례 — 여섯을 넘으면 같은 차례를 패널 색과 섞어 연하게 */
const SERIES_COLORS = [
  "var(--color-chart-1)",
  "var(--color-chart-2)",
  "var(--color-chart-3)",
  "var(--color-chart-4)",
  "var(--color-chart-5)",
  "var(--color-chart-6)",
];

export function seriesColor(i) {
  const base = SERIES_COLORS[i % SERIES_COLORS.length];
  return i < SERIES_COLORS.length
    ? base
    : `color-mix(in srgb, ${base} 55%, var(--color-bg-primary))`;
}

/** 그림 높이 규격 — sm(반 폭 카드) · md(기본) · lg. 숫자를 주면 그 px */
const HEIGHTS = { sm: 200, md: 240, lg: 280 };
export const heightOf = (h) =>
  typeof h === "number" ? h : (HEIGHTS[h] ?? HEIGHTS.md);

const MIN_SPAN = 0.2; // 0 에서 시작하지 않는 축의 최소 폭 = 가장 큰 값의 20%

/** 깔끔한 눈금(1 · 2 · 2.5 · 5 × 10ⁿ) — zero=false 면 값 근처부터, 단 폭은 가장 큰 값의 20% 이상(작은 변화가 크게 출렁여 보이지 않게) */
export function niceTicks(lo, hi, { zero = true, count = 4 } = {}) {
  let min = lo;
  let max = hi;
  if (zero) {
    min = Math.min(0, min);
    max = Math.max(0, max);
  } else {
    const need = Math.max(Math.abs(max), Math.abs(min)) * MIN_SPAN;
    if (max - min < need) {
      const mid = (max + min) / 2;
      min = mid - need / 2;
      max = mid + need / 2;
      if (min < 0 && lo >= 0) {
        max -= min;
        min = 0;
      }
    }
  }
  if (min === max) max = min + 1;
  const raw = (max - min) / count;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw);
  min = Math.floor(min / step) * step;
  max = Math.ceil(max / step) * step;
  const ticks = [];
  for (let v = min; v <= max + step / 2; v += step)
    ticks.push(Number(v.toFixed(10)));
  return { min, max, step, ticks };
}

/** 값 글자 — 천 단위 쉼표 · 소수는 한 자리까지 */
export function formatValue(v, unit = "") {
  if (v == null) return "–";
  const s = Number.isInteger(v)
    ? v.toLocaleString("ko-KR")
    : v.toLocaleString("ko-KR", { maximumFractionDigits: 1 });
  return `${v < 0 ? "−" : ""}${s.replace("-", "")}${unit}`;
}

/** 12px(--font-size-xs) 글자 폭 어림 — 한글 12 · 그 밖 7 */
export const textWidth = (t) =>
  [...String(t)].reduce((a, c) => a + (/[ㄱ-힝]/.test(c) ? 12 : 7), 0);

/** 칸 이름을 몇 칸마다 하나씩 보일지 — 이름 하나가 차지할 폭(px)과 쓸 수 있는 폭 */
export function labelEvery(count, labelWidth, width) {
  if (count <= 1) return 1;
  if (width <= labelWidth) return count; // 한 칸도 안 들어가면 첫 칸만
  return Math.max(1, Math.ceil((count * labelWidth) / width));
}

/** 보일 칸 이름 번호 — every 칸마다 하나 · 마지막 칸(가장 최근)은 늘 두고, 바로 앞 이름과 every 안으로 붙으면 앞 이름을 뺀다 */
export function labelIndices(count, every) {
  const out = [];
  for (let i = 0; i < count; i += every) out.push(i);
  const last = count - 1;
  if (count > 0 && out.at(-1) !== last) {
    if (last - out.at(-1) < every) out.pop();
    out.push(last);
  }
  return out;
}

/** 글자 가운데를 [lo, hi] 안으로 — 첫 · 끝 칸 글자가 그림 밖으로 나가지 않게 */
export const clampText = (cx, text, lo, hi) => {
  const h = textWidth(text) / 2 + 2;
  return Math.min(Math.max(cx, lo + h), hi - h);
};

/** 한 칸의 값 글자들을 gap 이상 벌려 [top, bottom] 안에 둔다 — 돌려주는 차례는 넣은 차례 그대로 */
export function spreadLabels(ys, gap, top, bottom) {
  const order = ys.map((y, i) => ({ y, i })).sort((a, b) => a.y - b.y);
  for (let k = 0; k < order.length; k++)
    order[k].y = Math.max(order[k].y, k ? order[k - 1].y + gap : top);
  const over = order.length ? order.at(-1).y - bottom : 0;
  if (over > 0) order.forEach((o) => (o.y -= over));
  for (let k = order.length - 2; k >= 0; k--)
    order[k].y = Math.min(order[k].y, order[k + 1].y - gap);
  const out = [];
  order.forEach((o) => (out[o.i] = o.y));
  return out;
}

/** 바 굵기 — 칸에 하나 32 · 나란히 여럿은 합쳐 24(바 하나 6 이상) · 칸의 80% 까지 · 가장 좁아도 4 */
const BAR = { one: 32, group: 24, side: 6, min: 4, fill: 0.8 };
export function barWidth(band, side = 1) {
  const want = side > 1 ? Math.max(BAR.side, BAR.group / side) : BAR.one;
  return Math.max(BAR.min, Math.min(want, (band * BAR.fill) / side));
}

/** 올린 칸 바탕 폭 — 바 묶음 폭 + 양옆 여유(묶음 폭의 30% · 3 ~ 10) · 칸 폭 − 2 안 · 0 아래로 내리지 않음(칸이 아주 많은 좁은 차트 · 폭을 0 으로 잰 첫 그림) */
export function pickWidth(barsW, band) {
  return Math.max(
    0,
    Math.min(barsW + 2 * Math.min(10, Math.max(3, barsW * 0.3)), band - 2),
  );
}

/** 바 배치 — multiple 이면 계열(stack 이름)마다 묶음 · stacked 면 묶음 안에서 쌓음 · negative 를 끄면 0 아래는 0
 * 돌려줌: groups [{ key, members }] · cells[칸][묶음] = [{ s, v, v0, v1 }] · lo · hi */
export function barLayout(series, count, { multiple, stacked, negative }) {
  const idx = series.map((_, i) => i);
  let groups;
  if (multiple && stacked) {
    const keys = [...new Set(series.map((s) => s.stack ?? s.name))];
    groups = keys.map((key) => ({
      key,
      members: idx.filter((i) => (series[i].stack ?? series[i].name) === key),
    }));
  } else if (multiple)
    groups = idx.map((i) => ({ key: series[i].name, members: [i] }));
  else if (stacked) groups = [{ key: "all", members: idx }];
  else groups = idx.length ? [{ key: series[0].name, members: [0] }] : [];
  let lo = 0;
  let hi = 0;
  const cells = Array.from({ length: count }, (_, c) =>
    groups.map((g) => {
      let up = 0;
      let down = 0;
      return g.members.map((s) => {
        const raw = series[s].data[c] ?? 0;
        const v = negative ? raw : Math.max(0, raw);
        let v0 = 0;
        if (stacked) {
          v0 = v < 0 ? down : up;
          if (v < 0) down += v;
          else up += v;
        }
        const v1 = v0 + v;
        lo = Math.min(lo, v1);
        hi = Math.max(hi, v1);
        return { s, v, v0, v1 };
      });
    }),
  );
  return { groups, cells, lo, hi };
}

/** 쌓임 색 — 한 색을 층마다 shade% 씩 패널 색과 섞어 연하게(가장 연한 층도 25% 는 남김) */
export function shadeColor(color, layer, shade) {
  if (!shade || !layer) return color;
  const pct = Math.max(25, 100 - layer * shade);
  return `color-mix(in srgb, ${color} ${pct}%, var(--color-bg-primary))`;
}

/** 겹치지 않게 고르기 — 박스 [x0, y0, x1, y1] 를 넣은 차례(앞이 먼저)로 두고, 이미 둔 것과 gap 안에서 닿으면 뺀다. 둔 번호 Set */
export function keepApart(boxes, gap = 2) {
  const kept = [];
  const out = new Set();
  boxes.forEach((b, i) => {
    if (
      kept.some(
        (k) =>
          b[0] < k[2] + gap &&
          k[0] < b[2] + gap &&
          b[1] < k[3] + gap &&
          k[1] < b[3] + gap,
      )
    )
      return;
    kept.push(b);
    out.add(i);
  });
  return out;
}

/** 파이 조각 — 12시에서 시계 방향. 0 이하 · 빈 값은 빼고 각도(라디안)를 낸다 */
export function pieSlices(data) {
  const total = data.reduce((t, v) => t + (v > 0 ? v : 0), 0);
  let a = -Math.PI / 2;
  const slices = [];
  data.forEach((v, i) => {
    if (!(v > 0) || !total) return;
    const a0 = a;
    a += (v / total) * Math.PI * 2;
    slices.push({ i, v, a0, a1: Math.min(a, a0 + Math.PI * 2 - 0.0001) });
  });
  return { slices, total };
}

/** 숨긴 값 조각 — total 을 주면 값이 null 인 칸은 total 에서 아는 값을 뺀 몫을 똑같이 나눈 크기(값 글자는 숨김). 돌려줌: sizes · hidden(칸 번호 Set) */
export function hiddenShares(data, total) {
  const hidden = new Set();
  if (!Number.isFinite(total)) return { sizes: data, hidden };
  data.forEach((v, i) => v == null && hidden.add(i));
  if (!hidden.size) return { sizes: data, hidden };
  const known = data.reduce((t, v) => t + (v > 0 ? v : 0), 0);
  const each = Math.max(0, total - known) / hidden.size;
  return { sizes: data.map((v) => (v == null ? each : v)), hidden };
}

/** 덤벨 차이 글자 — 첫 − 둘째 · 부호 + / − · 단위가 % 면 %p */
export function pairGap(a, b, unit = "") {
  if (a == null || b == null) return "–";
  const d = Math.round((a - b) * 10) / 10;
  const u = unit === "%" ? "%p" : unit;
  return `${d > 0 ? "+" : d < 0 ? "−" : ""}${Math.abs(d).toFixed(1)}${u}`;
}

/** 히트맵 단계 — 값의 자리(최소 ~ 최대)를 다섯 단계로. 색은 그 색을 단계마다 패널 색과 섞되 가장 옅은 단계도 32% 를 남긴다(oklab — 회색으로 빠지지 않고, 색상각이 없어 무채색에 가까운 패널 색과 섞어도 엔진마다 값이 같다) */
export const HEAT_STEPS = [32, 48, 64, 80, 100];
export function heatLevel(v, lo, hi) {
  if (v == null) return null;
  if (hi <= lo) return HEAT_STEPS.length - 1;
  const t = (v - lo) / (hi - lo);
  // 범위 밖 값(밖에서 정한 range)은 끝 단계에
  return Math.max(
    0,
    Math.min(HEAT_STEPS.length - 1, Math.floor(t * HEAT_STEPS.length)),
  );
}
export const heatColor = (color, k) =>
  k === HEAT_STEPS.length - 1
    ? color
    : `color-mix(in oklab, ${color} ${HEAT_STEPS[k]}%, var(--color-bg-primary))`;
/** 단계 k 의 값 구간 [a, b) */
export const heatRange = (k, lo, hi) => [
  lo + ((hi - lo) * k) / HEAT_STEPS.length,
  lo + ((hi - lo) * (k + 1)) / HEAT_STEPS.length,
];

/** 기준선 목록 — 하나({ value, label }) 또는 여럿을 받아 배열로 · 값이 없는 것은 뺀다 */
export const refList = (reference) =>
  (Array.isArray(reference) ? reference : reference ? [reference] : []).filter(
    (r) => Number.isFinite(r?.value),
  );
