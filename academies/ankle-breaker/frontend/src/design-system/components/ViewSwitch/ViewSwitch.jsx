import { Component, useEffect, useLayoutEffect, useRef } from "react";
import { useMedia } from "../../hooks";
import { afterMotion, cx, mergeRefs, scrollerOf, tokenMs } from "../../utils";
import {
  depthDir,
  dirOf,
  dragOffset,
  edgeOf,
  heightMode,
  heightPlan,
  lockAxis,
  swipeTurn,
  swipeZone,
  switchPlan,
  underLayer,
} from "./swipeMath";

// 손짓을 받지 않는 곳 — 입력 · 가로로 밀리는 칸(표 · 코드 · 사진 넘김) · 다른 쓸기 구역
const SKIP =
  "input, textarea, select, [contenteditable], pre, table, [data-hscroll], .ds-gallery";
const WAIT_MS = 200; // 넘긴 뒤 값이 바뀌지 않으면(서비스가 받지 않음) 끌던 내용을 제자리로
const GHOST_MAX = 4000; // 그림으로 복제할 요소 수 한도 — 넘으면 그림 없이 새 내용만 옅게 나타남
// 움직임 길이는 숫자로 두지 않는다 — 끝은 transitionend 로 받고, 놓침 대기는 계산된 transition 길이(afterMotion)
const isProp = (el, prop) => (e) => e.target === el && e.propertyName === prop;

/** 움직이는 겹의 자리 · 흐림 — t 는 transition 토큰 이름(없으면 바로) · delay 는 늦게 시작할 ms */
function place(el, x, fade, t, delay = 0) {
  el.style.transition = t
    ? `transform var(--transition-${t}) ${delay}ms, opacity var(--transition-${t}) ${delay}ms`
    : "none";
  el.style.transform = x ? `translateX(${x}px)` : "";
  el.style.opacity = fade === 1 ? "" : String(fade);
}

/**
 * 나가는 보기의 그림 — React 가 DOM 을 고치기 전의 내용을 복제한다(누를 수 없음 · 읽히지 않음).
 * 지금 보이는 자리 · 흐림(끄는 도중 · 앞 전환 도중의 값) · 안쪽 스크롤을 옮기고(canvas 그림은 옮기지 않음 — 쓰는 화면에 없음),
 * 한 문서에 둘이 되면 안 되는 것(id · 라디오 묶음 name · autofocus · iframe · video 주소)은 지운다.
 */
function ghostOf(el) {
  const all = el.getElementsByTagName("*");
  if (all.length > GHOST_MAX) return null;
  const g = el.cloneNode(true);
  const scrolls = [];
  for (let i = 0; i < all.length; i++)
    if (all[i].scrollTop || all[i].scrollLeft)
      scrolls.push([i, all[i].scrollTop, all[i].scrollLeft]);
  for (const n of [g, ...g.querySelectorAll("[id], [name], [autofocus]")])
    for (const a of ["id", "name", "autofocus"]) n.removeAttribute(a);
  for (const n of g.querySelectorAll(
    "iframe, video, audio, video source, audio source, object, embed",
  ))
    for (const a of ["src", "srcdoc", "data", "autoplay"]) n.removeAttribute(a);
  g.removeAttribute("style");
  g.classList.add("ds-views__ghost");
  g.setAttribute("aria-hidden", "true");
  g.inert = true;
  const cs = getComputedStyle(el);
  return {
    node: g,
    x: cs.transform === "none" ? 0 : new DOMMatrixReadOnly(cs.transform).m41,
    o: parseFloat(cs.opacity),
    width: el.offsetWidth,
    scrolls,
  };
}

/**
 * 바뀌기 직전 — getSnapshotBeforeUpdate 는 DOM 을 고치기 전에 불린다(함수 컴포넌트 훅에는 이 때가 없음).
 * 나가는 그림을 복제하고 박스 높이를 지금 높이로 잠근다 — 안 컴포넌트의 layout effect 가 이 컴포넌트보다 먼저 크기를 읽으므로,
 * 잠그지 않으면 새 내용이 짧을 때 문서가 먼저 줄어 스크롤이 끝으로 밀린다.
 */
class Snap extends Component {
  getSnapshotBeforeUpdate(prev) {
    const { value, on, at } = this.props;
    const el = at.current;
    if (prev.value === value || !on || !el) return null;
    const b = el.parentElement;
    const h = b.offsetHeight;
    const ghost = ghostOf(el);
    b.style.height = `${h}px`;
    return { ghost, h };
  }
  componentDidUpdate(prev, state, snap) {
    if (snap) this.props.out.current = snap;
  }
  render() {
    return null;
  }
}

