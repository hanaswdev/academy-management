import { useRef } from "react";
import { useCover, useIsPhone, useKeyboard } from "../../hooks";
import { cx, mergeRefs } from "../../utils";

/** FloatDock · FloatButton — 떠 있는 바로 가기. 오른쪽 아래 · 버튼마다 따로 뜨는 알약 · 아래 줄이 있으면 그 위 · 키보드가 열리면 숨김. — props 는 d.ts */
export function FloatDock({
  children,
  className,
  style,
  ref: refProp,
  ...rest
}) {
  const ref = useRef(null),
    kb = useKeyboard(),
    phone = useIsPhone();
  useCover(
    ref,
    "dock",
    (el) =>
      kb || getComputedStyle(el).position !== "fixed" ? 0 : el.offsetHeight,
    [kb, phone],
  );
  return (
    <div
      {...rest}
      ref={mergeRefs(refProp, ref)}
      className={cx(
        "ds-dock",
        phone && "ds-dock--phone",
        kb > 0 && "is-kb",
        className,
      )}
      style={style}
    >
      {children}
    </div>
  );
}
export function FloatButton({
  icon: Icon,
  label,
  primary = false,
  show,
  className,
  ...rest
}) {
  const btn = (
    <button
      type="button"
      className={cx("ds-fab", primary && "ds-fab--primary", className)}
      tabIndex={show === false ? -1 : undefined}
      {...rest}
    >
      {Icon && <Icon size={20} aria-hidden="true" />}
      <span>{label}</span>
    </button>
  );
  return show === undefined ? (
    btn
  ) : (
    <span className={cx("ds-fab-slot", show && "is-on")} aria-hidden={!show}>
      <span>{btn}</span>
    </span>
  );
}
