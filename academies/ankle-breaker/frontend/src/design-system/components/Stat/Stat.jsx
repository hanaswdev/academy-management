import { cx, toneName } from "../../utils";

const ARROW = { up: "▲", down: "▼", flat: "–" };

/** Stat — 이름표 + 큰 숫자 + 단위 + 증감 — props 는 d.ts */
export function Stat({
  label,
  value,
  unit,
  delta,
  upTone,
  downTone,
  size = "md",
  className,
  style,
  ref,
  ...rest
}) {
  return (
    <div
      ref={ref}
      {...rest}
      className={cx("ds-stat", `ds-stat--${size}`, className)}
      style={style}
    >
      <span className="ds-stat__label">{label}</span>
      <span className="ds-stat__value">
        {value}
        {unit && <small>{unit}</small>}
      </span>
      {delta && (
        <span
          className={cx("ds-stat__delta", `is-${delta.direction}`)}
          data-tone={toneName(
            delta.tone ??
              (delta.direction === "up"
                ? upTone
                : delta.direction === "down"
                  ? downTone
                  : undefined),
          )}
        >
          <span aria-hidden="true">{ARROW[delta.direction]}</span>
          <span className="ds-sr">
            {{ up: "증가", down: "감소", flat: "변동 없음" }[delta.direction]}
          </span>
          {delta.value}
        </span>
      )}
    </div>
  );
}
