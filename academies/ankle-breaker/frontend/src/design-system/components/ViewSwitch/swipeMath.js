/* ViewSwitch 판정 — 손짓 구역 · 방향 · 넘김 · 끄는 동안 자리 · 전환 방향 · 꼴별 전환 자리 · 높이 전환. 다른 모듈을 import 하지 않는다(check:logic 이 바로 읽음) */

/** 손짓 기준(폰) — 방향 잠금 6px · 60px 넘게 또는 0.5px/ms 로 튕기면 넘김 · 끄는 동안 0.5배(넘길 쪽이 없으면 0.15배) */
export const SWIPE = {
  lock: 6,
  go: 60,
  flick: 0.5,
  flickMin: 20,
  flickWindow: 100,
  follow: 0.5,
  rubber: 0.15,
  fadeTo: 900,
  fadeMax: 0.4,
};

/** 왼쪽 끝 비움 — iOS 는 왼쪽 40px 이 뒤로 쓸기 몫 · 안드로이드는 OS 가 화면 끝을 먼저 가져가 0 */
export const edgeOf = (ua = "") => (/Android/i.test(ua) ? 0 : 40);

/**
 * 손짓을 받는 구역 — 다른 ViewSwitch 안이면 그 안에서 가장 가까운 [data-swipe-area] 칸(없으면 제 박스) ·
 * 아니면 가장 가까운 area(페이지 본문 · 모달 · 시트 · 드로어 몸통) · 다른 ViewSwitch 가 이미 잡은 곳이면 제 박스.
 * 겹치면 손가락이 닿은 곳에서 가장 가까운 구역의 ViewSwitch 가 받는다(안쪽 구역이 바깥 구역 안에 있음)
 */
export function swipeZone(box, area) {
  const up = box.parentElement;
  const outer = up?.closest(".ds-views");
  const z = outer ? up.closest("[data-swipe-area]") : box.closest(area);
  return z && (!outer || outer.contains(z)) && !z.hasAttribute("data-swipe")
    ? z
    : box;
}

/** 떠 있는 패널 밑 — 맨 위 패널(문서 차례 마지막 scrim)이 있고 구역이 그 밖이면 true(받지 않음) · 패널 안의 구역은 받음 */
export function underLayer(scrims, zone) {
  const top = scrims[scrims.length - 1];
  return !!top && !top.contains(zone);
}

/** 방향 잠금 — 6px 전에는 null · 가로가 더 크면 "x" · 아니면 "y"(놓아 줌) */
export function lockAxis(dx, dy, lock = SWIPE.lock) {
  if (Math.max(Math.abs(dx), Math.abs(dy)) < lock) return null;
  return Math.abs(dx) > Math.abs(dy) ? "x" : "y";
}

/** 끄는 동안 자리 · 흐림 — 넘길 쪽이 없으면 조금만(고무줄) · 흐림은 그대로 */
export function dragOffset(dx, canPrev, canNext) {
  const can = dx < 0 ? canNext : canPrev;
  return {
    x: dx * (can ? SWIPE.follow : SWIPE.rubber),
    fade: can ? 1 - Math.min(SWIPE.fadeMax, Math.abs(dx) / SWIPE.fadeTo) : 1,
  };
}

/** 놓았을 때 — 1 다음 · -1 앞 · 0 제자리. 멀리(60 넘게) 끌었거나, 놓기 직전 0.1초 안에 같은 쪽으로 빠르게(0.5px/ms · 20 넘게) 튕겼을 때 */
export function swipeTurn({ dx, v = 0, sinceMove = 0, canPrev, canNext }) {
  const fast =
    sinceMove < SWIPE.flickWindow &&
    Math.abs(v) > SWIPE.flick &&
    Math.abs(dx) > SWIPE.flickMin &&
    Math.sign(v) === Math.sign(dx);
  if (Math.abs(dx) <= SWIPE.go && !fast) return 0;
  if (dx < 0) return canNext ? 1 : 0;
  return canPrev ? -1 : 0;
}

