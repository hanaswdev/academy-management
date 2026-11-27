import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useScrollEdges } from "../../hooks";
import { cx, mergeRefs } from "../../utils";

/** Tabs — props 는 d.ts */
export function Tabs({
  shape = "corner",
  items,
  value,
  onChange,
  variant = "segment",
  size = "md",
  fullWidth = false,
  width,
  label = "보기",
  iconPosition = "start",
  className,
  style,
  ref: refProp,
  ...rest
}) {
  const ref = useRef(null);
  const [thumb, setThumb] = useState(null);
  const edges = useScrollEdges(ref);
  // 고른 칸 자리 — 바뀌면 미끄러져 옴(components.css .ds-tabs__thumb) · 칸 크기가 바뀌면 다시 잼
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const place = () => {
      const b = el.querySelector('[role=tab][aria-selected="true"]');
      setThumb(b ? { x: b.offsetLeft, w: b.offsetWidth } : null);
    };
    place();
    const ro = new ResizeObserver(place);
    ro.observe(el);
    el.querySelectorAll("[role=tab]").forEach((b) => ro.observe(b));
    return () => ro.disconnect();
  }, [value, items, size, variant, fullWidth, width]);
  // 옆으로 넘칠 때 고른 칸이 보이게(가로만 — 화면은 움직이지 않음)
  useEffect(() => {
    const el = ref.current,
      b = el?.querySelector('[role=tab][aria-selected="true"]');
    if (!el || !b) return;
    if (b.offsetLeft < el.scrollLeft) el.scrollLeft = b.offsetLeft - 8;
    else if (b.offsetLeft + b.offsetWidth > el.scrollLeft + el.clientWidth)
      el.scrollLeft = b.offsetLeft + b.offsetWidth - el.clientWidth + 8;
  }, [value]);
  const key = (e) => {
    const i = items.findIndex((t) => t.value === value);
    let n = i;
    if (e.key === "ArrowRight") n = (i + 1) % items.length;
    else if (e.key === "ArrowLeft") n = (i - 1 + items.length) % items.length;
    else if (e.key === "Home") n = 0;
    else if (e.key === "End") n = items.length - 1;
    else return;
    e.preventDefault();
    onChange?.(items[n].value);
    ref.current?.querySelectorAll("[role=tab]")[n].focus();
  };
  return (
    <div
      {...rest}
      ref={mergeRefs(refProp, ref)}
      role="tablist"
      aria-label={label}
      className={cx(
        "ds-tabs",
        `ds-tabs--${variant}`,
        `ds-tabs--${size}`,
        (fullWidth || width != null) && "ds-tabs--full",
        items.some((t) => t.grow) && "has-grow",
        thumb && "has-thumb",
        edges.l && "is-more-l",
        edges.r && "is-more-r",
        className,
      )}
      style={
        width != null
          ? {
              width: typeof width === "number" ? `${width}px` : width,
              ...style,
            }
          : style
      }
      data-shape={shape}
      onKeyDown={key}
    >
      {thumb && (
        <span
          className="ds-tabs__thumb"
          aria-hidden="true"
          style={{ "--x": `${thumb.x}px`, "--w": `${thumb.w}px` }}
        />
      )}
      {items.map(({ value: v, label: l, count, icon: Icon, grow }) => (
        <button
          key={v}
          className={grow ? "is-grow" : undefined}
          type="button"
          role="tab"
          aria-selected={v === value}
          tabIndex={v === value ? 0 : -1}
          onClick={() => onChange?.(v)}
        >
          {Icon && iconPosition !== "end" && (
            <Icon size={16} aria-hidden="true" />
          )}
          <span>{l}</span>
          {Icon && iconPosition === "end" && (
            <Icon size={16} aria-hidden="true" />
          )}
          {count != null && <span className="ds-tabs__count">{count}</span>}
        </button>
      ))}
    </div>
  );
}
