/* 겹쳐 뜨는 스크롤 핸들 — 네이티브 스크롤은 그대로 두고(휠 · 키보드 · 터치 · 읽기 도구 · 찾기) 네이티브 바만 숨긴 뒤
 * 핸들을 내용 위에 겹쳐 그린다(트랙 투명 · 핸들만 · 배치를 밀지 않음). 마우스 기기(hover · fine)에서만 켠다 — 터치는 기기 표시기 그대로.
 * 핸들은 굴릴 때 · 칸에 올렸을 때 · 끄는 동안 보이고 쉬면 옅게 사라진다(CSS). 핸들을 끌면 스크롤한다.
 * 핸들 길(.ds-sa__bar)은 칸 안쪽 끝에 붙고, 고정된 헤더가 있으면 그 높이만큼 아래에서 시작한다(top). */
export const FINE = "(hover: hover) and (pointer: fine)";
const MIN = 24; // 핸들 최소 길이(px)
const IDLE = 900; // 굴림이 멈춘 뒤 핸들이 사라지기 시작하기까지(ms)

const docLocked = () =>
  getComputedStyle(document.documentElement).overflowY === "hidden" ||
  getComputedStyle(document.body).overflowY === "hidden";

/** 핸들 붙이기 — root(핸들 길의 부모) · vp(스크롤하는 요소 · 문서는 document.scrollingElement) · bars({ y, x } 길 요소 · 없으면 root 의 자식에서)
 * top — 길 위 여백: 숫자(px) 또는 요소(그 높이 · 크기가 바뀌면 다시) */
export function attachBars(root, vp, { bars, top } = {}) {
  const doc = vp === document.scrollingElement;
  const bar = bars ?? {
    y: root.querySelector(":scope > .ds-sa__bar--y"),
    x: root.querySelector(":scope > .ds-sa__bar--x"),
  };
  const thumb = { y: bar.y?.firstElementChild, x: bar.x?.firstElementChild };
  let raf = 0;
  let idle = 0;
  const m = () =>
    doc
      ? {
          y: [window.scrollY, vp.scrollHeight, window.innerHeight],
          x: [
            window.scrollX,
            vp.scrollWidth,
            document.documentElement.clientWidth,
          ],
        }
      : {
          y: [vp.scrollTop, vp.scrollHeight, vp.clientHeight],
          x: [Math.abs(vp.scrollLeft), vp.scrollWidth, vp.clientWidth],
        };
  const geo = (a, k) => {
    const [pos, total, view] = k[a];
    const track = a === "y" ? bar[a].clientHeight : bar[a].clientWidth;
    const len = Math.min(
      track,
      Math.max(MIN, Math.round((track * view) / total)),
    );
    return { pos, total, view, track, len };
  };
  const draw = () => {
    raf = 0;
    const k = m();
    const locked = doc && docLocked();
    for (const a of ["y", "x"]) {
      if (!bar[a] || !thumb[a]) continue;
      const over = k[a][1] - k[a][2] > 1 && !locked;
      bar[a].classList.toggle("is-none", !over);
      if (!over) continue;
      const g = geo(a, k);
      const p = Math.round((g.pos / (g.total - g.view)) * (g.track - g.len));
      thumb[a].style[a === "y" ? "height" : "width"] = `${g.len}px`;
      thumb[a].style.transform =
        a === "y" ? `translate3d(0, ${p}px, 0)` : `translate3d(${p}px, 0, 0)`;
    }
  };
  const later = () => {
    if (!raf) raf = requestAnimationFrame(draw);
  };
  const shown = (on) => {
    for (const a of ["y", "x"]) bar[a]?.classList.toggle("is-on", on);
  };
  const onScroll = () => {
    later();
    shown(true);
    clearTimeout(idle);
    idle = setTimeout(() => shown(false), IDLE);
  };
  // 끌기 — 핸들이 움직인 거리를 스크롤 거리로(핸들 밖 길은 누르지 않음 — 그 자리의 내용이 눌림)
  const offs = [];
  for (const a of ["y", "x"]) {
    const t = thumb[a];
    if (!t) continue;
    const down = (e) => {
      if (e.button !== 0) return;
      e.preventDefault();
      e.stopPropagation();
      const g = geo(a, m());
      const k = (g.total - g.view) / Math.max(1, g.track - g.len);
      const start = a === "y" ? e.clientY : e.clientX;
      const s0 = g.pos;
      t.setPointerCapture(e.pointerId);
      bar[a].classList.add("is-drag");
      const move = (ev) => {
        const v = s0 + ((a === "y" ? ev.clientY : ev.clientX) - start) * k;
        if (doc) window.scrollTo(a === "y" ? { top: v } : { left: v });
        else if (a === "y") vp.scrollTop = v;
        else vp.scrollLeft = vp.scrollLeft < 0 ? -v : v;
      };
      const up = () => {
        t.removeEventListener("pointermove", move);
        t.removeEventListener("pointerup", up);
        t.removeEventListener("pointercancel", up);
        bar[a].classList.remove("is-drag");
      };
      t.addEventListener("pointermove", move);
      t.addEventListener("pointerup", up);
      t.addEventListener("pointercancel", up);
    };
    t.addEventListener("pointerdown", down);
    offs.push(() => t.removeEventListener("pointerdown", down));
  }
  // 길 위 여백(고정된 헤더)
  let topRO = null;
  const setTop = () => {
    const h = typeof top === "number" ? top : (top?.current?.offsetHeight ?? 0);
    for (const a of ["y"]) if (bar[a]) bar[a].style.top = h ? `${h}px` : "";
    later();
  };
  if (top != null) {
    setTop();
    if (typeof top !== "number" && top?.current) {
      topRO = new ResizeObserver(setTop);
      topRO.observe(top.current);
    }
  }
  // 크기 — 칸 · 내용(자식) · 문서는 body
  const ro = new ResizeObserver(later);
  const watch = () => {
    ro.disconnect();
    if (doc) {
      ro.observe(document.body);
      return;
    }
    ro.observe(vp);
    for (const c of vp.children) ro.observe(c);
  };
  watch();
  const mo = new MutationObserver((list) => {
    if (list.some((r) => r.type === "childList")) watch();
    later();
  });
  if (doc)
    for (const n of [document.documentElement, document.body])
      mo.observe(n, { attributes: true, attributeFilter: ["style", "class"] });
  else mo.observe(vp, { childList: true });
  const target = doc ? window : vp;
  target.addEventListener("scroll", onScroll, { passive: true });
  if (doc) window.addEventListener("resize", later);
  draw();
  return () => {
    cancelAnimationFrame(raf);
    clearTimeout(idle);
    target.removeEventListener("scroll", onScroll);
    if (doc) window.removeEventListener("resize", later);
    ro.disconnect();
    mo.disconnect();
    topRO?.disconnect();
    offs.forEach((f) => f());
    for (const a of ["y", "x"]) {
      bar[a]?.classList.remove("is-on", "is-drag", "is-none");
      if (bar[a]) bar[a].style.top = "";
      if (thumb[a]) thumb[a].style.cssText = "";
    }
  };
}

