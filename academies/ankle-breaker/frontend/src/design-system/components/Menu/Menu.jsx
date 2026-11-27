import { cloneElement, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  isComposing,
  isTypeAheadKey,
  typeAhead,
  useDismiss,
  useFloating,
  useId,
  usePresence,
} from "../../hooks";
import { cx, mergeRefs } from "../../utils";
import { ScrollArea } from "../ScrollArea";

/** Menu — 버튼을 누르면 뜨는 행동 목록(⋯ 더 보기 등). ↑↓ · Home End · 글자 찾기로 옮기고 Enter 로 실행 · Esc · 바깥 누름으로 닫힘 — props 는 d.ts */
export function Menu({ trigger, items, className, style, ref, ...rest }) {
  const id = useId("mn");
  const [open, setOpen] = useState(false);
  const [act, setAct] = useState(-1);
  const trg = useRef(null),
    pop = useRef(null);
  const popStyle = useFloating(trg, pop, open, {
    matchWidth: false,
    minWidth: 160,
  });
  const pres = usePresence(open, "fast");
  const close = (focus = true) => {
    setOpen(false);
    if (focus) trg.current?.focus();
  };
  useDismiss(open, [trg, pop], (why) => close(why === "esc"));
  const enabled = items
    .map((x, i) => (x.disabled ? -1 : i))
    .filter((i) => i >= 0);
  const openIt = () => {
    setAct(enabled[0] ?? -1);
    setOpen(true);
    requestAnimationFrame(() => pop.current?.focus());
  };
  const run = (x) => {
    if (x.disabled) return;
    close();
    x.onClick?.();
  };
  const ta = useRef({ q: "", t: 0 });
  const key = (e) => {
    if (isComposing(e)) return;
    const k = enabled.indexOf(act);
    if (isTypeAheadKey(e)) {
      // 글자 찾기 — 0.5초 안에 이어 친 글자로 시작하는 항목
      e.preventDefault();
      clearTimeout(ta.current.t);
      ta.current.q += e.key;
      ta.current.t = setTimeout(() => (ta.current.q = ""), 500);
      const i = typeAhead(items, act, ta.current.q);
      if (i >= 0) setAct(i);
    } else if (e.key === "Home" || e.key === "End") {
      e.preventDefault();
      setAct(enabled[e.key === "Home" ? 0 : enabled.length - 1] ?? -1);
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      setAct(enabled[(k + 1) % enabled.length]);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setAct(enabled[(k - 1 + enabled.length) % enabled.length]);
    } else if (e.key === "Enter" && act >= 0) {
      e.preventDefault();
      run(items[act]);
    } else if (e.key === "Tab") close(false);
  };
  return (
    <>
      {cloneElement(trigger, {
        ...rest,
        ref: mergeRefs(ref, trg),
        "aria-haspopup": "menu",
        "aria-expanded": open,
        "aria-controls": open ? id : undefined,
        onClick: () => (open ? close() : openIt()),
      })}
      {pres.mounted &&
        createPortal(
          <div
            ref={pop}
            id={id}
            role="menu"
            tabIndex={-1}
            aria-activedescendant={act >= 0 ? `${id}-${act}` : undefined}
            className={cx(
              "ds-pop ds-menu",
              pres.closing && "is-closing",
              pres.entered && "is-in",
              className,
            )}
            style={{ ...popStyle, ...style }}
            onKeyDown={key}
          >
            <ScrollArea
              className="ds-pop__scroll"
              viewportClassName="ds-pop__list"
            >
              {items.map((x, i) => {
                const Icon = x.icon;
                return (
                  <div
                    key={i}
                    id={`${id}-${i}`}
                    role="menuitem"
                    aria-disabled={x.disabled || undefined}
                    className={cx(
                      "ds-opt",
                      i === act && "is-active",
                      x.danger && "ds-menu__danger",
                    )}
                    onPointerMove={() => !x.disabled && setAct(i)}
                    onClick={() => run(x)}
                  >
                    {Icon && <Icon size={16} aria-hidden="true" />}
                    <span className="ds-opt__text">
                      <span>{x.label}</span>
                    </span>
                  </div>
                );
              })}
            </ScrollArea>
          </div>,
          document.body,
        )}
    </>
  );
}
