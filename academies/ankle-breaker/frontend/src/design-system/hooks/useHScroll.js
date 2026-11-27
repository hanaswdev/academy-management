import { useLayoutEffect } from "react";

/** 가로로 넘치는 동안만 data-hscroll — 그 칸에서 시작한 손짓은 쓸어 넘김(ViewSwitch) · 시트 끌기가 받지 않아 칸이 제 스크롤을 먼저 한다.
 *  그릴 때마다(내용이 바뀜) · 칸 크기가 바뀔 때마다 다시 잰다 · 넘치지 않으면 표시를 떼어 그 칸에서도 쓸어 넘김 */
export function useHScroll(ref) {
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const mark = () =>
      el.toggleAttribute("data-hscroll", el.scrollWidth > el.clientWidth + 1);
    mark();
    if (typeof ResizeObserver === "undefined") return undefined;
    const ro = new ResizeObserver(mark);
    ro.observe(el);
    return () => ro.disconnect();
  });
}
