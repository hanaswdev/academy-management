import { useState } from "react";
import { formatValue, pairGap, seriesColor } from "./chartMath";
import { ChartFrame, Tooltip } from "./ChartParts";

const TICKS = [0, 25, 50, 75, 100];
const LIGHT = 45; // 둘째 점 = 첫 색 45% + 패널 색

/** 덤벨 — 줄마다 두 값(첫 · 둘째 계열)을 0 ~ 100 축 위 두 점과 잇는 선으로. 오른쪽 칸은 차이(첫 − 둘째) — props 는 d.ts */
export function DumbbellChart({
  categories = [],
  series = [],
  values = "tooltip",
  legend = "bottom",
  legendAlign = "center",
  xAxis = true,
  yAxis = true,
  grid = "x",
  unit = "%",
  label,
  className,
  style,
  ref,
  ...rest
}) {
  const [a, b] = series;
  const first = a?.color ?? seriesColor(0);
  const second =
    b?.color ??
    `color-mix(in oklab, ${first} ${LIGHT}%, var(--color-bg-primary))`;
  const [active, setActive] = useState(null);
  const at = (v) => (v == null ? null : Math.max(0, Math.min(100, v)));
  const lines = grid === "x" || grid === "both";
  const showVals = (i) => values === "hover" && i === active;

  return (
    <ChartFrame
      kind="dumbbell"
      label={label}
      legend={legend}
      legendAlign={legendAlign}
      legendItems={[
        { label: a?.name ?? "", color: first, mark: "dot" },
        { label: b?.name ?? "", color: second, mark: "dot" },
      ]}
      className={className}
      style={style}
      root={{ ref, ...rest }}
    >
      {() => (
        <div
          className="ds-chart__pairs"
          data-names={yAxis || undefined}
          data-grid={lines || undefined}
          onPointerLeave={() => setActive(null)}
        >
          {xAxis && (
            <div className="ds-chart__pair is-axis" aria-hidden="true">
              {yAxis && <span />}
              <span className="ds-chart__pair-track">
                {TICKS.map((t) => (
                  <span
                    key={t}
                    className={`ds-chart__pair-tick${t === 25 || t === 75 ? " is-quarter" : ""}`}
                    style={{ left: `${t}%` }}
                  >
                    {t === 100 ? `100${unit}` : t}
                  </span>
                ))}
              </span>
              <span className="ds-chart__pair-gap">차이</span>
            </div>
          )}
          {categories.map((name, i) => {
            const v1 = a?.data[i];
            const v2 = b?.data[i];
            const p1 = at(v1);
            const p2 = at(v2);
            const lo = Math.min(p1 ?? p2 ?? 0, p2 ?? p1 ?? 0);
            const hi = Math.max(p1 ?? p2 ?? 0, p2 ?? p1 ?? 0);
            const firstRight = (p1 ?? 0) >= (p2 ?? 0);
            return (
              <div
                key={name}
                className={`ds-chart__pair${i === active ? " is-active" : ""}`}
                tabIndex={0}
                role="img"
                aria-label={`${name} — ${a?.name ?? ""} ${formatValue(v1, unit)} · ${b?.name ?? ""} ${formatValue(v2, unit)}`}
                onPointerEnter={() => setActive(i)}
                onFocus={() => setActive(i)}
                onBlur={() => setActive(null)}
              >
                {yAxis && <span className="ds-chart__pair-name">{name}</span>}
                <span className="ds-chart__pair-track">
                  {p1 != null && p2 != null && (
                    <i
                      className="ds-chart__pair-line"
                      style={{ left: `${lo}%`, width: `${hi - lo}%` }}
                    />
                  )}
                  {p2 != null && (
                    <i
                      className="ds-chart__pair-dot"
                      style={{ left: `${p2}%`, background: second }}
                    />
                  )}
                  {p1 != null && (
                    <i
                      className="ds-chart__pair-dot"
                      style={{ left: `${p1}%`, background: first }}
                    />
                  )}
                  {showVals(i) && (
                    <>
                      {p2 != null && (
                        <b
                          className={`ds-chart__pair-val is-${firstRight ? "start" : "end"}`}
                          style={{ left: `${p2}%` }}
                        >
                          {formatValue(v2, unit)}
                        </b>
                      )}
                      {p1 != null && (
                        <b
                          className={`ds-chart__pair-val is-${firstRight ? "end" : "start"}`}
                          style={{ left: `${p1}%` }}
                        >
                          {formatValue(v1, unit)}
                        </b>
                      )}
                    </>
                  )}
                  {values === "tooltip" && i === active && (
                    <Tooltip
                      above
                      x={`${(lo + hi) / 2}%`}
                      y={0}
                      title={name}
                      unit={unit}
                      rows={[
                        { name: a?.name, color: first, value: v1 },
                        { name: b?.name, color: second, value: v2 },
                      ]}
                    />
                  )}
                </span>
                <span className="ds-chart__pair-gap">
                  {pairGap(v1, v2, unit)}
                </span>
              </div>
            );
          })}
        </div>
      )}
    </ChartFrame>
  );
}
