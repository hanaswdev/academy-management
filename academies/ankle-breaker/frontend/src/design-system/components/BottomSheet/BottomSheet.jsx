import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { LuX } from "react-icons/lu";
import {
  useEscape,
  useFocusTrap,
  useScrollFocus,
  useShortcut,
  useId,
  useIsPhone,
  useKeyboardInset,
  usePresence,
  useScrollLock,
  scrimPress,
} from "../../hooks";
import { boxSize, cx, mergeRefs } from "../../utils";
import { DirtyGuard } from "../Modal/DirtyGuard";
import { ScrollArea } from "../ScrollArea";

const EDITABLE = "input, textarea, select, [contenteditable]";
const SWIPE_LOCK = 6, // 방향을 정하는 거리
  SWIPE_GO = 80, // 이만큼 넘게 내리면 닫힘
  SWIPE_FLING = 0.7; // px/ms — 이보다 빠르게 내리면 거리가 모자라도 닫힘

/** 손가락 아래에서 시트까지의 세로 스크롤 칸 — 가장 안쪽 칸 · 맨 위가 아닌 칸이 있는지 */
function scrollers(t, sheet) {
  let box = null,
    scrolled = false;
  for (let n = t; n && n !== sheet; n = n.parentElement) {
    if (
      n.scrollHeight <= n.clientHeight ||
      !/auto|scroll/.test(getComputedStyle(n).overflowY)
    )
      continue;
    box ??= n;
    if (n.scrollTop > 0) scrolled = true;
  }
  return { box, scrolled };
}

function useSheetSwipe(ref, on, closeRef) {
  useEffect(() => {
    const el = ref.current;
    if (!on || !el) return;
    let g = null; // 지금 손짓 — 시작점 · 스크롤 칸 · 끄는 중 · 내려간 거리 · 최근 100ms 움직임
    const finish = (at, stop = false) => {
      const d = g;
      g = null;
      if (!d?.on) return false;
      const [t0, y0] = d.trail[0],
        [t1, y1] = d.trail[d.trail.length - 1];
      const fast =
        d.dy > 16 &&
        at - t1 < 100 &&
        t1 > t0 &&
        (y1 - y0) / (t1 - t0) > SWIPE_FLING;
      el.style.transition = "";
      if (stop || (d.dy <= SWIPE_GO && !fast)) el.style.transform = "";
      else closeRef.current("drag"); // 닫을 때는 끈 자리에서 그대로 내려감
      return true;
    };
    const start = (e) => {
      if (g) finish(e.timeStamp, true);
      if (e.touches.length !== 1) return;
      const t = e.target,
        p = e.touches[0];
      if (t.closest(`${EDITABLE}, [data-hscroll]`)) return;
      const s = scrollers(t, el);
      const always = t === el || t.closest(".ds-sheet__grab, .ds-sheet__head");
      if (!always && (document.activeElement?.matches(EDITABLE) || s.scrolled))
        return;
      g = {
        x: p.clientX,
        y: p.clientY,
        box: s.box,
        on: false,
        dy: 0,
        trail: [[e.timeStamp, p.clientY]],
      };
    };
    const move = (e) => {
      const p = e.touches[0];
      if (!g || !p) return;
      const x = p.clientX - g.x,
        y = p.clientY - g.y;
      if (!g.on) {
        if (Math.max(Math.abs(x), Math.abs(y)) < SWIPE_LOCK) return;
        if (y <= 0 || Math.abs(x) > Math.abs(y)) {
          g = null; // 위 · 옆 — 놓아 준다
          return;
        }
        g.on = true;
        el.style.transition = "none";
      }
      g.dy = Math.max(0, y);
      el.style.transform = g.dy ? `translateY(${g.dy}px)` : "";
      if (y < 0 && g.box) g.box.scrollTop = -y; // 제자리보다 위로 — 남은 만큼 내용을 스크롤
      g.trail.push([e.timeStamp, p.clientY]);
      while (g.trail.length > 2 && e.timeStamp - g.trail[0][0] > 100)
        g.trail.shift();
      if (e.cancelable) e.preventDefault(); // 끄는 동안 내용 · 화면이 따라 스크롤되지 않게
    };
    const end = (e) => {
      if (finish(e.timeStamp) && e.cancelable) e.preventDefault(); // 끈 손짓은 누름으로 치지 않음
    };
    const cancel = (e) => finish(e.timeStamp, true);
    el.addEventListener("touchstart", start, { passive: true });
    el.addEventListener("touchmove", move, { passive: false });
    el.addEventListener("touchend", end, { passive: false });
    el.addEventListener("touchcancel", cancel);
    return () => {
      el.removeEventListener("touchstart", start);
      el.removeEventListener("touchmove", move);
      el.removeEventListener("touchend", end);
      el.removeEventListener("touchcancel", cancel);
      el.style.transition = "";
    };
  }, [ref, on, closeRef]);
}

