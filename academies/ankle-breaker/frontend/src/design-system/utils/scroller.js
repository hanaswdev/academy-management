/** 가장 가까운 세로 스크롤 칸(overflow-y auto · scroll) — 없으면 null(문서) · overflowing 이면 지금 넘치는 칸만 */
export function scrollerOf(el, overflowing = false) {
  for (
    let n = el?.parentElement;
    n && n !== document.body;
    n = n.parentElement
  ) {
    const oy = getComputedStyle(n).overflowY;
    if (
      (oy === "auto" || oy === "scroll") &&
      (!overflowing || n.scrollHeight > n.clientHeight)
    )
      return n;
  }
  return null;
}
