import { useEffect, useState } from "react";

/** 넘치는 칸 — 옆 앞(l) · 뒤(r) · 위(t) · 아래(b)에 더 있는지 · on 이 바뀌면 다시 붙음(나중에 그려지는 칸) */
export function useScrollEdges(ref, on = true) {
  const [e, setE] = useState({ l: false, r: false, t: false, b: false });
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const f = () => {
      const n = {
        l: el.scrollLeft > 1,
        r: el.scrollLeft + el.clientWidth < el.scrollWidth - 1,
        t: el.scrollTop > 1,
        b: el.scrollTop + el.clientHeight < el.scrollHeight - 1,
      };
      setE((p) =>
        p.l === n.l && p.r === n.r && p.t === n.t && p.b === n.b ? p : n,
      );
    };
    f();
    el.addEventListener("scroll", f, { passive: true });
    const ro = new ResizeObserver(f);
    ro.observe(el);
    return () => {
      el.removeEventListener("scroll", f);
      ro.disconnect();
    };
  }, [ref, on]);
  return e;
}
