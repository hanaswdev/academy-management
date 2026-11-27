import { useState } from "react";
import {
  HEAT_STEPS,
  formatValue,
  heatColor,
  heatLevel,
  heatRange,
  seriesColor,
} from "./chartMath";
import { ChartFrame, Tooltip } from "./ChartParts";

/** 히트맵 — 줄 = 계열, 칸 = categories. 값의 자리(최소 ~ 최대)에 따라 다섯 단계로 연하게 — props 는 d.ts */
export function HeatmapChart({
  categories = [],
  series = [],
  values = "tooltip",
  legend = "bottom",
  legendAlign = "center",
  xAxis = true,
  yAxis = true,
  unit = "",
  range,
  active: activeProp,
  onActiveChange,
  onPick,
  label,
  className,
  style,
  ref,
  ...rest
}) {
  // 지금 칸 { r, c } — active 를 주면 밖에서 정한 칸({ row, col } · 바뀔 칸은 onActiveChange 로 알림)
  const [inner, setInner] = useState(null);
  const controlled = activeProp !== undefined;
  const active = controlled
    ? activeProp && { r: activeProp.row, c: activeProp.col }
    : inner;
  const setActive = (v) => {
    if (v?.r === active?.r && v?.c === active?.c) return;
    if (!controlled) setInner(v);
    onActiveChange?.(v && { row: v.r, col: v.c });
  };
  const pickCell = (r, c) => onPick?.({ row: r, col: c });
  // 범례 단계 — 올린 단계(hover) · 눌러 고정한 단계(pick). 그 단계 칸만 또렷하게
  const [hover, setHover] = useState(null);
  const [pick, setPick] = useState(null);
  const lit = hover ?? pick;
  const all = series.flatMap((s) => s.data.filter((v) => v != null));
  // 색 단계 범위 — range 를 주면 그 범위를 다섯으로 고르게(자료가 바뀌어도 같은 값 = 같은 색) · 없으면 그림 안 최소 ~ 최대
  const lo = range ? range[0] : all.length ? Math.min(...all) : 0;
  const hi = range ? range[1] : all.length ? Math.max(...all) : 0;
  const base = series[0]?.color ?? seriesColor(0);
  const fmt = (v) => formatValue(v, unit);
  const legendItems = all.length
    ? HEAT_STEPS.map((_, k) => {
        const [a, b] = heatRange(k, lo, hi);
        return {
          key: k,
          label: `${formatValue(Math.round(a))} ~ ${fmt(Math.round(b))}`,
          color: heatColor(base, k),
        };
      })
    : [];
  return (
    <ChartFrame
      kind="heatmap"
      label={label}
      legend={legend}
      legendAlign={legendAlign}
      legendItems={legendItems}
      legendProps={{ selected: pick, onSelect: setPick, onHover: setHover }}
      className={className}
      style={style}
      root={{ ref, ...rest }}
    >
      {() => (
        <div
          className="ds-chart__heat"
          data-names={yAxis || undefined}
          style={{ "--heat-cols": categories.length }}
          onPointerLeave={() => setActive(null)}
        >
          {xAxis && (
            <div className="ds-chart__heat-row is-head" aria-hidden="true">
              {yAxis && <span />}
              {categories.map((c, j) => (
                <span
                  key={c}
                  className={j === active?.c ? "is-active" : undefined}
                >
                  {c}
                </span>
              ))}
            </div>
          )}
          {series.map((s, r) => {
            const color = s.color ?? base;
            return (
              <div key={s.name} className="ds-chart__heat-row">
                {yAxis && (
                  <span
                    className={`ds-chart__heat-name${r === active?.r ? " is-active" : ""}`}
                  >
                    {s.name}
                  </span>
                )}
                {categories.map((c, j) => {
                  const v = s.data[j];
                  const k = heatLevel(v, lo, hi);
                  const on = active?.r === r && active?.c === j;
                  const num = v != null && values === "hover" && on;
                  return (
                    <span
                      key={c}
                      className={`ds-chart__cell${on ? " is-active" : ""}${k >= 3 ? " is-dark" : ""}${lit != null && k !== lit ? " is-dim" : ""}`}
                      style={
                        k == null
                          ? undefined
                          : { background: heatColor(color, k) }
                      }
                      tabIndex={0}
                      role="img"
                      aria-label={`${s.name} · ${c} ${fmt(v)}`}
                      onPointerEnter={() => setActive({ r, c: j })}
                      onClick={onPick ? () => pickCell(r, j) : undefined}
                      onKeyDown={
                        onPick
                          ? (e) => {
                              if (e.key !== "Enter" && e.key !== " ") return;
                              e.preventDefault();
                              pickCell(r, j);
                            }
                          : undefined
                      }
                      onFocus={() => setActive({ r, c: j })}
                      onBlur={() => setActive(null)}
                    >
                      {num && formatValue(v)}
                      {values === "tooltip" && on && (
                        <Tooltip
                          above
                          x="50%"
                          y={0}
                          title={`${s.name} · ${c}`}
                          unit={unit}
                          rows={[
                            {
                              name: "값",
                              color: heatColor(color, k ?? 0),
                              value: v,
                            },
                          ]}
                        />
                      )}
                    </span>
                  );
                })}
              </div>
            );
          })}
        </div>
      )}
    </ChartFrame>
  );
}
