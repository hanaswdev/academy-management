/* 움직임 길이 · 끝 — 길이는 계산된 CSS(--transition-* 토큰 · 덮어쓴 값 · 동작 줄이기 1ms)에서 읽는다(펼침은 그 길이에서 내용 높이만큼 늘림). 다른 모듈을 import 하지 않는다(check:logic 이 바로 읽음) */

/** 끝 이벤트를 놓쳤을 때 기다리는 여유(ms) */
export const MOTION_GRACE = 50;

/** CSS 시간 한 개("150ms" · "0.25s") → ms · 시간이 아니면 0 */
const msOf = (t) => {
  const m = /(-?[\d.]+)(ms|s)\b/.exec(String(t));
  if (!m) return 0;
  const v = parseFloat(m[1]);
  return m[2] === "s" ? v * 1000 : v;
};

/** 계산된 길이 목록("0.15s, 0.3s") → [150, 300] */
export const timesOf = (list = "") => String(list).split(",").map(msOf);

/** 가장 긴 움직임(ms) — 속성마다 길이 + 지연(지연 목록이 짧으면 되풀이 · CSS 규칙과 같음) */
export function longestMs(durations, delays) {
  const d = timesOf(durations),
    l = timesOf(delays);
  return Math.max(0, ...d.map((x, i) => x + (l[i % l.length] || 0)));
}

/** 토큰 값("150ms cubic-bezier(0.4, 0, 0.2, 1)") → 첫 시간 값 ms */
export const tokenTimeMs = (value) => msOf(value);

/** 놓쳤을 때 기다릴 시간 — 움직임이 없거나 동작 줄이기(1ms 이하)면 0(바로 끝) */
export const safeWait = (ms) => (ms <= 1 ? 0 : ms + MOTION_GRACE);

/** 토큰 길이(ms) — el 에서 계산된 --transition-<name>(서비스가 덮은 값을 따름) · 동작 줄이기는 부르는 쪽이 0 으로 */
export function tokenMs(name, el) {
  const at = el || globalThis.document?.documentElement;
  if (!at) return 0;
  return tokenTimeMs(
    globalThis.getComputedStyle(at).getPropertyValue(`--transition-${name}`),
  );
}

/** 펼침 · 접힘 시간(ms) — 내용 높이 240 까지는 base(토큰 fold), 더 길면 1px 마다 0.4ms 늘려 500 에서 멈춤(긴 내용이 한 프레임에 크게 뛰지 않게) */
export const foldMs = (h, base) =>
  Math.round(Math.min(Math.max(base, 500), base + Math.max(0, h - 240) * 0.4));

/** 요소에서 계산된 움직임의 놓침 대기(ms) — type "transition" · "animation" */
export function motionWait(el, type = "transition") {
  if (!el) return 0;
  const cs = globalThis.getComputedStyle(el);
  return safeWait(
    type === "animation"
      ? longestMs(cs.animationDuration, cs.animationDelay)
      : longestMs(cs.transitionDuration, cs.transitionDelay),
  );
}

/**
 * 움직임이 끝나면 done 한 번 — transitionend · animationend 로 받고, 놓치면 계산된 길이 + 여유 뒤에
 * 길이가 없으면(동작 줄이기 · 움직임 없음) 바로 부른다. 돌려준 함수는 done 없이 기다림만 거둔다.
 * of — 길이를 읽을 요소(기본 el · 움직이는 것이 자식일 때) · match — 받을 이벤트(기본 el 자신의 것)
 */
export function afterMotion(el, done, { type = "transition", of, match } = {}) {
  const wait = motionWait(of || el, type);
  if (!el || !wait) {
    done();
    return () => {};
  }
  const ev = type === "animation" ? "animationend" : "transitionend";
  let t;
  const stop = () => {
    clearTimeout(t);
    el.removeEventListener(ev, on);
  };
  const finish = () => {
    stop();
    done();
  };
  const on = (e) => (match ? match(e) : e.target === el) && finish();
  el.addEventListener(ev, on);
  t = setTimeout(finish, wait);
  return stop;
}
