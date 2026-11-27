import { useId } from "react";
import {
  barLayout,
  barWidth,
  formatValue,
  refList,
  heightOf,
  keepApart,
  niceTicks,
  pickWidth,
  seriesColor,
  shadeColor,
  textWidth,
} from "./chartMath";
import {
  Axes,
  ChartFrame,
  References,
  Tooltip,
  plotPad,
  tickText,
  useActive,
} from "./ChartParts";

const RADIUS = 4; // 바 값 끝 모서리
const FADE = 70; // gradient 바닥 = 그 색 70% + 패널 색
const TEXT_SLACK = 1.15; // 글자 폭 어림보다 실제 굵은 숫자가 넓은 몫
const TEXT_H = 14;

/** 바 — 값 끝(end)만 둥근 사각형. end: top · bottom · left · right · 없으면 네모 */
function barPath(x, y, w, h, end) {
  if (!end) return `M${x},${y}h${w}v${h}h${-w}Z`;
  const r = Math.min(RADIUS, (end === "top" || end === "bottom" ? w : h) / 2);
  const k = Math.min(r, end === "top" || end === "bottom" ? h : w);
  const R = x + w;
  const B = y + h;
  switch (end) {
    case "top":
      return `M${x},${B}V${y + k}Q${x},${y} ${x + k},${y}H${R - k}Q${R},${y} ${R},${y + k}V${B}Z`;
    case "bottom":
      return `M${x},${y}V${B - k}Q${x},${B} ${x + k},${B}H${R - k}Q${R},${B} ${R},${B - k}V${y}Z`;
    case "right":
      return `M${x},${y}H${R - k}Q${R},${y} ${R},${y + k}V${B - k}Q${R},${B} ${R - k},${B}H${x}Z`;
    default:
      return `M${R},${y}H${x + k}Q${x},${y} ${x},${y + k}V${B - k}Q${x},${B} ${x + k},${B}H${R}Z`;
  }
}

/** gradient 방향 — 값 끝(0)이 진하고 바닥(1)으로 옅어짐 */
const DIRS = {
  top: { x1: 0, y1: 0, x2: 0, y2: 1 },
  bottom: { x1: 0, y1: 1, x2: 0, y2: 0 },
  right: { x1: 1, y1: 0, x2: 0, y2: 0 },
  left: { x1: 0, y1: 0, x2: 1, y2: 0 },
};

