import { useLayoutEffect, useRef, useState } from "react";
import { cx, mergeRefs } from "../../utils";

/* 단 수 — 놓인 칸 폭으로 정한다(한 단 최소 280 · 단 사이 24 · columns 는 최대 단 수) */
const MIN = 280,
  GAP = 24;

/** DescriptionList — 이름표 : 값 묶음(<dl>) — props 는 d.ts */
export function DescriptionList({
  items,
  columns = 1,
  orientation = "horizontal",
  line = "none",
  className,
  style,
  ref,
  ...rest
}) {
  const own = useRef(null);
  const [cols, setCols] = useState(1);
  useLayoutEffect(() => {
    const el = own.current;
    if (!el || columns <= 1) return setCols(1);
    const fit = () =>
      setCols(
        Math.max(
          1,
          Math.min(columns, Math.floor((el.clientWidth + GAP) / (MIN + GAP))),
        ),
      );
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, [columns]);
  return (
    <dl
      ref={mergeRefs(ref, own)}
      {...rest}
      className={cx("ds-dl", `ds-dl--${orientation}`, className)}
      style={{ "--_dl-cols": cols, ...style }}
      data-line={line}
    >
      {items.map((it, i) => (
        <div key={i} className="ds-dl__item">
          <dt>{it.label}</dt>
          <dd>{it.value}</dd>
        </div>
      ))}
    </dl>
  );
}
