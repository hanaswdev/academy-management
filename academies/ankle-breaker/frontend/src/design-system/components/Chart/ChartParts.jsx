import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { cx } from "../../utils";
import {
  clampText,
  formatValue,
  labelEvery,
  labelIndices,
  textWidth,
} from "./chartMath";

/* 다섯 종류가 같이 쓰는 틀 — 폭 재기 · 범례 · 툴팁 · 축 · 그리드.
 * 글자 · 선 색은 Chart.css 한 곳에서 토큰으로 정한다. */

/** 감싼 박스의 폭 — 붙을 때 바로 읽고 바뀌면 다시 잰다 */
function useWidth(fallback = 320) {
  const ref = useRef(null);
  const [width, setWidth] = useState(fallback);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    setWidth(Math.round(el.clientWidth));
    const ro = new ResizeObserver(([e]) =>
      setWidth(Math.round(e.contentRect.width)),
    );
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, width];
}

/** 범례 한 줄 — onToggle 이 있으면 항목이 버튼(누르면 그 계열을 끄고 켬 · static 항목은 표시만 · 켜진 것이 하나면 끌 수 없음).
 * onSelect 가 있으면 고르는 버튼(눌러 고정 · 다시 누르면 풂 · 올림 · 포커스는 onHover) — props 는 d.ts */
export function ChartLegend({
  items,
  align = "center",
  hidden,
  onToggle,
  selected,
  onSelect,
  onHover,
  className,
  style,
  ref,
  ...rest
}) {
  const off = hidden instanceof Set ? hidden : new Set(hidden ?? []);
  const keyOf = (it) => it.key ?? it.label;
  const on = items.filter((it) => !it.static && !off.has(keyOf(it))).length;
  return (
    <ul
      ref={ref}
      {...rest}
      className={cx("ds-chart__legend", className)}
      style={style}
      data-align={align}
    >
      {items.map((it) => {
        const k = keyOf(it);
        const mark = (
          <i
            className={`ds-chart__mark ds-chart__mark--${it.mark ?? "box"}`}
            style={{ "--c": it.color }}
          />
        );
        const last = !off.has(k) && on <= 1;
        if (onSelect && !it.static)
          return (
            <li key={k}>
              <button
                type="button"
                className="ds-chart__legend-btn is-pick"
                aria-pressed={selected === k}
                onClick={() => onSelect(selected === k ? null : k)}
                onPointerEnter={(e) =>
                  e.pointerType === "mouse" && onHover?.(k)
                }
                onPointerLeave={(e) =>
                  e.pointerType === "mouse" && onHover?.(null)
                }
                onFocus={(e) =>
                  e.currentTarget.matches(":focus-visible") && onHover?.(k)
                }
                onBlur={() => onHover?.(null)}
              >
                {mark}
                {it.label}
              </button>
            </li>
          );
        return (
          <li key={k}>
            {onToggle && !it.static ? (
              <button
                type="button"
                className="ds-chart__legend-btn"
                aria-pressed={!off.has(k)}
                aria-disabled={last || undefined}
                onClick={() => !last && onToggle(k)}
              >
                {mark}
                {it.label}
              </button>
            ) : (
              <>
                {mark}
                {it.label}
              </>
            )}
          </li>
        );
      })}
    </ul>
  );
}

/** 기준선(목표 · 평균) — 값 자리에 점선 하나와 이름. horizontal 이면 세로선(바 가로) */
export function References({ refs, valuePos, box, horizontal = false }) {
  return refs.map((r) => {
    const p = valuePos(r.value);
    return (
      <g key={`${r.value}-${r.label}`} className="ds-chart__ref">
        {horizontal ? (
          <line x1={p} x2={p} y1={box.top} y2={box.bottom} />
        ) : (
          <line x1={box.left} x2={box.right} y1={p} y2={p} />
        )}
        {r.label && (
          <text
            className="ds-chart__ref-label"
            x={horizontal ? p : box.right}
            y={horizontal ? box.top - 6 : p - 6}
            textAnchor={horizontal ? "middle" : "end"}
          >
            {r.label}
          </text>
        )}
      </g>
    );
  });
}

