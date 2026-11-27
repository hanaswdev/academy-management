import { useLayoutEffect, useRef, useState } from "react";
import { cx, mergeRefs } from "../../utils";

/** Truncate — 한 줄 글 끝 처리. 칸 폭까지 줄고 넘친 끝을 「…」 또는 흐림으로 — props 는 d.ts */
export function Truncate({
  mode = "ellipsis",
  className,
  style,
  children,
  ref: refProp,
  ...rest
}) {
  const ref = useRef(null);
  const [over, setOver] = useState(false);
  useLayoutEffect(() => {
    const el = ref.current;
    if (mode !== "fade" || !el) return undefined;
    const check = () => setOver(el.scrollWidth > el.clientWidth + 1);
    check();
    const ro = new ResizeObserver(check);
    ro.observe(el);
    return () => ro.disconnect();
  }, [mode, children]);
  return (
    <span
      {...rest}
      ref={mergeRefs(refProp, ref)}
      className={cx(
        "ds-trunc",
        mode === "fade" && over && "is-fade",
        className,
      )}
      style={style}
    >
      {children}
    </span>
  );
}
