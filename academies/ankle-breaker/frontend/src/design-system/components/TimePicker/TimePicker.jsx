import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { LuClock } from "react-icons/lu";
import {
  useDismiss,
  useFieldVariant,
  useFloating,
  useId,
  useIsPhone,
  useKeyboardInset,
  lastInputWasKey,
  refocus,
  usePresence,
  useScrollLock,
  useShortcut,
  scrimPress,
} from "../../hooks";
import { cx, mergeRefs } from "../../utils";
import { FieldHint } from "../TextField/FieldHint";
import { minToTime, timeToMin } from "./TimeWheel";
import { TimePanel } from "./TimePanel";

/** TimePicker — 시각 칸. 휠은 칸에 맞춰 멈추는 드럼 · 고르는 창은 취소 · 확인. — props 는 d.ts */
export function TimePicker({
  shape = "corner",
  opener = "field",
  label,
  hint,
  error,
  required = false,
  value,
  onChange,
  minuteStep = 10,
  min,
  size = "md",
  placeholder = "시각 선택",
  disabled,
  className,
  style,
  id: idProp,
  name,
  variant,
  ref,
  ...rest
}) {
  const fieldVariant = useFieldVariant(variant);
  const gen = useId("tp");
  const id = idProp ?? gen,
    phone = useIsPhone();
  const [open, setOpen] = useState(false);
  const kbIn = useKeyboardInset();
  const [draft, setDraft] = useState(value);
  // 같은 값 — 휠에 친 숫자를 ⌘Enter 로 넣고 바로 확인할 때 확인이 막 넣은 값을 읽게
  const draftNow = useRef(value);
  const putDraft = (v) => {
    draftNow.current = v;
    setDraft(v);
  };
  const anchor = useRef(null),
    pop = useRef(null);
  const popStyle = useFloating(anchor, pop, open && !phone, {
    matchWidth: false,
    minWidth: 0,
    maxHeight: 9999,
  });
  useScrollLock(open && phone);
  // 확인 · 취소 · Esc 로 닫거나 포커스가 패널 안에 있었으면 여는 칸으로(DatePicker 와 같게 · Safari 는 버튼을 눌러도 포커스를 주지 않아 패널 안 여부로는 알 수 없다)
  const close = (why) => {
    const inside = pop.current?.contains(document.activeElement);
    setOpen(false);
    if (why === "esc" || why === "ok" || why === "cancel" || inside)
      refocus(anchor.current);
  };
  const isTop = useDismiss(open, [anchor, pop], close);
  const pres = usePresence(open, phone ? "normal" : "fast");
  const motion = cx(pres.closing && "is-closing", pres.entered && "is-in");
  const openIt = () => {
    putDraft(value || minToTime(Math.max(9 * 60, timeToMin(min) ?? 0)));
    setOpen(true);
  };
  const ok = () => {
    onChange?.(draftNow.current);
    close("ok");
  };
  useShortcut("mod+Enter", ok, { enabled: open, input: "accept", when: isTop });
  // 키보드로 열면 시 칸으로 — 패널은 body 끝에 붙어 Tab 으로는 닿지 않는다
  useEffect(() => {
    if (open && lastInputWasKey())
      pop.current
        ?.querySelector(".ds-wheel__col")
        ?.focus({ preventScroll: true });
  }, [open]);
  const body = (
    <TimePanel
      ref={pop}
      className={motion}
      style={phone ? undefined : popStyle}
      aria-label={label ?? "시각 선택"}
      phone={phone}
      title={phone && (label ?? "시각 선택")}
      value={draft}
      onChange={putDraft}
      minuteStep={minuteStep}
      min={min}
      shape={shape}
      okKeys="mod+Enter"
      onCancel={() => close("cancel")}
      onOk={ok}
    />
  );
  return (
    <div
      className={cx(
        "ds-field",
        `ds-field--${fieldVariant}`,
        opener !== "field" && `ds-field--opener-${opener}`,
        `ds-field--${size}`,
        error && "is-error",
        disabled && "is-disabled",
        className,
      )}
      style={style}
      data-shape={shape}
    >
      {label && (
        <label className="ds-field__label" htmlFor={id}>
          {label}
          {required && <em aria-hidden="true">*</em>}
        </label>
      )}
      <button
        {...rest}
        ref={mergeRefs(ref, anchor)}
        id={id}
        type="button"
        className="ds-field__box ds-dd"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-describedby={error || hint ? `${id}-h` : undefined}
        aria-invalid={!!error || undefined}
        disabled={disabled}
        onClick={() => (open ? setOpen(false) : openIt())}
      >
        <span className={cx("ds-dd__value", !value && "is-placeholder")}>
          {value || placeholder}
        </span>
        <LuClock className="ds-dd__chev" size={16} aria-hidden="true" />
      </button>
      {name && (
        <input
          type="hidden"
          name={name}
          value={value ?? ""}
          disabled={disabled}
        />
      )}
      <FieldHint id={`${id}-h`} hint={hint} error={error} />
      {pres.mounted &&
        createPortal(
          phone ? (
            <div
              className={cx(
                "ds-scrim ds-scrim--dialog",
                kbIn.className,
                motion,
              )}
              style={kbIn.style}
              {...scrimPress(() => open && setOpen(false))}
            >
              {body}
            </div>
          ) : (
            body
          ),
          document.body,
        )}
    </div>
  );
}
