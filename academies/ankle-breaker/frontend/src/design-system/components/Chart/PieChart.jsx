import { useId } from "react";
import { formatValue, hiddenShares, pieSlices, seriesColor } from "./chartMath";
import { ChartFrame, Tooltip, useActive } from "./ChartParts";

// 치수는 viewBox 140 기준 — 지름(size)에 맞춰 함께 커진다
const C = 70;
const R0 = 42; // 안 반지름
const R1 = 58; // 바깥 반지름
const BAND = [61, 64]; // 지금 조각 바깥 띠
const THIN = 3; // 바깥 호가 이보다 짧은 조각은 테두리 없이(테두리가 조각을 덮지 않게)
const EDGE = 0.75; // 테두리 반 — 테두리 없는 가는 조각은 이만큼 줄여 옆 조각 끝과 맞춤

/** 조각 — 호를 반씩 두 번(한 바퀴에 가까운 조각도 끝점이 겹치지 않게) */
function arc(a0, a1, r0, r1) {
  const p = (a, r) =>
    `${(C + r * Math.cos(a)).toFixed(2)},${(C + r * Math.sin(a)).toFixed(2)}`;
  const m = (a0 + a1) / 2;
  return `M${p(a0, r1)}A${r1},${r1} 0 0 1 ${p(m, r1)}A${r1},${r1} 0 0 1 ${p(a1, r1)}L${p(a1, r0)}A${r0},${r0} 0 0 0 ${p(m, r0)}A${r0},${r0} 0 0 0 ${p(a0, r0)}Z`;
}

/** 파이(도넛) — 첫 계열의 값을 categories 조각으로. 0 이하 값은 그리지 않는다 — props 는 d.ts */
export function PieChart({
  categories = [],
  series = [],
  size = 148,
  fill = "gradient",
  colors: colorsProp,
  other,
  center,
  total: totalProp,
  active,
  onActiveChange,
  onPick,
  values = "tooltip",
  legend = "bottom",
  legendAlign = "center",
  unit = "",
  label,
  className,
  style,
  ref,
  ...rest
}) {
  const s0 = series[0] ?? { name: "", data: [] };
  // 조각 색 — 정한 색(colors) → 「기타」(other) 회색 → 나머지는 차례 색(정한 색과 같은 차례 색은 건너뜀)
  const used = new Set((colorsProp ?? []).filter(Boolean));
  let auto = 0;
  const nextAuto = () => {
    while (used.has(seriesColor(auto))) auto++;
    return seriesColor(auto++);
  };
  const colors = categories.map((c, i) =>
    colorsProp?.[i]
      ? colorsProp[i]
      : other != null && c === other
        ? "var(--color-chart-other)"
        : nextAuto(),
  );
  return (
    <ChartFrame
      kind="pie"
      label={label}
      legend={legend}
      legendAlign={legendAlign}
      legendItems={categories.map((label, i) => ({ label, color: colors[i] }))}
      className={className}
      style={style}
      root={{ ref, ...rest }}
    >
      {() => (
        <Ring
          {...{ categories, data: s0.data, name: s0.name, colors, size }}
          {...{ fill, values, unit, center, active, onActiveChange, onPick }}
          total={totalProp}
        />
      )}
    </ChartFrame>
  );
}

