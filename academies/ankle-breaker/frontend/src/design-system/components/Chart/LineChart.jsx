import { useId } from "react";
import {
  clampText,
  formatValue,
  heightOf,
  niceTicks,
  refList,
  seriesColor,
  spreadLabels,
  textWidth,
} from "./chartMath";
import {
  Axes,
  ChartFrame,
  Pick,
  PinDot,
  References,
  Tooltip,
  plotPad,
  tipY,
  tickText,
  useActive,
} from "./ChartParts";

const LABEL_GAP = 16; // 한 칸의 값 글자끼리 위아래 간격(12px 글자 + 흰 테두리)
const LABEL_LIFT = 10; // 값 글자 ↔ 점

/** 계열 하나를 값이 이어지는 구간으로 나눈다(null 은 끊김) */
function segments(data) {
  const out = [];
  let cur = [];
  data.forEach((v, i) => {
    if (v == null) {
      if (cur.length) out.push(cur);
      cur = [];
    } else cur.push(i);
  });
  if (cur.length) out.push(cur);
  return out;
}

const dashed = (s) => s.dash || s.mark === "plan";

/** 라인(에리어) — 점을 곧은 선으로 잇는다(곡선 보간 없음) — props 는 d.ts */
export function LineChart({
  categories = [],
  series = [],
  area = "gradient",
  values = "tooltip",
  legend = "bottom",
  legendAlign = "center",
  xAxis = true,
  yAxis = true,
  grid = "y",
  unit = "",
  height = "md",
  reference,
  rightUnit,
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
  const colors = series.map(
    (s, i) =>
      s.color ??
      (s.mark === "plan" ? "var(--color-chart-plan)" : seriesColor(i)),
  );
  return (
    <ChartFrame
      kind="line"
      label={label}
      legend={legend}
      legendAlign={legendAlign}
      toggle
      legendItems={series.map((s, i) => ({
        key: i,
        label: s.name,
        color: colors[i],
        mark: dashed(s) ? "dash" : "line",
        defaultHidden: s.defaultHidden,
      }))}
      className={className}
      style={style}
      root={{ ref, ...rest }}
    >
      {(width, hidden) => (
        <Plot
          {...{ width, categories, area, values, refs }}
          {...{ xAxis, yAxis, grid, unit }}
          series={series
            .filter((_, i) => !hidden.has(i))
            .map((s) => (s.mark === "plan" ? { ...s, dash: true } : s))}
          rightUnit={rightUnit ?? unit}
          colors={colors.filter((_, i) => !hidden.has(i))}
          height={heightOf(height)}
          markLast={markLast}
          ctl={{ active, onActiveChange, onPick }}
        />
      )}
    </ChartFrame>
  );
}

function Plot({
  width,
  height,
  categories,
  series,
  colors,
  area,
  values,
  xAxis,
  yAxis,
  grid,
  unit,
  rightUnit,
  refs,
  markLast,
  ctl,
}) {
  const uid = useId().replace(/:/g, "");
  const n = categories.length;
  // 왼쪽 축 · 오른쪽 축(axis "right" — 단위가 다른 값) 눈금을 따로
  const isRight = (s) => s.axis === "right";
  const vals = (list) => list.flatMap((s) => s.data.filter((v) => v != null));
  const span = [
    ...vals(series.filter((s) => !isRight(s))),
    ...refs.map((r) => r.value),
  ]; // 축은 기준선까지 담는다
  const scaleOf = (list) =>
    list.length
      ? niceTicks(Math.min(...list), Math.max(...list), { zero: false })
      : niceTicks(0, 1); // 값이 없으면 빈 축(0 ~ 1)
  const { min, max, ticks } = scaleOf(span);
  const rightVals = vals(series.filter(isRight));
  const R = series.some(isRight) ? scaleOf(rightVals) : null;
  const tickLabels = tickText(ticks, unit);
  const rightLabels = R ? tickText(R.ticks, rightUnit) : [];
  const pad = plotPad({ xAxis, yAxis, tickTexts: tickLabels });
  if (R && yAxis) pad.right = Math.max(0, ...rightLabels.map(textWidth)) + 8;
  const box = {
    left: pad.left,
    top: pad.top,
    right: width - pad.right,
    bottom: height - pad.bottom,
  };
  const iw = box.right - box.left;
  const ih = box.bottom - box.top;
  const x = (i) => (n <= 1 ? box.left + iw / 2 : box.left + (iw * i) / (n - 1));
  const yLeft = (v) => box.bottom - ((v - min) / (max - min)) * ih;
  const yRight = R
    ? (v) => box.bottom - ((v - R.min) / (R.max - R.min)) * ih
    : yLeft;
  const yOf = (s) => (isRight(s) ? yRight : yLeft);
  const y = yLeft;
  const unitOf = (s) => (isRight(s) ? rightUnit : unit);
  const { active, handlers } = useActive(
    n,
    (px) => (n <= 1 ? 0 : Math.round(((px - box.left) / iw) * (n - 1))),
    ctl,
  );
  const main = series.filter((s) => !s.dash);
  const areaTop = main.length > 1 ? 0.22 : 0.3;
  const line = (idx, s) =>
    idx.map((i, k) => `${k ? "L" : "M"}${x(i)},${yOf(s)(s.data[i])}`).join("");

  // 값 글자(hover) — 올린 칸만 · 한 칸 안에서는 위아래로 벌린다
  const shownCols = new Set(
    values === "hover" && active != null ? [active] : [],
  );
  const labels = [];
  categories.forEach((_, i) => {
    if (!shownCols.has(i)) return;
    const on = series.filter((s) => s.data[i] != null);
    const ys = spreadLabels(
      on.map((s) => yOf(s)(s.data[i]) - LABEL_LIFT),
      LABEL_GAP,
      box.top - LABEL_LIFT,
      box.bottom,
    );
    on.forEach((s, k) => {
      const text = formatValue(s.data[i], unitOf(s));
      labels.push(
        <text
          key={`${s.name}-${i}`}
          className={`ds-chart__value${i === active ? " is-active" : ""}`}
          x={clampText(x(i), text, box.left, box.right)}
          y={ys[k]}
          textAnchor="middle"
          style={
            series.length > 1 || i === active
              ? { fill: colors[series.indexOf(s)] }
              : undefined
          }
        >
          {text}
        </text>,
      );
    });
  });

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
          {area === "gradient" &&
            colors.map((c, k) => (
              <linearGradient
                key={k}
                id={`${uid}-a${k}`}
                x1="0"
                x2="0"
                y1="0"
                y2="1"
              >
                <stop
                  offset="0"
                  style={{ stopColor: c, stopOpacity: areaTop }}
                />
                <stop offset="1" style={{ stopColor: c, stopOpacity: 0 }} />
              </linearGradient>
            ))}
        </defs>
        <Axes
          box={box}
          width={width}
          ticks={ticks}
          tickLabels={tickLabels}
          valuePos={y}
          cats={categories}
          catPos={x}
          xAxis={xAxis}
          yAxis={yAxis}
          grid={grid}
          active={active}
          mark={markLast ? n - 1 : null}
        />
        {R &&
          yAxis &&
          R.ticks.map((t, k) => (
            <text
              key={t}
              className="ds-chart__tick"
              x={box.right + 8}
              y={yRight(t)}
              dominantBaseline="middle"
            >
              {rightLabels[k]}
            </text>
          ))}
        {active != null && <Pick box={box} at={x(active)} />}
        <References refs={refs} valuePos={y} box={box} />
        {series.map((s, k) =>
          segments(s.data).map((idx) => (
            <g key={`${k}-${idx[0]}`}>
              {area !== "none" && !s.dash && idx.length > 1 && (
                <path
                  d={`${line(idx, s)}L${x(idx.at(-1))},${box.bottom}L${x(idx[0])},${box.bottom}Z`}
                  style={
                    area === "gradient"
                      ? { fill: `url(#${uid}-a${k})` }
                      : { fill: colors[k], fillOpacity: areaTop * 0.6 }
                  }
                />
              )}
              <path
                className={s.dash ? "ds-chart__line is-dash" : "ds-chart__line"}
                d={line(idx, s)}
                style={{ stroke: colors[k] }}
              />
            </g>
          )),
        )}
        {active != null &&
          series.map((s, k) =>
            s.data[active] == null ? null : (
              <PinDot
                key={k}
                cx={x(active)}
                cy={yOf(s)(s.data[active])}
                color={colors[k]}
              />
            ),
          )}
        {labels}
      </svg>
      {values === "tooltip" && active != null && (
        <Tooltip
          x={x(active)}
          y={tipY(
            series.map((s) =>
              s.data[active] == null ? null : yOf(s)(s.data[active]),
            ),
            (p) => p,
            box,
          )}
          width={width}
          title={categories[active]}
          unit={unit}
          rows={series.map((s, k) => ({
            name: s.name,
            color: colors[k],
            value: s.data[active],
            unit: unitOf(s),
          }))}
        />
      )}
    </div>
  );
}