/** 툴팁 — 지금 칸 옆, 높이 y 를 가운데로 뜬다. 패널 왼쪽 반이면 오른쪽에, 오른쪽 반이면 왼쪽에(점을 가리지 않게) · above 면 (x, y) 위 가운데 */
export function Tooltip({ x, y, width, title, rows, unit, above = false }) {
  const side = above ? "above" : x < width / 2 ? "start" : "end";
  // 자리는 정수 px — 크기를 재서 옮김을 px 로 내림(퍼센트 translate 는 홀수 크기에서 글이 반 픽셀에 걸려 흐려진다 · Safari)
  const el = useRef(null);
  const [sz, setSz] = useState(null);
  useLayoutEffect(() => {
    const e = el.current;
    if (!e) return;
    // 기준 패널이 소수 자리에 있으면 그 소수 부분만큼 빼서 창 기준으로 정수에
    const o = e.offsetParent?.getBoundingClientRect();
    const fx = o ? o.left - Math.round(o.left) : 0,
      fy = o ? o.top - Math.round(o.top) : 0;
    const n = { w: e.offsetWidth, h: e.offsetHeight, fx, fy };
    if (
      !sz ||
      sz.w !== n.w ||
      sz.h !== n.h ||
      Math.abs(sz.fx - fx) > 0.01 ||
      Math.abs(sz.fy - fy) > 0.01
    )
      setSz(n);
  });
  const gapS = 16, // --spacing-md
    gapA = 6; // --spacing-2xs
  const dx = !sz
      ? 0
      : side === "start"
        ? gapS
        : side === "end"
          ? -sz.w - gapS
          : -Math.round(sz.w / 2),
    dy = !sz ? 0 : side === "above" ? -sz.h - gapA : -Math.round(sz.h / 2);
  return (
    <div
      ref={el}
      className={`ds-chart__tip ds-chart__tip--${side}`}
      style={{
        left: Math.round(x) + dx - (sz?.fx ?? 0),
        top: Math.round(y) + dy - (sz?.fy ?? 0),
        transform: "none",
        visibility: sz ? undefined : "hidden",
      }}
      aria-hidden="true"
    >
      {title && <b className="ds-chart__tip-title">{title}</b>}
      {rows.map((r) => (
        <span key={r.name} className="ds-chart__tip-row">
          <i
            className="ds-chart__mark ds-chart__mark--box"
            style={{ "--c": r.color }}
          />
          <span>{r.name}</span>
          <b>{formatValue(r.value, r.unit ?? unit)}</b>
        </span>
      ))}
    </div>
  );
}

/** 툴팁 높이 — 그 칸 값들의 가운데(그림 위아래 안쪽) */
export function tipY(vals, pos, box) {
  const ps = vals.filter((v) => v != null).map(pos);
  if (!ps.length) return (box.top + box.bottom) / 2;
  const mid = (Math.min(...ps) + Math.max(...ps)) / 2;
  return Math.min(Math.max(mid, box.top + 24), box.bottom - 24);
}

