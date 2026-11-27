import { cx } from "../../utils";

/** Spinner — sm 16 · md 24 · lg 36 */
export function Spinner({ size = "md", className, style, ref, ...rest }) {
  return (
    <span
      ref={ref}
      {...rest}
      className={cx("ds-spinner", `ds-spinner--${size}`, className)}
      style={style}
      aria-hidden="true"
    />
  );
}
