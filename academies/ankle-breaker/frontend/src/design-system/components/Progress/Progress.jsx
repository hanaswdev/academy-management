import { cx, toneName } from "../../utils";

/**
 * @param size  굵기 4 · 8
 */
export function Progress({
  value = 0,
  label,
  size = "md",
  tone = "primary",
  indeterminate = false,
  caption,
  className,
  style,
  ref,
  ...rest
}) {
  return (
    <div
      ref={ref}
      {...rest}
      className={cx(
        "ds-progress",
        `ds-progress--${size}`,
        indeterminate && "is-indeterminate",
        className,
      )}
      style={style}
      data-tone={toneName(tone, "primary")}
    >
      {label && (
        <div className="ds-progress__head">
          <span>{label}</span>
          <b>{indeterminate ? "처리 중" : `${value}%`}</b>
        </div>
      )}
      <div
        className="ds-progress__track"
        role="progressbar"
        aria-label={label}
        {...(indeterminate
          ? {}
          : {
              "aria-valuenow": value,
              "aria-valuemin": 0,
              "aria-valuemax": 100,
            })}
      >
        <i style={{ width: `${indeterminate ? 35 : value}%` }} />
      </div>
      {caption && <small>{caption}</small>}
    </div>
  );
}
