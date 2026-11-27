import { useEffect } from "react";

const FOCUSABLE =
  'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';

// 마지막 입력이 키보드인지 — 손가락 · 마우스로 열면 첫 버튼 대신 창에 포커스(링 없이)
let byKey = false;
// 마지막 누름이 손가락인지 — 글 칸에 포커스를 주면 화면 자판이 뜬다
let byTouch = false;
// 마지막으로 누른 포커스 가능 요소 — Safari 는 버튼을 눌러도 포커스를 주지 않아 activeElement 가 body 로 남는다
let pressed = null;
if (typeof document !== "undefined") {
  document.addEventListener("keydown", () => (byKey = true), true);
  document.addEventListener(
    "pointerdown",
    (e) => {
      byKey = false;
      byTouch = e.pointerType === "touch";
      pressed =
        e.target instanceof Element ? e.target.closest(FOCUSABLE) : null;
    },
    true,
  );
}

/** 마지막 입력이 키보드였는지 — 키보드로 연 팝업만 안으로 포커스를 옮길 때 */
export const lastInputWasKey = () => byKey;

/** 마지막 입력이 손가락 누름이었는지 — 누름으로 연 패널이 글 칸에 포커스를 주지 않을 때(화면 자판) */
export const lastInputWasTouch = () => !byKey && byTouch;

/** 닫거나 지운 뒤 포커스를 돌려줌 — 링은 키보드로 했을 때만(누름으로 했으면 포커스만 옮김) */
export const refocus = (el) =>
  el?.focus?.({ preventScroll: true, focusVisible: byKey });

/** 창을 연 요소 — 포커스된 요소, 포커스가 body 면 방금 누른 요소(닫을 때 포커스를 돌려줄 곳) */
export function openerElement() {
  const a = document.activeElement;
  if (a && a !== document.body) return a;
  return pressed?.isConnected ? pressed : a;
}

/** 창 안에서만 Tab 이 돌게 · 열 때 첫 요소(키보드) 또는 창, 닫으면 연 요소로 포커스 */
export function useFocusTrap(ref, open, { initial } = {}) {
  useEffect(() => {
    if (!open || !ref.current) return;
    const opener = openerElement();
    const el = ref.current;
    const first =
      (initial && el.querySelector(initial)) ||
      (byKey ? el.querySelector(FOCUSABLE) : null);
    if (!first && !el.hasAttribute("tabindex")) el.tabIndex = -1;
    (first ?? el).focus({ preventScroll: true });
    const key = (e) => {
      if (e.key !== "Tab") return;
      // Tab 이 실제로 가는 칸만 — 라디오 묶음은 고른 칸 하나(고른 칸이 없으면 모두)
      const f = [...el.querySelectorAll(FOCUSABLE)].filter(
        (x) =>
          x.offsetParent !== null &&
          !(
            x.type === "radio" &&
            !x.checked &&
            x.name &&
            el.querySelector(
              `input[type="radio"][name="${CSS.escape(x.name)}"]:checked`,
            )
          ),
      );
      if (!f.length) return;
      const i = f.indexOf(document.activeElement);
      if (e.shiftKey && i <= 0) {
        e.preventDefault();
        f[f.length - 1].focus();
      } else if (!e.shiftKey && i === f.length - 1) {
        e.preventDefault();
        f[0].focus();
      }
    };
    el.addEventListener("keydown", key);
    return () => {
      el.removeEventListener("keydown", key);
      opener?.focus?.({ preventScroll: true });
    };
  }, [open]); // eslint-disable-line
}