/** 밀어 넣기(push)에서 아래 보기가 밀리는 몫 — 폭의 30%(위 보기가 폭 전체를 덮는 동안 뒤로 · 시차) */
export const PUSH_BACK = 0.3;

/**
 * 꼴별 전환 — 나가는 그림(ghost) · 들어오는 내용(inner)의 처음 · 끝 [x, 흐림] · 위아래(z: 1 위 · -1 아래) · 바탕 덮음(cover) · 토큰
 * slide 붙어서 폭 전체 옆으로 · 흐림 그대로 | push 들어가기 = 새 보기가 폭 전체에서 덮고 나가는 보기는 30% 뒤로 옅어짐 ·
 * 돌아오기 = 위 보기가 오른쪽으로 빠지고 앞 보기가 30% 에서 나타남 | fade 제자리 — 나가는 그림이 옅어지고 반 늦게 새 내용이 나타남(late)
 * dir 1 다음 · -1 앞 · 0 방향 없음(fade) · g0 · o0 = 나가는 그림의 지금 자리 · 흐림(끄는 도중 · 앞 전환 도중의 값)
 * t 움직임 토큰 · h 높이 토큰(함께 끝나게)
 */
export function switchPlan(kind, dir, width, g0 = 0, o0 = 1) {
  const k = dir ? kind : "fade";
  const w = Math.round(width);
  if (k === "slide")
    return {
      kind: k,
      t: "sheet",
      h: "sheet",
      ghost: { from: [g0, o0], to: [-dir * w, o0], z: -1 },
      inner: { from: [g0 + dir * w, 1], to: [0, 1] },
    };
  if (k === "push") {
    const back = Math.round(w * PUSH_BACK);
    return dir > 0
      ? {
          kind: k,
          t: "sheet",
          h: "sheet",
          ghost: { from: [g0, o0], to: [-back, 0], z: -1 },
          inner: { from: [w, 1], to: [0, 1], cover: true },
        }
      : {
          kind: k,
          t: "sheet",
          h: "sheet",
          ghost: { from: [g0, o0], to: [w, o0], z: 1, cover: true },
          inner: { from: [-back, 0], to: [0, 1] },
        };
  }
  return {
    kind: "fade",
    t: "fast",
    h: "normal",
    ghost: { from: [g0, o0], to: [g0, 0], z: -1 },
    inner: { from: [0, 0], to: [0, 1], late: true },
  };
}

/** 깊이 → 방향(depth) — 깊어지면 1 · 얕아지면 -1 · 같거나 한쪽이라도 깊이가 없으면 0(옅게) */
export const depthDir = (from, to) =>
  from == null || to == null || from === to ? 0 : Math.sign(to - from);

/** was → now 방향 — order 가 있으면 그 차례(목록에 없으면 0) · 없으면 값 크기(숫자 · 글 — 날짜 글 2026-11-20 은 글 차례가 날짜 차례) */
export function dirOf(was, now, order) {
  if (was === undefined || was === now) return 0;
  if (order) {
    const a = order.indexOf(was),
      b = order.indexOf(now);
    return a < 0 || b < 0 || a === b ? 0 : b > a ? 1 : -1;
  }
  if (typeof was === "number" && typeof now === "number")
    return now > was ? 1 : -1;
  return String(now) > String(was) ? 1 : -1;
}

/** 높이 바뀜 꼴 — heightMotion 이 auto 면 놓인 곳으로: 아래 끝이 보이는 틀(카드 · 떠 있는 패널) 안이면 smooth(넘기며 같이) · 화면 · 페이지 본문이면 instant(바로) */
export const heightMode = (motion = "auto", framed = false) =>
  motion === "auto" ? (framed ? "smooth" : "instant") : motion;

/** 높이 전환 — 움직임 없음(동작 줄이기) · 1px 미만 차이 · 처음(from 모름)이면 null */
export function heightPlan(from, to, still) {
  if (still || from == null || to == null) return null;
  if (Math.abs(from - to) < 1) return null;
  return { from, to };
}
