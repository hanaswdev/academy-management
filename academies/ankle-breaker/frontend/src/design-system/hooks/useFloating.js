import { useCallback, useLayoutEffect, useRef, useState } from "react";

// 패널을 문서 좌표(absolute)에 둘 수 있는가 — html · body 가 기준 칸이 아니고(static) 기준이 fixed · sticky 안에 있지 않을 때
const onDocument = (el) => {
  const pos = (e) => getComputedStyle(e).position;
  if (
    pos(document.documentElement) !== "static" ||
    pos(document.body) !== "static"
  )
    return false;
  for (let e = el; e && e !== document.body; e = e.parentElement)
    if (/^(fixed|sticky)$/.test(pos(e))) return false;
  return true;
};

/** 떠 있는 팝업 위치 — 기준 아래(모자라면 위) · 화면 안으로 밂 · 스크롤 · 크기 변화에 다시 잼(body 포털 요소에 style)
 *  페이지에 놓인 기준은 문서 좌표(absolute) — 페이지 스크롤에 브라우저가 패널을 기준과 함께 옮긴다(스크립트로 옮기면 그린 틀보다 한 틀 늦을 수 있음) · 기준이 fixed · sticky 안(모달 · 시트 · 헤더 바)이면 화면 좌표(fixed)
 *  side: bottom(기본) · top · left · right — 그쪽이 모자라면 반대쪽, 좌우가 둘 다 모자라면 아래
 *  align: 위 · 아래에 뜰 때 가로 맞춤 — start(기본 · 기준 왼끝) · end(기준 오른끝) */
export function useFloating(
  anchorRef,
  popRef,
  open,
  {
    gap = 4,
    matchWidth = true,
    minWidth = 0,
    maxHeight = 360,
    side = "bottom",
    align = "start",
  } = {},
) {
  const [style, setStyle] = useState({
    position: "fixed",
    top: -9999,
    left: -9999,
  });
  const doc = useRef(false); // 문서 좌표(absolute)인가 — 열 때 정함
  // 좌표 · 크기는 정수 px — 소수 좌표의 fixed 패널은 Safari 에서 글이 반 픽셀에 걸려 흐려진다
  // 자리(position · top · bottom · left)는 패널에도 바로 씀 — 상태만 바꾸면 스크롤 · 크기 변화의 다음 틀에야 그려져 패널이 한 박자 늦게 따라오고, 뜬 패널 안의 칸에 붙은 패널(달력 시각 다이얼)은 그 칸이 옮겨진 것을 못 읽어 한 번 더 늦는다
  const set = (st) => {
    const v = Object.fromEntries(
      Object.entries(st).map(([k, x]) => [
        k,
        typeof x === "number" ? Math.round(x) : x,
      ]),
    );
    const s = popRef.current?.style;
    if (s)
      for (const k of ["position", "top", "bottom", "left"])
        s[k] = typeof v[k] === "number" ? `${v[k]}px` : (v[k] ?? "");
    setStyle(v);
  };
  const place = useCallback(() => {
    const a = anchorRef.current,
      p = popRef.current;
    if (!a || !p) return;
    const r = a.getBoundingClientRect(),
      vw = window.innerWidth,
      vh = window.innerHeight,
      m = 8;
    // 화면 좌표로 재고 문서 좌표 패널은 스크롤만큼 더함(bottom 은 첫 기준 칸 — 화면 크기 · 문서 맨 위 — 의 아래 끝에서)
    const position = doc.current ? "absolute" : "fixed",
      ox = doc.current ? window.scrollX : 0,
      oy = doc.current ? window.scrollY : 0;
    // 아래 최소 폭 = 기준 폭(matchWidth) · 실제 폭은 내용만큼(목록은 CSS max-content · 상한 400)
    const min = Math.min(
      vw - m * 2,
      Math.max(matchWidth ? r.width : 0, minWidth),
    );
    const w = Math.min(vw - m * 2, Math.max(min, p.offsetWidth || 0));
    if (side === "left" || side === "right") {
      const right = vw - r.right - gap - m,
        left = r.left - gap - m;
      const toRight =
        side === "right"
          ? w <= right || right >= left
          : !(w <= left || left >= right);
      if (Math.max(right, left) >= w) {
        const h = Math.min(p.scrollHeight, vh - m * 2);
        set({
          position,
          left: (toRight ? r.right + gap : r.left - gap - w) + ox,
          top: Math.min(Math.max(m, r.top), vh - m - h) + oy,
          width: w || undefined,
          maxHeight: vh - m * 2,
        });
        return;
      }
    }
    const ph = Math.min(p.scrollHeight, maxHeight);
    const below = vh - r.bottom - gap - m,
      above = r.top - gap - m;
    const up =
      side === "top"
        ? !(ph > above && below > above)
        : ph > below && above > below;
    const mh = Math.max(120, Math.min(maxHeight, up ? above : below));
    const left = Math.min(
      Math.max(m, align === "end" ? r.right - w : r.left),
      vw - m - w,
    );
    set({
      position,
      left: left + ox,
      minWidth: min || undefined,
      maxHeight: mh,
      ...(up
        ? { bottom: vh - r.top + gap - oy }
        : { top: r.bottom + gap + oy }),
    });
  }, [anchorRef, popRef, gap, matchWidth, minWidth, maxHeight, side, align]);
  useLayoutEffect(() => {
    if (!open) return;
    doc.current = onDocument(anchorRef.current);
    place();
    const ro = new ResizeObserver(place);
    if (popRef.current) ro.observe(popRef.current);
    if (anchorRef.current) ro.observe(anchorRef.current);
    window.addEventListener("scroll", place, true);
    window.addEventListener("resize", place);
    return () => {
      ro.disconnect();
      window.removeEventListener("scroll", place, true);
      window.removeEventListener("resize", place);
    };
  }, [open, place]); // eslint-disable-line
  return style;
}