/** 바 — 세로 · 가로. multiple · stacked · negative 는 서로 따로 켠다(셋 다 끄면 첫 계열만 그리는 regular) — props 는 d.ts */
export function BarChart({
  categories = [],
  series = [],
  orientation = "vertical",
  multiple = false,
  stacked = false,
  negative = false,
  stackShade = 25,
  stackColor = "shade",
  colors,
  fill = "gradient",
  values = "tooltip",
  legend = "bottom",
  legendAlign = "center",
  xAxis = true,
  yAxis = true,
  grid,
  unit = "",
  height = "md",
  reference,
  markLast = false,
  active,
  onActiveChange,
  onPick,
  label,
  className,
  style,
  ref,
  ...rest
}) {
  const refs = refList(reference);
  const horizontal = orientation === "horizontal";
  const n = categories.length;
  const opts = { multiple, stacked, negative };
  // 바 계열과 표시 계열(mark — 바 위 계획 점선 · 전기 표시선)을 나눈다. 번호는 series 차례(범례 끄기 key)
  const all = series.map((_, i) => i);
  const barIdx = all.filter((i) => !series[i].mark);
  const markIdx = all.filter((i) => series[i].mark);
  const bars = barIdx.map((i) => series[i]);
  const layout = barLayout(bars, n, opts);
  // 바 색 — 계열 색(차례 색). 쌓으면 묶음 첫 계열 색을 층마다 옅게(shade) 또는 계열마다 제 색(series)
  const own = bars.map((s, k) => s.color ?? seriesColor(k));
  const base = [...own];
  const layer = bars.map(() => 0);
  if (stacked)
    layout.groups.forEach((g, gi) => {
      const head = bars[g.members[0]].color ?? seriesColor(multiple ? gi : 0);
      g.members.forEach((k, depth) => {
        layer[k] = depth;
        if (stackColor !== "series") base[k] = head;
      });
    });
  const shade = (c, k) =>
    stacked && stackColor !== "series"
      ? shadeColor(c, layer[k], stackShade)
      : c;
  const barColor = (k) => shade(base[k], k);
  // 칸마다 색(colors) — 묶음이 하나일 때만(나란히 묶음은 계열 색으로 가른다) · 쌓으면 그 색을 층마다 옅게
  const byCell = colors?.length > 0 && layout.groups.length <= 1;
  const cellColor = (k, i) => {
    const c = byCell && colors[i];
    if (!c) return barColor(k);
    return stacked ? shadeColor(c, layer[k], stackShade || 25) : c;
  };
  const markColor = (s) =>
    s.color ??
    (s.mark === "plan"
      ? "var(--color-chart-plan)"
      : "var(--color-chart-other)");
  const drawn = layout.groups.flatMap((g) => g.members);
  return (
    <ChartFrame
      kind="bar"
      label={label}
      legend={legend}
      legendAlign={legendAlign}
      toggle
      legendItems={[
        ...drawn.map((k) => ({
          key: barIdx[k],
          label: bars[k].name,
          color: barColor(k),
          defaultHidden: bars[k].defaultHidden,
        })),
        ...markIdx.map((i) => ({
          key: i,
          label: series[i].name,
          color: markColor(series[i]),
          mark: series[i].mark === "plan" ? "dash" : "line",
          defaultHidden: series[i].defaultHidden,
        })),
      ]}
      className={className}
      style={style}
      root={{ ref, ...rest }}
    >
      {(width, hidden) => {
        // 범례로 끈 계열은 빼고 다시 배치 — 남은 바가 자리를 나눠 가진다
        const keep = bars
          .map((_, k) => k)
          .filter((k) => !hidden.has(barIdx[k]));
        const sub = keep.map((k) => bars[k]);
        return (
          <Plot
            {...{ width, categories, stacked, fill, refs }}
            {...{ values, xAxis, yAxis, unit, horizontal }}
            series={sub}
            colorAt={(k, i) => cellColor(keep[k], i)}
            layout={hidden.size ? barLayout(sub, n, opts) : layout}
            marks={markIdx
              .filter((i) => !hidden.has(i))
              .map((i) => ({ ...series[i], color: markColor(series[i]) }))}
            grid={grid ?? (horizontal ? "x" : "y")}
            height={heightOf(height)}
            markLast={markLast}
            ctl={{ active, onActiveChange, onPick }}
          />
        );
      }}
    </ChartFrame>
  );
}