const posOf = (sc) => (sc ? sc.scrollTop : window.scrollY);
const scrollAt = (sc, top) =>
  (sc || window).scrollTo({ top, behavior: "instant" });
/** 보이는 위끝 — 스크롤 칸이면 그 위 · 문서면 붙어 있는 헤더(AppHeader · 폰 PageHeader) 아래 */
function topOf(sc) {
  if (sc) return sc.getBoundingClientRect().top + sc.clientTop;
  const head = document.querySelector(
    ":is(.ds-header, .ds-pagehead--phone).is-sticky",
  );
  return head ? Math.max(0, head.getBoundingClientRect().bottom) : 0;
}

// 옆으로 움직이는 동안 자르는 곳 — 박스를 품은 패널(본문 줄 · 카드 · 모달 · 시트 · 드로어 · 팝업 · 스크롤 칸)의 안쪽 끝
const BOUND =
  ".ds-shell__main, .ds-card, .ds-modal, .ds-sheet, .ds-drawer, .ds-pop, .ds-hpanel, .ds-sa__vp";
// 높이를 넘기며 같이 바꾸는 틀 — 아래 끝이 보이는 패널(카드 · 리스트 카드 · 패널 안의 패널 · 모달 · 시트 · 드로어 · 팝업 · 헤더 펼침 패널).
// 이보다 화면 본문 줄(PageShell 본문)이 먼저 닿거나 아무 틀도 없으면 페이지 본문 — 높이는 바로. 스크롤 칸(ScrollArea)은 건너뜀(모달 · 시트 몸통)
const FRAME =
  ".ds-card, .ds-list--card, .ds-acc--contained, .ds-modal, .ds-sheet, .ds-drawer, .ds-pop, .ds-hpanel";
const PAGE = ".ds-shell__main";
// 손짓을 받는 구역 — 페이지 본문(PageShell) · 모달 · 시트 · 드로어 몸통 전체(목록 아래 빈 곳에서도)
const AREA = `${PAGE}, .ds-sheet__body, .ds-modal__body, .ds-drawer__body`;
const framed = (b) => {
  const f = b.parentElement?.closest(`${FRAME}, ${PAGE}`);
  return !!f && !f.matches(PAGE);
};

/**
 * 움직임 켜고 끄기 — 켤 때 박스를 양옆으로 품은 패널의 안쪽 끝까지 넓힌다(음수 margin + 같은 padding — 내용 자리 · 폭은 그대로).
 * 자르는 곳이 패널 끝이 되어 화면 폭 넘김처럼 보이고(이웃 보기 내용 사이 = 패널 여백 둘), 패널 · 문서 밖으로는 넘치지 않는다. 끌 때 원래 인라인 값으로.
 * edge(가로로 넘길 때)면 넓힌 띠(패널 여백)에서 옅어짐(--_vf-l · --_vf-r · is-edge) — 끄면 함께 걷힘(멈춘 화면에는 흐림이 남지 않음)
 */
function setMoving(b, on, keep, edge = false) {
  b.classList.toggle("is-moving", on);
  b.classList.toggle("is-edge", on && edge);
  const s = b.style;
  if (on && !keep.current) {
    keep.current = [s.marginLeft, s.marginRight, s.paddingLeft, s.paddingRight];
    const c = b.parentElement?.closest(BOUND);
    if (!c) return;
    const br = b.getBoundingClientRect(),
      cr = c.getBoundingClientRect();
    const l = Math.max(0, Math.round(br.left - cr.left - c.clientLeft));
    const r = Math.max(
      0,
      Math.round(cr.left + c.clientLeft + c.clientWidth - br.right),
    );
    const cs = getComputedStyle(b);
    s.marginLeft = `${parseFloat(cs.marginLeft) - l}px`;
    s.marginRight = `${parseFloat(cs.marginRight) - r}px`;
    s.paddingLeft = `${parseFloat(cs.paddingLeft) + l}px`;
    s.paddingRight = `${parseFloat(cs.paddingRight) + r}px`;
    s.setProperty("--_vf-l", `${l}px`);
    s.setProperty("--_vf-r", `${r}px`);
  } else if (!on && keep.current) {
    [s.marginLeft, s.marginRight, s.paddingLeft, s.paddingRight] = keep.current;
    s.removeProperty("--_vf-l");
    s.removeProperty("--_vf-r");
    keep.current = null;
  }
}

