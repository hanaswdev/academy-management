import { useEffect, useRef } from "react";
import { isComposing, shouldHandle } from "./keys";

/**
 * 단축키 — 문서에서 받는다. 키는 event.code · 보조키는 mod(Mac ⌘ · 그 밖 Ctrl) · 조합 중이면 받지 않음
 * spec: "mod+KeyB" · ["mod+KeyK", "Slash"] · input: "yield"(입력 필드 안이면 양보) · "editable"(contenteditable 에서만 양보) · "accept"(입력 필드 안에서도 받음)
 * when: 누른 순간 받을지(거짓이면 막지 않고 넘김) · 다른 컴포넌트가 이미 막은 키(defaultPrevented)는 받지 않는다
 */
export function useShortcut(
  spec,
  handler,
  { enabled = true, input = "yield", when } = {},
) {
  const h = useRef(handler);
  h.current = handler;
  const w = useRef(when);
  w.current = when;
  const specs = [].concat(spec).join(",");
  useEffect(() => {
    if (!enabled || typeof document === "undefined") return;
    const list = specs.split(",");
    const k = (e) => {
      if (e.defaultPrevented) return;
      if (!list.some((s) => shouldHandle(e, s, { input }))) return;
      if (w.current && !w.current(e)) return;
      e.preventDefault();
      h.current(e);
    };
    document.addEventListener("keydown", k);
    return () => document.removeEventListener("keydown", k);
  }, [enabled, specs, input]);
}

// 뜬 것(팝업 · 모달 · 시트 · 드로어 · 팝오버) 층 — 나중에 연 것이 위 · Esc 는 맨 위 하나만 닫는다
const layers = [];
let bound = false;
const onEscape = (e) => {
  if ((e.code || e.key) !== "Escape" || isComposing(e)) return;
  const top = layers[layers.length - 1];
  if (!top) return;
  e.stopPropagation();
  top.current(e);
};

/** Esc 로 닫기 — 열려 있는 동안 층에 올리고, 조합 중이면 조합 취소에 양보한다. 반환: 지금 맨 위인지 */
export function useEscape(active, handler) {
  const h = useRef(handler);
  h.current = handler;
  useEffect(() => {
    if (!active || typeof document === "undefined") return;
    if (!bound) {
      document.addEventListener("keydown", onEscape);
      bound = true;
    }
    const me = h;
    layers.push(me);
    return () => {
      const i = layers.lastIndexOf(me);
      if (i >= 0) layers.splice(i, 1);
    };
  }, [active]);
  return () => layers[layers.length - 1] === h;
}
