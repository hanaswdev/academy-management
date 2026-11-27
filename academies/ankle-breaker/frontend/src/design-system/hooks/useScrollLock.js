import { useEffect } from "react";

// 겹친 잠금 수 — 첫 잠금이 원래 값을 저장하고 마지막 풀림만 되돌린다(먼저 연 패널이 먼저 닫혀도 잠금 · 되돌림이 엇갈리지 않음)
let locks = 0;
let saved = null;

/** 뒤 화면 스크롤 잠금 하나 더 — 첫 잠금일 때만 문서를 잠근다 */
export function lockScroll() {
  if (locks++ > 0) return;
  const b = document.body.style;
  const r = document.documentElement.style;
  saved = { pr: b.paddingRight, ro: r.overflow };
  // 바 폭 — 루트 박스 폭으로 잰다
  const bar = Math.round(
    window.innerWidth - document.documentElement.getBoundingClientRect().width,
  );
  // 루트만 잠근다 — body 에도 overflow 를 주면 body 가 따로 스크롤 칸(스크롤 0)이 되어 붙은 바(sticky)가 그 칸에 붙어 문서 맨 위 자리로 밀린다
  r.overflow = "hidden";
  if (bar > 0)
    b.paddingRight = `${(parseFloat(getComputedStyle(document.body).paddingRight) || 0) + bar}px`;
}

/** 잠금 하나 풀기 — 마지막 잠금이 풀릴 때만 원래 값으로 */
export function unlockScroll() {
  if (locks === 0 || --locks > 0) return;
  const b = document.body.style;
  const r = document.documentElement.style;
  b.paddingRight = saved.pr;
  r.overflow = saved.ro;
  saved = null;
}

/** 열려 있는 동안 뒤 화면 스크롤 막기 — 자리를 차지하는 문서 바가 있으면(핸들을 붙이지 않은 문서) 사라진 폭만큼 오른쪽을 채워 뒤 화면이 다시 배치되지 않게.
 * 마우스 기기의 DS 문서 핸들(html.ds-osb)는 겹쳐 뜨므로 채울 폭이 0 · 여러 패널이 겹쳐 잠가도 마지막 패널이 닫힐 때 한 번 풀린다 */
export function useScrollLock(on) {
  useEffect(() => {
    if (!on) return;
    lockScroll();
    return unlockScroll;
  }, [on]);
}