function Plot({
  width,
  height,
  categories,
  series,
  colorAt,
  marks,
  layout,
  stacked,
  fill,
  horizontal,
  values,
  xAxis,
  yAxis,
  grid,
  unit,
  refs,
  markLast,
  ctl,
}) {
  const uid = useId().replace(/:/g, "");
  const n = categories.length;
  const { groups, cells } = layout;
  const refVals = refs.map((r) => r.value); // 축은 기준선까지 담는다
  const markVals = marks.flatMap((m) => m.data.filter((v) => v != null)); // 축은 표시선까지 담는다
  const { min, max, ticks } = niceTicks(
    Math.min(layout.lo, ...refVals, ...markVals),
    Math.max(layout.hi, ...refVals, ...markVals),
  );
  const tickLabels = tickText(ticks, unit);
  const fmt = (v) => formatValue(v, unit);
  const allVals = cells.flat(2).map((c) => c.v);
  const widest = Math.max(0, ...allVals.map((v) => textWidth(fmt(v))));
  const showNums = values === "hover";

  const pad = horizontal
    ? {
        top: refs.some((r) => r.label) ? 22 : 8,
        right: showNums ? widest * TEXT_SLACK + 12 : 16,
        bottom: xAxis ? 30 : 8,
        left: yAxis ? Math.max(0, ...categories.map(textWidth)) + 8 : 16,
      }
    : plotPad({ xAxis, yAxis, tickTexts: tickLabels });
  const box = {
    left: pad.left,
    top: pad.top,
    right: width - pad.right,
    bottom: height - pad.bottom,
  };
  const catLen = horizontal ? box.bottom - box.top : box.right - box.left;
  const valLen = horizontal ? box.right - box.left : box.bottom - box.top;
  const band = catLen / Math.max(n, 1);
  const side = Math.max(groups.length, 1);
  const bw = barWidth(band, side);
  const catStart = horizontal ? box.top : box.left;
  const cat = (i) => catStart + band * (i + 0.5);
  const val = horizontal
    ? (v) => box.left + ((v - min) / (max - min)) * valLen
    : (v) => box.bottom - ((v - min) / (max - min)) * valLen;
  const { active, handlers } = useActive(
    n,
    (px, py) => Math.floor(((horizontal ? py : px) - catStart) / band),
    ctl,
  );

  // 바 조각 — 칸 · 묶음 · 조각마다 화면 사각형과 둥근 끝
  const grads = new Map();
  const paint = (color, end) => {
    if (fill !== "gradient") return color;
    const key = `${color}|${end}`;
    if (!grads.has(key))
      grads.set(key, { id: `${uid}-g${grads.size}`, color, end });
    return `url(#${grads.get(key).id})`;
  };
  const bars = [];
  const nums = []; // 값 글자 후보 { x, y, text, anchor, inside, i, color }
  cells.forEach((gs, i) => {
    gs.forEach((parts, g) => {
      const c0 = cat(i) - (side * bw) / 2 + g * bw;
      const topUp = parts.filter((p) => p.v > 0).at(-1);
      const topDown = parts.filter((p) => p.v < 0).at(-1);
      parts.forEach((p) => {
        if (!p.v) return;
        const a = val(p.v0);
        const b = val(p.v1);
        const lo = Math.min(a, b);
        const len = Math.abs(a - b);
        const isEnd = !stacked || p === topUp || p === topDown;
        const dir = horizontal
          ? p.v > 0
            ? "right"
            : "left"
          : p.v > 0
            ? "top"
            : "bottom";
        const [x, y, w, h] = horizontal ? [lo, c0, len, bw] : [c0, lo, bw, len];
        bars.push(
          <path
            key={`${i}-${g}-${p.s}`}
            d={barPath(x, y, w, h, isEnd && dir)}
            style={{ fill: paint(colorAt(p.s, i), dir) }}
          />,
        );
        // 쌓인 조각 안 값 — 조각에 글자가 들어갈 때만
        const text = fmt(p.v);
        const tw = textWidth(text) * TEXT_SLACK;
        if (stacked && parts.length > 1) {
          const fits = horizontal
            ? len >= tw + 6 && bw >= TEXT_H
            : len >= TEXT_H + 4 && bw >= tw + 2;
          if (fits)
            nums.push({
              x: x + w / 2,
              y: y + h / 2,
              text,
              anchor: "middle",
              inside: true,
              i,
            });
        } else {
          const far = horizontal
            ? { x: p.v > 0 ? x + w + 6 : x - 6, y: y + h / 2 }
            : { x: x + w / 2, y: p.v > 0 ? y - 8 : y + h + 8 };
          nums.push({
            ...far,
            text,
            anchor: horizontal ? (p.v > 0 ? "start" : "end") : "middle",
            i,
          });
        }
      });
      // 쌓인 묶음 끝 — 합계
      if (stacked) {
        const sum = parts.reduce((t, p) => t + p.v, 0);
        const up = parts.reduce((t, p) => t + Math.max(0, p.v), 0);
        const down = parts.reduce((t, p) => t + Math.min(0, p.v), 0);
        const at = sum >= 0 ? val(up) : val(down);
        const mid = c0 + bw / 2;
        nums.push(
          horizontal
            ? {
                x: sum >= 0 ? at + 6 : at - 6,
                y: mid,
                text: fmt(sum),
                anchor: sum >= 0 ? "start" : "end",
                i,
              }
            : {
                x: mid,
                y: sum >= 0 ? at - 8 : at + 8,
                text: fmt(sum),
                anchor: "middle",
                i,
              },
        );
      }
    });
  });

  // 띄울 값 글자(hover) — 올린 칸만 · 겹치는 글자는 뺀다
  const cand = nums.filter((t) => showNums && t.i === active);
  const boxes = cand.map((t) => {
    const w = textWidth(t.text) * TEXT_SLACK;
    const x0 =
      t.anchor === "start" ? t.x : t.anchor === "end" ? t.x - w : t.x - w / 2;
    return [x0, t.y - TEXT_H / 2, x0 + w, t.y + TEXT_H / 2];
  });
  const keep = keepApart(boxes);
  const shownNums = cand.filter((_, k) => keep.has(k));

  const pickW = pickWidth(side * bw, band);

  return (
    <div
      className="ds-chart__canvas"
      tabIndex={0}
      role="group"
      aria-label="값 보기 — 화살표로 칸 이동"
      {...handlers}
    >
      <svg width={width} height={height} aria-hidden="true">
        <defs>
          {[...grads.values()].map(({ id, color, end }) => (
            <linearGradient key={id} id={id} {...DIRS[end]}>
              <stop offset="0" style={{ stopColor: color }} />
              <stop
                offset="1"
                style={{
                  stopColor: `color-mix(in oklab, ${color} ${FADE}%, var(--color-bg-primary))`,
                }}
              />
            </linearGradient>
          ))}
        </defs>
        {active != null && (
          <rect
            className="ds-chart__pick"
            {...(horizontal
              ? {
                  x: box.left - 4,
                  y: cat(active) - pickW / 2,
                  width: Math.max(0, valLen + 8),
                  height: pickW,
                }
              : {
                  x: cat(active) - pickW / 2,
                  y: box.top - 8,
                  width: pickW,
                  height: Math.max(0, valLen + 8),
                })}
            rx={Math.min(6, pickW / 4)}
          />
        )}
        <Axes
          box={box}
          width={width}
          ticks={ticks}
          tickLabels={tickLabels}
          valuePos={val}
          cats={categories}
          catPos={cat}
          xAxis={xAxis}
          yAxis={yAxis}
          grid={grid}
          horizontal={horizontal}
          active={active}
          mark={markLast ? n - 1 : null}
        />
        {bars}
        {marks.map((m) => (
          <MarkLine
            key={m.name}
            mark={m}
            pos={(i, v) => (horizontal ? [val(v), cat(i)] : [cat(i), val(v)])}
            half={(side * bw) / 2 + 3}
            horizontal={horizontal}
          />
        ))}
        <References
          refs={refs}
          valuePos={val}
          box={box}
          horizontal={horizontal}
        />
        {shownNums.map((t, k) => (
          <text
            key={k}
            className={`ds-chart__value${t.inside ? " is-inside" : ""}${t.i === active ? " is-active" : ""}`}
            x={t.x}
            y={t.y}
            textAnchor={t.anchor}
            dominantBaseline="central"
          >
            {t.text}
          </text>
        ))}
      </svg>
      {values === "tooltip" && active != null && (
        <Tooltip
          x={
            horizontal
              ? Math.max(...cells[active].flat().map((p) => val(p.v1)))
              : cat(active)
          }
          y={
            horizontal
              ? cat(active)
              : (val(Math.max(0, ...cells[active].flat().map((p) => p.v1))) +
                  val(0)) /
                2
          }
          width={width}
          title={categories[active]}
          unit={unit}
          rows={[
            ...cells[active].flat().map((p) => ({
              name: series[p.s].name,
              color: colorAt(p.s, active),
              value: p.v,
            })),
            ...marks.map((m) => ({
              name: m.name,
              color: m.color,
              value: m.data[active],
            })),
          ]}
        />
      )}
    </div>
  );
}

