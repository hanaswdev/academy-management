import { cx } from "../../utils";

/** Skeleton — 모양만 */
export function Skeleton({
  width,
  height = 12,
  circle,
  className,
  style,
  ref,
  ...rest
}) {
  return (
    <i
      ref={ref}
      {...rest}
      className={cx("ds-sk", circle && "ds-sk--circle", className)}
      style={{ width, height: circle ? width : height, ...style }}
      aria-hidden="true"
    />
  );
}
/** 자주 쓰는 Skeleton 묶음 */
export function SkeletonPreset({
  preset = "list",
  rows = 3,
  className,
  ...rest
}) {
  const root = (base) => ({
    ...rest,
    className: cx(base, className) || undefined,
    "aria-hidden": true,
  });
  if (preset === "card")
    return (
      <div {...root("ds-sk-cards")}>
        {[0, 1].map((i) => (
          <div key={i}>
            <Skeleton height={96} />
            <Skeleton width="70%" />
            <Skeleton width="40%" />
          </div>
        ))}
      </div>
    );
  if (preset === "text")
    return (
      <div {...root("ds-sk-text")}>
        <Skeleton />
        <Skeleton />
        <Skeleton width="72%" />
      </div>
    );
  return (
    <div {...root()}>
      {Array.from({ length: rows }, (_, i) => (
        <div className="ds-sk-row" key={i}>
          <Skeleton circle width={36} />
          <span>
            <Skeleton width="60%" />
            <Skeleton width="35%" />
          </span>
        </div>
      ))}
    </div>
  );
}
