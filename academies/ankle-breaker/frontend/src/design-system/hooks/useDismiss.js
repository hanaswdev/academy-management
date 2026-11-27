import { useEffect } from "react";
import { useEscape } from "./useShortcut";

/** 바깥 누름 · Esc 로 닫기 — 반환: 지금 맨 위에 뜬 것인지 */
export function useDismiss(open, refs, onClose) {
  // Esc 는 맨 위에 뜬 것 하나만 · 조합 중이면 양보(useEscape)
  const isTop = useEscape(open, () => onClose("esc"));
  useEffect(() => {
    if (!open) return;
    const down = (e) => {
      if (refs.every((r) => !r.current || !r.current.contains(e.target)))
        onClose("outside");
    };
    document.addEventListener("pointerdown", down, true);
    return () => document.removeEventListener("pointerdown", down, true);
  }, [open, onClose]); // eslint-disable-line
  return isTop;
}
