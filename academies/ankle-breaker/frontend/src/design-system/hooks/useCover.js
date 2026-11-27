import { useLayoutEffect } from "react";

const covers = new Map();
function publishCovers() {
  const s = document.documentElement.style,
    top = (k) =>
      Math.max(
        0,
        ...[...covers.values()].filter((c) => c.k === k).map((c) => c.px),
      );
  const bar = top("bar"),
    dock = top("dock");
  if (bar) s.setProperty("--ds-bar-inset", `${bar}px`);
  else s.removeProperty("--ds-bar-inset");
  if (dock) s.setProperty("--ds-dock-h", `calc(${dock}px + var(--spacing-md))`);
  else s.removeProperty("--ds-dock-h");
}
export function useCover(ref, k, measure, deps) {
  useLayoutEffect(() => {
    const el = ref.current,
      key = {};
    const f = () => {
      covers.set(key, { k, px: el ? Math.max(0, Math.round(measure(el))) : 0 });
      publishCovers();
    };
    f();
    const ro = el ? new ResizeObserver(f) : null;
    if (el) ro?.observe(el);
    window.addEventListener("resize", f);
    return () => {
      ro?.disconnect();
      window.removeEventListener("resize", f);
      covers.delete(key);
      publishCovers();
    };
  }, deps); // eslint-disable-line react-hooks/exhaustive-deps -- 다시 잴 때는 부르는 쪽이 deps 로 정한다
}
