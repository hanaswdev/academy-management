import { cx } from "../../utils";

/** Count Badge — 0 이면 숨김 · max 넘으면 99+ */
export function CountBadge({
  count,
  max = 99,
  className,
  style,
  ref,
  ...rest
}) {
  if (!count) return null;
  return (
    <span
      ref={ref}
      {...rest}
      className={cx("ds-count", className)}
      style={style}
      aria-label={`${count}건`}
    >
      {count > max ? `${max}+` : count}
    </span>
  );
}
