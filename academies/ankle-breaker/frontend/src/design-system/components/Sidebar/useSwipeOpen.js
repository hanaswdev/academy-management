import { useEffect, useRef } from "react";
import { SWIPE, edgeOf, lockAxis } from "../ViewSwitch/swipeMath";

// 쓸기를 받지 않는 곳 — 입력 · 가로로 밀리는 칸(표 · 코드 · 사진 넘김) · 차트 그림(칸 고르기 쓸기) · 다른 쓸기 구역 · 떠 있는 패널
const SKIP =
  "input, textarea, select, [contenteditable], pre, table, [data-hscroll], [data-swipe], .ds-gallery, .ds-chart, [role=dialog]";

/** 옆으로 넘치는 칸 안에서 시작했나 — 그 칸의 가로 스크롤에 맡긴다 */
function inHScroll(el) {
  for (let e = el; e && e !== document.body; e = e.parentElement) {
    const x = getComputedStyle(e).overflowX;
    if ((x === "auto" || x === "scroll") && e.scrollWidth > e.clientWidth + 1)
      return true;
  }
  return false;
}

/** 드로어 꼴(좁은 화면)에서 화면 가운데를 오른쪽으로 쓸면 연다(손가락을 따라 나오지 않고 넘으면 열림) — enabled 가 꺼지면 듣지 않음 */
export function useSwipeOpen(onOpen, enabled) {
  const open = useRef(onOpen);
  open.current = onOpen;
  useEffect(() => {
    if (!enabled) return;
    const edge = edgeOf(navigator.userAgent);
    let start = null;
    let dir = null;
    const down = (e) => {
      const p = e.touches[0];
      const t = e.target;
      start =
        e.touches.length === 1 &&
        p.clientX > edge &&
        !t.closest(SKIP) &&
        !document.querySelector(".ds-scrim") &&
        !inHScroll(t)
          ? { x: p.clientX, y: p.clientY, t: e.timeStamp }
          : null;
      dir = null;
    };
    const move = (e) => {
      if (!start || dir) return;
      const p = e.touches[0];
      const dx = p.clientX - start.x;
      const a = lockAxis(dx, p.clientY - start.y);
      if (!a) return;
      dir = a === "x" && dx > 0 ? "x" : "y";
      if (dir === "y") start = null;
    };
    const up = (e) => {
      const s = start;
      start = null;
      if (!s || dir !== "x") return;
      const dx = e.changedTouches[0].clientX - s.x;
      const v = dx / Math.max(1, e.timeStamp - s.t);
      if (dx > SWIPE.go || v > SWIPE.flick) open.current();
    };
    const cancel = () => (start = null);
    addEventListener("touchstart", down, { passive: true });
    addEventListener("touchmove", move, { passive: true });
    addEventListener("touchend", up, { passive: true });
    addEventListener("touchcancel", cancel, { passive: true });
    return () => {
      removeEventListener("touchstart", down);
      removeEventListener("touchmove", move);
      removeEventListener("touchend", up);
      removeEventListener("touchcancel", cancel);
    };
  }, [enabled]);
}