/** BottomSheet — 640px 이상에서는 가운데 모달로. — props 는 d.ts */
export function BottomSheet({
  className,
  style,
  open,
  onClose,
  title,
  height = "fit",
  dirty = false,
  wide = false,
  width,
  children,
  footer,
  note,
  shortcut = true,
  grouped,
  ref: refProp,
  ...rest
}) {
  const phone = useIsPhone(); // 폰은 ✕ 없이 쓸어내리기 · 바깥 누름 · 뒤로로 닫음 — 화면 읽기에는 남김
  const ref = useRef(null),
    id = useId("sheet"),
    kb = useKeyboardInset();
  const pres = usePresence(open, "normal");
  const [guard, setGuard] = useState(false);
  const close = (why) => {
    if (dirty) {
      setGuard(true);
      if (ref.current) ref.current.style.transform = "";
    } else onClose?.(why);
  };
  useScrollLock(open);
  useFocusTrap(ref, open && !guard);
  useEffect(() => {
    if (!open) setGuard(false);
  }, [open]);
  const isTop = useEscape(open && !guard, () => close("esc"));
  const bodyRef = useRef(null);
  useScrollFocus(bodyRef, open && pres.mounted, `${id}-t`);
  // 주 버튼 — mod+Enter 로 아래 줄의 채운 버튼(primary · danger-solid)를 누른다(맨 위 시트 · 그 버튼이 켜져 있을 때만)
  const primary = () =>
    ref.current?.querySelector(
      ".ds-sheet__foot :is(.ds-btn--primary, .ds-btn--danger-solid):not(:disabled)",
    );
  useShortcut("mod+Enter", () => primary()?.click(), {
    enabled: open && !guard && shortcut && !!footer,
    input: "accept",
    when: () => isTop() && !!primary(),
  });
  const closeRef = useRef(close);
  closeRef.current = close;
  useSheetSwipe(ref, open && phone && pres.mounted, closeRef);
  if (!pres.mounted) return null;
  const motion = [pres.closing && "is-closing", pres.entered && "is-in"];
  // height — fit · full 이름 또는 고정 높이(숫자 px · 글 CSS 길이) · width — 640 이상 가운데 모달 폭(폰은 무시)
  const keyH = height === "fit" || height === "full";
  const box = boxSize({ width, height: keyH ? undefined : height });
  return createPortal(
    <div
      className={cx("ds-scrim", "ds-scrim--sheet", kb.className, ...motion)}
      style={kb.style}
      {...scrimPress(() => open && close("scrim"))}
    >
      <div
        {...rest}
        ref={mergeRefs(refProp, ref)}
        className={cx(
          "ds-sheet",
          `ds-sheet--${keyH ? height : "fit"}`,
          wide && "ds-sheet--wide",
          box.className,
          ...motion,
          className,
        )}
        style={{ ...box.style, ...style }}
        data-grouped={grouped == null ? undefined : String(grouped)}
        role="dialog"
        aria-modal="true"
        aria-labelledby={`${id}-t`}
      >
        <div className="ds-sheet__grab" aria-hidden="true">
          <i />
        </div>
        <div className="ds-sheet__head">
          <h2 id={`${id}-t`}>{title}</h2>
          <button
            type="button"
            className={cx("ds-ib ds-ib--md", phone && "ds-sr")}
            aria-label="닫기"
            onClick={() => close("x")}
          >
            <LuX size={20} />
          </button>
        </div>
        <ScrollArea
          className="ds-sheet__scroll"
          viewportRef={bodyRef}
          viewportClassName="ds-sheet__body"
        >
          {children}
        </ScrollArea>
        {(footer || note) && (
          <div className="ds-sheet__foot">
            {note != null && note !== false && (
              <span className="ds-sheet__note">{note}</span>
            )}
            {footer}
          </div>
        )}
      </div>
      {guard && (
        <DirtyGuard
          onStay={() => setGuard(false)}
          onLeave={() => {
            setGuard(false);
            onClose?.("discard");
          }}
        />
      )}
    </div>,
    document.body,
  );
}
