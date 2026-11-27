import { cloneElement, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useDismiss, useFloating, useId, usePresence } from "../../hooks";
import { boxSize, cx, mergeRefs } from "../../utils";
import { ScrollArea } from "../ScrollArea";

/** Popover — 버튼을 누르면 기준 옆에 뜨는 작은 패널(내용 자유). Esc · 바깥 누름으로 닫힘 — props 는 d.ts */
export function Popover({
  trigger,
  children,
  placement = "bottom",
  title,
  width,
  maxHeight,
  grouped,
  className,
  style,
  ref,
  ...rest
}) {
  const id = useId("po");
  const [shown, setOpen] = useState(false);
  const trg = useRef(null),
    pop = useRef(null);
  const popStyle = useFloating(trg, pop, shown, {
    matchWidth: false,
    maxHeight: typeof maxHeight === "number" ? maxHeight : 480,
    side: placement,
  });
  const pres = usePresence(shown, "fast");
  const box = boxSize({ width });
  const close = (focus) => {
    setOpen(false);
    if (focus) trg.current?.focus();
  };
  useDismiss(shown, [trg, pop], (why) => close(why === "esc"));
  return (
    <>
      {cloneElement(trigger, {
        ...rest,
        ref: mergeRefs(ref, trg),
        "aria-haspopup": "dialog",
        "aria-expanded": shown,
        "aria-controls": shown ? id : undefined,
        onClick: () => {
          if (shown) return close(true);
          setOpen(true);
          requestAnimationFrame(() => pop.current?.focus());
        },
      })}
      {pres.mounted &&
        createPortal(
          <div
            ref={pop}
            id={id}
            role="dialog"
            tabIndex={-1}
            aria-labelledby={title ? `${id}-t` : undefined}
            className={cx(
              "ds-pop ds-popover",
              pres.closing && "is-closing",
              pres.entered && "is-in",
              box.className,
              className,
            )}
            style={{
              ...popStyle,
              ...box.style,
              // 글 높이 상한은 자리 계산 상한과 함께(작은 쪽)
              ...(typeof maxHeight === "string" && {
                maxHeight: `min(${maxHeight}, ${popStyle.maxHeight ?? 480}px)`,
              }),
              ...style,
            }}
            data-grouped={grouped == null ? undefined : String(grouped)}
          >
            {title && (
              <b id={`${id}-t`} className="ds-popover__title">
                {title}
              </b>
            )}
            <ScrollArea
              className="ds-popover__scroll"
              viewportClassName="ds-popover__body"
            >
              {typeof children === "function"
                ? children({ close: () => close(true) })
                : children}
            </ScrollArea>
          </div>,
          document.body,
        )}
    </>
  );
}
