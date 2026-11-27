import { useEffect } from "react";

/** 넘치는 스크롤 칸만 탭 차례에 — 글만 있는 긴 본문도 키보드(↑ ↓ · PageUp/Down)로 스크롤 · 넘치지 않으면 탭 차례에 넣지 않음 · 이름은 labelledBy(제목 id) */
export function useScrollFocus(ref, active, labelledBy) {
  useEffect(() => {
    const el = ref.current;
    if (!active || !el) return undefined;
    const set = () => {
      const over = el.scrollHeight > el.clientHeight + 1;
      if (over) {
        el.tabIndex = 0;
        el.setAttribute("role", "region");
        if (labelledBy) el.setAttribute("aria-labelledby", labelledBy);
      } else {
        el.removeAttribute("tabindex");
        el.removeAttribute("role");
        el.removeAttribute("aria-labelledby");
      }
    };
    set();
    const ro = new ResizeObserver(set);
    ro.observe(el);
    for (const c of el.children) ro.observe(c);
    const mo = new MutationObserver(set);
    mo.observe(el, { childList: true, subtree: true, characterData: true });
    return () => {
      ro.disconnect();
      mo.disconnect();
    };
  }, [active, labelledBy]); // eslint-disable-line react-hooks/exhaustive-deps
}