/** ViewSwitch — 같은 자리에서 바뀌는 보기(탭 내용 · 날짜 · 화면 사이). 꼴 셋(slide · push · fade) · 폰은 쓸어 넘김 · 움직이는 것은 이 안 내용뿐 · 높이는 틀 안이면 넘기며 같이 · 페이지 본문이면 바로 — props 는 d.ts */
export function ViewSwitch({
  value,
  order,
  onChange,
  onPrev,
  onNext,
  depth,
  motion = "slide",
  heightMotion = "auto",
  swipe = true,
  label,
  className,
  style,
  children,
  ref,
  ...rest
}) {
  const reduce = useMedia("(prefers-reduced-motion: reduce)");
  const box = useRef(null),
    inner = useRef(null);
  // 앞 · 다음 — order 가 있으면 그 차례 · 없으면 onPrev · onNext
  const at = order ? order.indexOf(value) : -1;
  const prev = order
    ? at > 0
      ? () => onChange?.(order[at - 1])
      : undefined
    : onPrev;
  const next = order
    ? at >= 0 && at < order.length - 1
      ? () => onChange?.(order[at + 1])
      : undefined
    : onNext;
  // 손짓 · 효과가 함께 보는 최신 값 — 손짓 처리기는 붙일 때 한 번만 만든다.
  // fade 는 쓸기 없음(차례로 넘기는 꼴이 아님) · push 는 돌아오기 쪽만(들어가기는 고르는 동작으로)
  const live = useRef({});
  live.current = {
    prev,
    next: motion === "push" ? undefined : next,
    reduce,
    swipe: swipe && motion !== "fade",
  };
  const was = useRef(value);
  const wasDepth = useRef(depth); // 바뀌기 전 보기의 깊이 — depth 를 주면 방향은 깊이로
  const wait = useRef(null); // 넘김 손짓이 기다리는 방향 { dir, t }
  const lastH = useRef(null); // 바뀌기 전 높이(ResizeObserver 가 늘 기록)
  const sizing = useRef(null); // 높이 전환 중 { end }
  const shot = useRef(null); // 나가는 보기의 그림(Snap 이 커밋 전에 둠)
  const run = useRef(null); // 움직이는 전환 { end }
  const marks = useRef(new Map()); // push 로 들어가기 전 스크롤 자리 — 그 값으로 돌아오면 그 자리로
  const wide = useRef(null); // 움직이는 동안 넓힌 박스의 원래 인라인 margin · padding

  // 높이 기록 · 전환 중 내용이 또 바뀌면(불러오는 중 → 목록) 새 높이로 이어서
  useEffect(() => {
    const el = inner.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => {
      const h = el.offsetHeight;
      if (sizing.current) box.current.style.height = `${h}px`;
      else lastH.current = h;
    });
    ro.observe(el);
    lastH.current = el.offsetHeight;
    return () => {
      ro.disconnect();
      run.current?.end();
      sizing.current?.end();
    };
  }, []);

  // 값이 바뀐 뒤(화면에 그리기 전) — 스크롤 자리 · 높이 · 꼴대로 나가는 그림과 새 내용을 함께 움직임
  useLayoutEffect(() => {
    const from = was.current;
    if (from === value) return;
    was.current = value;
    const d0 = wasDepth.current;
    wasDepth.current = depth;
    const b = box.current,
      el = inner.current,
      snap = shot.current,
      g = snap?.ghost;
    shot.current = null;
    if (!b || !el) return;
    const w = wait.current;
    wait.current = null;
    run.current?.end(); // 앞 전환은 끝 자리로(그림은 이미 그 순간 값으로 복제됨)
    const dir =
      w && performance.now() - w.t < 600
        ? w.dir
        : depth === undefined
          ? dirOf(from, value, order)
          : depthDir(d0, depth);
    if (reduce) setMoving(b, false, wide);
    else setMoving(b, true, wide, !!g && motion !== "fade" && dir !== 0);
    // 그림이 없으면(동작 줄이기 · 요소가 너무 많음) 새 내용만 옅게 · 폭은 넓힌 박스 폭(패널 끝 ~ 패널 끝)
    const plan = switchPlan(
      g ? motion : "fade",
      dir,
      b.clientWidth,
      g?.x,
      g?.o,
    );

    // 스크롤 — push 돌아오기는 들어가기 전 자리로, 그 밖은 보기 위끝이 보이는 위끝 위로 지나가 있으면 새 보기 위끝을 거기로
    const sc = scrollerOf(b, true);
    const y0 = posOf(sc);
    const pushing = motion === "push" && dir !== 0;
    if (pushing && dir > 0) marks.current.set(from, y0);
    const mark = pushing && dir < 0 ? marks.current.get(value) : undefined;
    marks.current.delete(value);

    // 높이 — 틀 안이면 바뀌기 직전 높이(앞 전환 도중이면 그 순간 높이 · Snap 이 잠가 둠)에서 새 높이로 넘기며 같이 · 페이지 본문이면 바로(나가는 그림은 새 높이에서 자름) ·
    // 자리를 되돌릴 때는 바로(늘어난 문서에서 그 자리로)
    const smooth = heightMode(heightMotion, framed(b)) === "smooth";
    b.classList.toggle("is-cut", !smooth && !reduce);
    const h0 = snap ? snap.h : sizing.current ? b.offsetHeight : lastH.current;
    sizing.current?.cancel();
    sizing.current = null;
    const hp = heightPlan(
      h0,
      el.offsetHeight,
      reduce || mark !== undefined || !smooth,
    );
    if (hp) {
      b.classList.add("is-sizing");
      b.style.transition = `height var(--transition-${plan.h})`;
      b.style.height = `${hp.from}px`;
      void b.offsetHeight;
      b.style.height = `${hp.to}px`;
      let stop = () => {};
      const end = () => {
        stop();
        b.classList.remove("is-sizing");
        b.style.height = "";
        b.style.transition = "";
        sizing.current = null;
        lastH.current = el.offsetHeight;
      };
      sizing.current = { end, cancel: () => stop() };
      stop = afterMotion(b, end, { match: isProp(b, "height") });
    } else {
      b.classList.remove("is-sizing");
      b.style.height = "";
      b.style.transition = "";
      lastH.current = el.offsetHeight;
    }

    // 옮길 자리 — 높이를 바로 바꾸면 문서가 줄며 스크롤이 이미 당겨졌을 수 있어 지금 자리에서 잰다
    let to = null;
    if (mark !== undefined) to = mark;
    else {
      const t = b.getBoundingClientRect().top,
        top = topOf(sc);
      if (t < top - 0.5) to = posOf(sc) + t - top;
    }
    if (to !== null && Math.abs(to - posOf(sc)) >= 0.5) scrollAt(sc, to);
    const moved = posOf(sc) - y0; // 실제로 옮긴 만큼(끝에 닿으면 덜) — 그림은 그만큼 거슬러 제자리에 보이게

    if (reduce) return place(el, 0, 1);
    const gn = g?.node;
    if (gn) {
      Object.assign(gn.style, {
        top: `${el.offsetTop + moved}px`,
        left: `${el.offsetLeft}px`,
        width: `${g.width}px`,
        zIndex: String(plan.ghost.z),
        background: plan.ghost.cover ? "var(--ds-bg)" : "",
      });
      b.appendChild(gn);
      const all = gn.getElementsByTagName("*");
      for (const [i, top, left] of g.scrolls) {
        all[i].scrollTop = top;
        all[i].scrollLeft = left;
      }
      place(gn, ...plan.ghost.from);
    }
    el.style.background = plan.inner.cover ? "var(--ds-bg)" : "";
    place(el, ...plan.inner.from);
    void el.offsetWidth;
    // fade — 새 내용은 나가는 그림이 반쯤 옅어진 뒤 나타남(겹쳐 읽히지 않게)
    place(
      el,
      ...plan.inner.to,
      plan.t,
      plan.inner.late ? tokenMs(plan.t, el) / 2 : 0,
    );
    if (gn) place(gn, ...plan.ghost.to, plan.t);
    let stop = () => {};
    const end = () => {
      stop();
      gn?.remove();
      place(el, 0, 1);
      el.style.background = "";
      b.classList.remove("is-cut");
      setMoving(b, false, wide);
      run.current = null;
    };
    run.current = { end };
    const moves = plan.inner.from[0] !== plan.inner.to[0];
    stop = afterMotion(el, end, {
      match: isProp(el, moves ? "transform" : "opacity"),
    });
  }, [value]); // eslint-disable-line react-hooks/exhaustive-deps

  // 손짓(폰) — 받는 구역은 페이지 본문 · 패널 몸통 전체 · 다른 ViewSwitch 안이면 그 안의 [data-swipe-area] 칸(swipeZone) · 움직이는 것은 이 안 내용뿐 ·
  // swipe 가 꺼지면 구역을 잡지 않음(같은 화면의 다른 ViewSwitch 가 잡게)
  useEffect(() => {
    const b = box.current,
      el = inner.current;
    if (!b || !el || !swipe) return;
    const zone = swipeZone(b, AREA);
    zone.setAttribute("data-swipe", "");
    const keep = zone.style.touchAction;
    zone.style.touchAction = "pan-y pinch-zoom";
    const edge = edgeOf(navigator.userAgent);
    let g = null; // { x, y, on, dx, v, at }
    const start = (e) => {
      const L = live.current;
      g = null;
      if (!L.swipe || (!L.prev && !L.next) || e.touches.length !== 1) return;
      const p = e.touches[0],
        t = e.target;
      // 손가락이 닿은 곳에서 가장 가까운 구역의 ViewSwitch 만 · 떠 있는 패널(모달 · 시트 · 드로어)이 있으면 맨 위 패널 안의 구역만
      if (p.clientX <= edge || t.closest("[data-swipe]") !== zone) return;
      if (
        t.closest(SKIP) ||
        underLayer(document.querySelectorAll(".ds-scrim"), zone)
      )
        return;
      g = {
        x: p.clientX,
        y: p.clientY,
        on: false,
        dx: 0,
        v: 0,
        at: e.timeStamp,
      };
    };
    const move = (e) => {
      if (!g) return;
      const p = e.touches[0],
        x = p.clientX - g.x,
        y = p.clientY - g.y;
      if (!g.on) {
        const axis = lockAxis(x, y);
        if (!axis) return;
        if (axis === "y") {
          g = null; // 세로 — 스크롤에 놓아 줌
          return;
        }
        g.on = true;
        run.current?.end(); // 앞 전환이 남아 있으면 끝 자리에서 끌기 시작
        setMoving(b, true, wide, true);
      }
      if (e.cancelable) e.preventDefault(); // 가로로 쓰는 동안 화면이 세로로 따라 밀리지 않게
      if (e.timeStamp > g.at) g.v = (x - g.dx) / (e.timeStamp - g.at);
      g.at = e.timeStamp;
      g.dx = x;
      const L = live.current;
      if (L.reduce) return;
      const d = dragOffset(x, !!L.prev, !!L.next);
      place(el, d.x, d.fade);
    };
    const end = (e) => {
      const s = g;
      g = null;
      if (!s?.on) return;
      const L = live.current;
      const turn = swipeTurn({
        dx: s.dx,
        v: s.v,
        sinceMove: e.timeStamp - s.at,
        canPrev: !!L.prev,
        canNext: !!L.next,
      });
      const go = turn > 0 ? L.next : turn < 0 ? L.prev : undefined;
      const rest = () => {
        place(el, 0, 1, "normal");
        afterMotion(el, () => setMoving(b, false, wide), {
          match: isProp(el, "transform"),
        });
      };
      if (!go) return rest();
      if (L.reduce) {
        setMoving(b, false, wide);
        return go();
      }
      // 값을 바로 바꾸면 끌던 자리의 그림이 이어서 빠지고 새 내용이 붙어 들어옴(위 효과)
      const w = { dir: turn, t: performance.now() };
      wait.current = w;
      go();
      setTimeout(() => {
        if (wait.current !== w) return;
        wait.current = null; // 바뀌지 않았으면 끌던 내용을 제자리로
        rest();
      }, WAIT_MS);
    };
    zone.addEventListener("touchstart", start, { passive: true });
    zone.addEventListener("touchmove", move, { passive: false }); // 가로로 잠그면 세로 스크롤을 막는다
    zone.addEventListener("touchend", end);
    zone.addEventListener("touchcancel", end);
    return () => {
      zone.removeEventListener("touchstart", start);
      zone.removeEventListener("touchmove", move);
      zone.removeEventListener("touchend", end);
      zone.removeEventListener("touchcancel", end);
      zone.style.touchAction = keep;
      zone.removeAttribute("data-swipe");
    };
  }, [swipe]);

  const named = label || rest["aria-labelledby"];
  return (
    <div
      ref={mergeRefs(ref, box)}
      {...rest}
      className={cx("ds-views", className)}
      style={style}
      role={named ? "tabpanel" : rest.role}
      aria-label={label}
    >
      <div ref={inner} className="ds-views__in">
        {children}
      </div>
      <Snap value={value} on={!reduce} at={inner} out={shot} />
    </div>
  );
}