/** 바 위 표시 — plan 은 칸 가운데를 잇는 점선과 칸마다 점(값이 없는 칸에서 끊김) · target 은 칸마다 바 묶음 폭의 짧은 선(전기 값) */
function MarkLine({ mark, pos, half, horizontal }) {
  const style = { "--c": mark.color };
  if (mark.mark === "plan") {
    let d = "";
    let pen = false;
    mark.data.forEach((v, i) => {
      if (v == null) {
        pen = false;
        return;
      }
      const [x, y] = pos(i, v);
      d += `${pen ? "L" : "M"}${x},${y}`;
      pen = true;
    });
    return (
      <g className="ds-chart__plan" style={style}>
        <path d={d} />
        {mark.data.map((v, i) => {
          if (v == null) return null;
          const [x, y] = pos(i, v);
          return <circle key={i} cx={x} cy={y} r="2.5" />;
        })}
      </g>
    );
  }
  return (
    <g className="ds-chart__target" style={style}>
      {mark.data.map((v, i) => {
        if (v == null) return null;
        const [x, y] = pos(i, v);
        return horizontal ? (
          <line key={i} x1={x} x2={x} y1={y - half} y2={y + half} />
        ) : (
          <line key={i} x1={x - half} x2={x + half} y1={y} y2={y} />
        );
      })}
    </g>
  );
}
