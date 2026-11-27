import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { LuX } from "react-icons/lu";
import {
  openerElement,
  useEscape,
  useFocusTrap,
  useScrollFocus,
  useId,
  useIsPhone,
  usePresence,
  useScrollLock,
  scrimPress,
} from "../../hooks";
import { boxSize, cx, mergeRefs } from "../../utils";
import { BottomSheet } from "../BottomSheet/BottomSheet";
import { DirtyGuard } from "../Modal/DirtyGuard";
import { ScrollArea } from "../ScrollArea";

/** Drawer — 넓은 화면 오른쪽에서 밀려 나오는 패널 · 폰은 BottomSheet — props 는 d.ts */
export function Drawer({
  open,
  onClose,
  title,
  size = "md",
  width,
  footer,
  dirty = false,
  modal = true,
  grouped,
  children,
  className,
  style,
  ref: refProp,
  ...rest
}) {
  const phone = useIsPhone();
  const side = open && !phone;
  const ref = useRef(null),
    id = useId("drawer");
  const pres = usePresence(side, "normal");
  const [guard, setGuard] = useState(false);
  const close = (why) => (dirty ? setGuard(true) : onClose?.(why));
  useScrollLock(side && modal);
  useFocusTrap(ref, side && modal && !guard);
  // 스크림 없는 패널 — 열 때 패널로 포커스 · 닫으면 연 요소로(Tab 은 가두지 않음)
  useEffect(() => {
    if (!side || modal) return;
    const opener = openerElement();
    ref.current?.focus({ preventScroll: true });
    return () => opener?.focus?.({ preventScroll: true });
  }, [side, modal]);
  useEffect(() => {
    if (!open) setGuard(false);
  }, [open]);
  useEscape(side && !guard, () => close("esc"));
  const bodyRef = useRef(null);
  useScrollFocus(bodyRef, side && pres.mounted, `${id}-t`);

  if (phone)
    return (
      <BottomSheet
        {...rest}
        ref={refProp}
        open={open}
        onClose={onClose}
        title={title}
        dirty={dirty}
        footer={footer}
        height="full"
        grouped={grouped}
        className={className}
        style={style}
      >
        {children}
      </BottomSheet>
    );
  if (!pres.mounted) return null;
  const motion = [pres.closing && "is-closing", pres.entered && "is-in"];
  const box = boxSize({ width });
  const panel = (
    <div
      {...rest}
      ref={mergeRefs(refProp, ref)}
      className={cx(
        "ds-drawer",
        `ds-drawer--${size}`,
        !modal && "ds-drawer--float",
        box.className,
        ...motion,
        className,
      )}
      style={{ ...box.style, ...style }}
      data-grouped={grouped == null ? undefined : String(grouped)}
      role="dialog"
      aria-modal={modal || undefined}
      aria-labelledby={`${id}-t`}
      tabIndex={-1}
    >
      <div className="ds-drawer__head">
        <h2 id={`${id}-t`}>{title}</h2>
        <button
          type="button"
          className="ds-ib ds-ib--md"
          aria-label="닫기"
          onClick={() => close("x")}
        >
          <LuX size={20} />
        </button>
      </div>
      <ScrollArea
        className="ds-drawer__scroll"
        viewportRef={bodyRef}
        viewportClassName="ds-drawer__body"
      >
        {children}
      </ScrollArea>
      {footer && <div className="ds-drawer__foot">{footer}</div>}
    </div>
  );
  const dg = guard && (
    <DirtyGuard
      onStay={() => setGuard(false)}
      onLeave={() => {
        setGuard(false);
        onClose?.("discard");
      }}
    />
  );
  return createPortal(
    modal ? (
      <div
        className={cx("ds-scrim", "ds-scrim--end", ...motion)}
        {...scrimPress(() => open && close("scrim"))}
      >
        {panel}
        {dg}
      </div>
    ) : (
      <>
        {panel}
        {dg}
      </>
    ),
    document.body,
  );
}