/** 스크롤 칸 핸들 — 마우스 기기일 때만 붙이고(root 에 is-osb · CSS 가 네이티브 바를 숨김), 기기가 바뀌면 붙이거나 뗀다 */
export function overlayScroll(root, vp, opt) {
  if (typeof matchMedia === "undefined") return () => {};
  const mq = matchMedia(FINE);
  let off = null;
  const sync = () => {
    if (mq.matches && !off) {
      root.classList.add("is-osb");
      off = attachBars(root, vp, opt);
    } else if (!mq.matches && off) {
      off();
      off = null;
      root.classList.remove("is-osb");
    }
  };
  sync();
  mq.addEventListener("change", sync);
  return () => {
    mq.removeEventListener("change", sync);
    off?.();
    root.classList.remove("is-osb");
  };
}

/** 끝으로 맞춰 두기 — 처음과 내용이 바뀔 때 스크롤을 끝(가로 오른쪽 · 세로 아래)에 둔다. 사용자가 끝에서 벗어나면 그 자리를 지킨다 */
export function stickToEnd(vp, axis = "x") {
  const y = axis === "y";
  let stick = true;
  const end = () => {
    if (!stick) return;
    if (y) vp.scrollTop = vp.scrollHeight;
    else vp.scrollLeft = vp.scrollLeft < 0 ? -vp.scrollWidth : vp.scrollWidth;
  };
  const onScroll = () => {
    stick = y
      ? vp.scrollTop + vp.clientHeight >= vp.scrollHeight - 2
      : Math.abs(vp.scrollLeft) + vp.clientWidth >= vp.scrollWidth - 2;
  };
  end();
  const ro = new ResizeObserver(end);
  ro.observe(vp);
  for (const c of vp.children) ro.observe(c);
  const mo = new MutationObserver(() => {
    stick = true;
    for (const c of vp.children) ro.observe(c);
    end();
  });
  mo.observe(vp, { childList: true, subtree: true, characterData: true });
  vp.addEventListener("scroll", onScroll, { passive: true });
  return () => {
    ro.disconnect();
    mo.disconnect();
    vp.removeEventListener("scroll", onScroll);
  };
}