function Ring({
  categories,
  data,
  name,
  colors,
  size,
  fill,
  values,
  unit,
  center,
  total: whole,
  active: activeProp,
  onActiveChange,
  onPick,
}) {
  const uid = useId().replace(/:/g, "");
  const { sizes, hidden } = hiddenShares(data, whole);
  const { slices, total } = pieSlices(sizes);
  const shown = (i) => (hidden.has(i) ? null : data[i]); // 숨긴 값은 조각만 · 글자는 「–」
  const share = (s) =>
    hidden.has(s.i) ? null : Math.round((s.v / total) * 1000) / 10;
  const px = size;
  const k = px / 140; // viewBox 1 → px
  const { active, handlers } = useActive(
    categories.length,
    (x, y) => {
      const dx = x / k - C;
      const dy = y / k - C;
      const r = Math.hypot(dx, dy);
      if (r < R0 - 4 || r > BAND[1] + 4) return null;
      let a = Math.atan2(dy, dx);
      if (a < -Math.PI / 2) a += Math.PI * 2;
      return slices.find((s) => a >= s.a0 && a <= s.a1)?.i ?? null;
    },
    { active: activeProp, onActiveChange, onPick },
  );
  const on = slices.find((s) => s.i === active);
  const mid = on
    ? { label: categories[on.i], value: shown(on.i) }
    : {
        label: center?.label ?? (name || "합계"),
        value: center && "value" in center ? center.value : (whole ?? total),
      };
  const midText =
    typeof mid.value === "number" || mid.value == null
      ? formatValue(mid.value, unit)
      : mid.value;

  const tipAt = on
    ? {
        x: (C + BAND[1] * Math.cos((on.a0 + on.a1) / 2)) * k,
        y: (C + BAND[1] * Math.sin((on.a0 + on.a1) / 2)) * k,
      }
    : null;

  return (
    <div
      className="ds-chart__canvas ds-chart__ring"
      tabIndex={0}
      role="group"
      aria-label="값 보기 — 화살표로 칸 이동"
      style={{ width: px, "--ring": `${size}px` }}
      {...handlers}
    >
      <svg viewBox="0 0 140 140" width={px} height={px} aria-hidden="true">
        <defs>
          {fill === "gradient" &&
            colors.map((c, i) => (
              <radialGradient
                key={i}
                id={`${uid}-r${i}`}
                gradientUnits="userSpaceOnUse"
                cx={C}
                cy={C}
                r={R1}
              >
                <stop
                  offset={R0 / R1}
                  style={{
                    stopColor: `color-mix(in oklab, ${c} 86%, var(--color-bg-primary))`,
                  }}
                />
                <stop offset="1" style={{ stopColor: c }} />
              </radialGradient>
            ))}
        </defs>
        {slices.length ? (
          slices.map((s) => {
            const thin = slices.length > 1 && (s.a1 - s.a0) * R1 < THIN;
            const cls = slices.length === 1 || thin ? " is-plain" : "";
            return (
              <g
                key={s.i}
                className={`ds-chart__slice${cls}${s.i === active ? " is-active" : ""}`}
              >
                <path
                  d={
                    thin
                      ? arc(s.a0, s.a1, R0 + EDGE, R1 - EDGE)
                      : arc(s.a0, s.a1, R0, R1)
                  }
                  style={{
                    fill:
                      fill === "gradient"
                        ? `url(#${uid}-r${s.i})`
                        : colors[s.i],
                  }}
                />
                <path
                  className="ds-chart__band"
                  d={arc(s.a0, s.a1, BAND[0], BAND[1])}
                  style={{ fill: colors[s.i] }}
                />
              </g>
            );
          })
        ) : (
          <circle
            className="ds-chart__ring-blank"
            cx={C}
            cy={C}
            r={(R0 + R1) / 2}
            strokeWidth={R1 - R0}
          />
        )}
      </svg>
      <p className="ds-chart__ring-mid">
        <span>{mid.label}</span>
        <b style={{ "--len": String(midText).length }}>{midText}</b>
        {values === "hover" && on && <span>{formatValue(share(on), "%")}</span>}
      </p>
      {values === "tooltip" && on && (
        <Tooltip
          x={tipAt.x}
          y={tipAt.y}
          width={px}
          unit={unit}
          rows={[
            {
              name: categories[on.i],
              color: colors[on.i],
              value: shown(on.i),
            },
            {
              name: "비중",
              color: "transparent",
              value: share(on),
              unit: "%",
            },
          ]}
        />
      )}
    </div>
  );
}
