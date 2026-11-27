import { useEffect, useRef, useState } from "react";
import { usePresence } from "../../hooks";
import { cx } from "../../utils";
import { Spinner } from "../Spinner/Spinner";
import { SkeletonPreset } from "../Skeleton/Skeleton";

const DELAY = 300; // 이보다 빨리 끝나면 보이지 않음
const MIN_SHOW = 500; // 한번 보이면 최소 유지(0.32초에 끝나도 0.02초 깜빡이지 않게)
/** 보일지 — DELAY 뒤에 보이고, 한번 보이면 MIN_SHOW 만큼은 남김 */
function useLoadingVisible(loading, delay) {
  const [show, setShow] = useState(false);
  const since = useRef(0);
  useEffect(() => {
    if (loading) {
      if (show) return undefined;
      const t = setTimeout(() => {
        since.current = Date.now();
        setShow(true);
      }, delay);
      return () => clearTimeout(t);
    }
    if (!show) return undefined;
    const t = setTimeout(
      () => setShow(false),
      Math.max(0, MIN_SHOW - (Date.now() - since.current)),
    );
    return () => clearTimeout(t);
  }, [loading, show, delay]);
  return show;
}

/** Loading — 0.3초 지나도 안 끝나면 표시 — props 는 d.ts */
export function Loading({
  className,
  style,
  loading,
  type = "skeleton",
  size = "md",
  label = "불러오는 중",
  preset = "list",
  children,
  ref,
  ...rest
}) {
  const show = useLoadingVisible(loading, DELAY);
  const busy = loading || show;
  const [had, setHad] = useState(false); // 불러오기를 한 번 끝냈나 — 처음 그린 빈 내용은 「지난 내용」으로 치지 않음
  const cycled = useRef(false);
  useEffect(() => {
    if (busy) cycled.current = true;
    else if (cycled.current) setHad(true);
  }, [busy]);
  const stale = had && type !== "overlay";
  const pres = usePresence(show && !stale, "normal");
  const spin = (
    <span className={cx("ds-loading", `ds-loading--${size}`)} role="status">
      <Spinner size={size} />
      {label && <span>{label}</span>}
    </span>
  );
  if (type === "overlay")
    return (
      <div
        ref={ref}
        {...rest}
        className={cx("ds-loading-host", className)}
        style={style}
        aria-busy={busy || undefined}
      >
        {children}
        {show && <div className="ds-loading-overlay is-blur">{spin}</div>}
      </div>
    );
  return (
    <div
      ref={ref}
      {...rest}
      className={cx("ds-loading-host", className)}
      style={style}
      aria-busy={busy || undefined}
    >
      {stale && show && (
        <div
          className="ds-loading-refresh"
          role="status"
          aria-label={label || "불러오는 중"}
        >
          <i />
        </div>
      )}
      {(!busy || stale) && (
        <div
          className={cx(
            "ds-loading-content",
            pres.mounted && !show && "is-entering",
          )}
        >
          {children}
        </div>
      )}
      {pres.mounted && (
        <div
          className={cx("ds-loading-placeholder", pres.closing && "is-closing")}
        >
          {type === "skeleton" ? (
            <SkeletonPreset preset={preset} />
          ) : (
            <div className="ds-loading-center">{spin}</div>
          )}
        </div>
      )}
    </div>
  );
}