/** 차트 바깥 틀 — figure + 범례 자리 + 그림 박스(role="group" · 요약 이름 — 안의 그림판이 포커스를 받으므로 img 가 아님) — props 는 d.ts */
export function ChartFrame({
  kind,
  label,
  legend,
  legendAlign,
  legendItems,
  toggle = false,
  legendProps,
  className,
  style,
  root,
  children,
}) {
  const [ref, width] = useWidth();
  const canToggle = toggle && legendItems.length > 1;
  // 처음 꺼 둔 계열(defaultHidden) — 모두 꺼 두면 첫 항목은 켠다
  const [hidden, setHidden] = useState(() => {
    const off = legendItems.filter((it) => it.defaultHidden && !it.static);
    if (off.length && off.length >= legendItems.length) off.shift();
    return new Set(off.map((it) => it.key ?? it.label));
  });
  const onToggle = (key) =>
    setHidden((h) => {
      const next = new Set(h);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  const lg = legend !== "none" && legendItems.length > 0 && (
    <ChartLegend
      items={legendItems}
      align={legendAlign}
      hidden={hidden}
      onToggle={canToggle ? onToggle : undefined}
      {...legendProps}
    />
  );
  return (
    <figure
      {...root}
      className={cx("ds-chart", `ds-chart--${kind}`, className)}
      style={style}
    >
      {legend === "top" && lg}
      <div className="ds-chart__plot" ref={ref} role="group" aria-label={label}>
        {children(width, canToggle ? hidden : new Set())}
      </div>
      {legend === "bottom" && lg}
    </figure>
  );
}

/** 직교 축 패널의 안쪽 여백 — y 눈금 글자 폭 + 8 · x 이름 줄 자리 */
export function plotPad({ xAxis, yAxis, tickTexts }) {
  return {
    top: 24,
    right: 16,
    bottom: xAxis ? 30 : 8,
    left: yAxis ? Math.max(0, ...tickTexts.map(textWidth)) + 8 : 16,
  };
}

/** y 눈금 글자 — 단위가 %면 모든 눈금에, 그 밖의 단위는 눈금에 적지 않는다(툴팁 · 값 글자에만) */
export function tickText(ticks, unit) {
  return ticks.map((t) => formatValue(t, unit === "%" ? unit : ""));
}

/** 축 · 그리드 — 값 축(ticks → pos) 과 칸 축(cats → pos)을 받는다. — props 는 d.ts */
export function Axes({
  box,
  width,
  ticks,
  tickLabels,
  valuePos,
  cats,
  catPos,
  xAxis,
  yAxis,
  grid,
  horizontal = false,
  active,
  mark,
}) {
  const { left, top, right, bottom } = box;
  const w = width ?? right; // 글자를 당겨 넣을 패널 폭
  const vGrid = grid === "both" || grid === (horizontal ? "x" : "y");
  const cGrid = grid === "both" || grid === (horizontal ? "y" : "x");
  const valueAxis = horizontal ? xAxis : yAxis;
  const catAxis = horizontal ? yAxis : xAxis;
  const hasZero = ticks[0] < 0 && ticks.at(-1) > 0;
  const every = horizontal
    ? labelEvery(cats.length, 18, bottom - top)
    : labelEvery(
        cats.length,
        Math.max(...cats.map(textWidth)) + 8,
        right - left + (right - left) / Math.max(cats.length - 1, 1),
      );
  const shown = new Set(labelIndices(cats.length, every));
  const lit = active ?? mark; // 굵은 칸 이름 — 지금 칸, 없으면 표시한 칸(markLast)
  const vLine = (key, p, cls = "ds-chart__grid") =>
    horizontal ? (
      <line key={key} className={cls} x1={p} x2={p} y1={top} y2={bottom} />
    ) : (
      <line key={key} className={cls} x1={left} x2={right} y1={p} y2={p} />
    );
  const cLine = (key, p) =>
    horizontal ? (
      <line
        key={key}
        className="ds-chart__grid"
        x1={left}
        x2={right}
        y1={p}
        y2={p}
      />
    ) : (
      <line
        key={key}
        className="ds-chart__grid"
        x1={p}
        x2={p}
        y1={top}
        y2={bottom}
      />
    );
  return (
    <g className="ds-chart__axes">
      {vGrid &&
        ticks.map((t) => (t === 0 && hasZero ? null : vLine(t, valuePos(t))))}
      {cGrid && cats.map((c, i) => cLine(c, catPos(i)))}
      {hasZero && vLine("zero", valuePos(0), "ds-chart__grid is-zero")}
      {valueAxis &&
        ticks.map((t, i) => {
          const p = valuePos(t);
          return horizontal ? (
            <text
              key={t}
              className="ds-chart__tick"
              x={clampText(p, tickLabels[i], 0, w)}
              y={bottom + 18}
              textAnchor="middle"
            >
              {tickLabels[i]}
            </text>
          ) : (
            <text
              key={t}
              className="ds-chart__tick"
              x={left - 8}
              y={p}
              textAnchor="end"
              dominantBaseline="middle"
            >
              {tickLabels[i]}
            </text>
          );
        })}
      {catAxis &&
        cats.map((c, i) => {
          const near = lit != null && i !== lit && Math.abs(i - lit) < every;
          if ((!shown.has(i) && i !== lit) || near) return null;
          const p = catPos(i);
          const on = i === lit ? " is-active" : "";
          return horizontal ? (
            <text
              key={c}
              className={`ds-chart__cat${on}`}
              x={left - 8}
              y={p}
              textAnchor="end"
              dominantBaseline="middle"
            >
              {c}
            </text>
          ) : (
            <text
              key={c}
              className={`ds-chart__cat${on}`}
              x={clampText(p, c, 0, w)}
              y={bottom + 18}
              textAnchor="middle"
            >
              {c}
            </text>
          );
        })}
    </g>
  );
}

/** 지금 칸 표시 — 칸 위치에 세로 2 바(라인) 또는 칸 폭 바탕(바) */
export function Pick({ box, at, width = 2 }) {
  return (
    <rect
      className="ds-chart__pick"
      x={at - width / 2}
      y={box.top - 8}
      width={width}
      height={box.bottom - box.top + 8}
      rx={width > 2 ? Math.min(6, width / 4) : 1}
    />
  );
}

/** 지금 칸 점 — 가운데 찬 점 · 흰 틈 · 바깥 링(그 계열 색) */
export function PinDot({ cx, cy, color }) {
  return (
    <g className="ds-chart__pin">
      <circle cx={cx} cy={cy} r="6.75" style={{ stroke: color }} />
      <circle cx={cx} cy={cy} r="4" style={{ fill: color }} />
    </g>
  );
}

/** 칸 고르기 — 포인터 · 화살표(← → · ↑ ↓)로 지금 칸(active)을 옮긴다.
 * 마우스는 올린 칸 · 나가면 풂. 손가락은 끄는 동안 그 칸 · 뗀 칸을 다른 곳을 누를 때까지 둔다(세로 스크롤로 넘어가면 풂).
 * ctl — active 를 주면 밖에서 정한 칸(바뀔 칸은 onActiveChange 로 알림) · onPick 은 누름 · Enter · Space */
export function useActive(count, pick, ctl = {}) {
  const [inner, setInner] = useState(null);
  const controlled = ctl.active !== undefined;
  const active = controlled ? ctl.active : inner;
  const setActive = (next) => {
    const v = typeof next === "function" ? next(active) : next;
    if (v === active) return;
    if (!controlled) setInner(v);
    ctl.onActiveChange?.(v);
  };
  const host = useRef(null);
  const held = useRef(false);
  const at = (e) => {
    const r = e.currentTarget.getBoundingClientRect();
    const i = pick(e.clientX - r.left, e.clientY - r.top);
    return i == null ? null : Math.max(0, Math.min(count - 1, i));
  };
  useEffect(() => {
    if (active == null || !held.current) return undefined;
    const away = (e) => {
      if (host.current?.contains(e.target)) return;
      held.current = false;
      setActive(null);
    };
    document.addEventListener("pointerdown", away);
    return () => document.removeEventListener("pointerdown", away);
  }, [active]);
  const onPointerMove = (e) => {
    if (e.pointerType !== "mouse") held.current = false;
    setActive(at(e));
  };
  const onPointerUp = (e) => {
    if (e.pointerType === "mouse") return;
    host.current = e.currentTarget;
    const i = at(e);
    held.current = i != null;
    setActive(i);
  };
  const onKeyDown = (e) => {
    if ((e.key === "Enter" || e.key === " ") && ctl.onPick) {
      if (active == null) return;
      e.preventDefault();
      ctl.onPick(active);
      return;
    }
    const d = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 }[
      e.key
    ];
    if (!d) return;
    e.preventDefault();
    setActive((a) =>
      Math.max(
        0,
        Math.min(count - 1, a == null ? (d > 0 ? 0 : count - 1) : a + d),
      ),
    );
  };
  const clear = () => {
    held.current = false;
    setActive(null);
  };
  return {
    active,
    handlers: {
      onPointerMove,
      onPointerUp,
      onPointerCancel: clear,
      onClick: ctl.onPick
        ? (e) => {
            const i = at(e);
            if (i != null) ctl.onPick(i);
          }
        : undefined,
      onPointerLeave: () => !held.current && setActive(null),
      onKeyDown,
      onBlur: clear,
    },
  };
}
