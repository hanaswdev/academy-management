import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { LuCalendar, LuUndo2 } from "react-icons/lu";
import {
  ariaShortcut,
  lastInputWasKey,
  refocus,
  useDismiss,
  useFieldVariant,
  useFloating,
  useId,
  useIsPhone,
  useKeyboardInset,
  usePresence,
  useScrollLock,
  useShortcut,
  scrimPress,
} from "../../hooks";
import { cx, fromISO, toISO, WEEK, mergeRefs } from "../../utils";
import { Button } from "../Button/Button";
import { PeriodNav } from "../PeriodNav/PeriodNav";
import { FieldHint } from "../TextField/FieldHint";
import { Calendar, addDays, isPeriod, isRange } from "./Calendar";

const dot = (iso) => (iso ? iso.replace(/-/g, ".") : "");

/** nav — 칸 폭을 잡는 가장 긴 글 */
const NAV = {
  day: "2026.12.28 (일)",
  "day-time": "2026.12.28 (일) 23:50",
  week: "2026.12.28 – 01.03",
  month: "2026년 12월",
  quarter: "2026년 4분기",
  year: "2026년",
  range: "2026.12.28 (일) – 2027.01.03",
  "range-time": "2026.12.28 (일) 23:50 – 2027.01.03 (일) 23:50",
};
/** 폼에 실을 값 — 한 날짜는 하나, 기간은 시작 · 끝 둘(시각이 있으면 「날짜 시각」) */
const formValues = (v) => {
  if (!v) return [""];
  if (typeof v === "string") return [v];
  const at = (d, t) => (d && t ? `${d} ${t}` : (d ?? ""));
  return [at(v.start, v.startTime), at(v.end, v.endTime)];
};

/** DatePicker — props 는 d.ts */
export function DatePicker({
  shape = "corner",
  opener = "field",
  label,
  hint,
  error,
  required = false,
  className,
  style,
  mode = "day",
  value,
  onChange,
  holidays,
  onViewChange,
  min,
  max,
  size = "md",
  placeholder,
  disabled,
  minuteStep = 10,
  weekStart = "sun",
  weekendColor = true,
  presets,
  layout = "grid",
  trigger,
  nav = false,
  needConfirm,
  id: idProp,
  name,
  variant,
  ref,
  ...rest
}) {
  const fieldVariant = useFieldVariant(variant);
  const gen = useId("dp");
  const id = idProp ?? gen,
    phone = useIsPhone();
  const [open, setOpen] = useState(false);
  // 확인으로 닫는 꼴 — 기간 · 시각이 든 mode 는 기본, needConfirm 이면 값 하나 mode 도. 고르는 동안은 초안(draft)만 바뀌고 「확인」에서 값을 낸다(취소 · Esc · 바깥 누름은 고르기 전 값 그대로)
  const confirm = needConfirm ?? (isRange(mode) || /time/.test(mode));
  const [draft, setDraft] = useState(value);
  // 같은 값 — 시각 칸 · 휠에 친 숫자를 ⌘Enter 로 넣고 바로 확인할 때 확인이 막 넣은 값을 읽게
  const draftNow = useRef(value);
  const putDraft = (v) => {
    draftNow.current = v;
    setDraft(v);
  };
  // PC 패널 시각 다이얼을 연 줄('s' · 'e') — 뜬 동안 패널의 바깥 누름 · Esc 는 다이얼이 먼저 받는다(달력은 그대로)
  const [dial, setDial] = useState(null);
  const toggle = () => {
    if (!open) {
      putDraft(value);
      setDial(null);
    }
    setOpen((o) => !o);
  };
  // 확인 · 취소 · Esc 로 닫거나 포커스가 패널 안에 있을 때 닫히면 연 칸 · 버튼으로 포커스를 돌린다(Safari 는 눌러도 포커스를 주지 않음 · 링은 키보드로 닫았을 때만) · 마우스로 고른 뒤 닫힘은 trigger 꼴만 돌린다
  const close = (why) => {
    setOpen(false);
    const inside = pop.current?.contains(document.activeElement);
    if (
      why === "esc" ||
      why === "ok" ||
      why === "cancel" ||
      inside ||
      (trigger && why === "done")
    )
      refocus(anchor.current);
  };
  const kbIn = useKeyboardInset();
  const anchor = useRef(null),
    pop = useRef(null);
  const popStyle = useFloating(anchor, pop, open && !phone, {
    matchWidth: false,
    minWidth: 0,
    maxHeight: 9999,
  });
  useScrollLock(open && phone);
  const dialOn = !phone && !!dial; // 폰 창에는 다이얼이 없음 — 뜬 채 폭이 좁아져도 패널이 Esc · 바깥 누름을 받게
  const isTop = useDismiss(open && !dialOn, [anchor, pop], close);
  const draftRv = typeof draft === "object" ? draft : undefined;
  // 기간은 끝 날까지 골라야 확인(둘 다 비우면 지운 값으로 확인)
  const okOff = isRange(mode) && !!draftRv?.start && !draftRv?.end;
  const ok = () => {
    if (okOff) return;
    onChange?.(draftNow.current);
    close("ok");
  };
  // 다이얼이 떠 있어도 ⌘Enter 는 한 번에 전체 확인
  useShortcut("mod+Enter", ok, {
    enabled: open && confirm,
    input: "accept",
    when: () => isTop() || dialOn,
  });
  // 달력의 Tab 칸(고른 날 · 오늘 · 보던 달의 날 → 해 · 달 칸 → 첫 버튼)으로 — 패널은 body 끝에 붙어 Tab 으로는 닿지 않는다
  const focusCal = () =>
    refocus(
      [
        '[data-day][tabindex="0"]',
        '.ds-cal__cell[aria-pressed="true"]',
        "button:not([disabled])",
      ]
        .map((q) => pop.current?.querySelector(q))
        .find(Boolean),
    );
  // 키보드로 열면 달력으로
  useEffect(() => {
    if (!open || !lastInputWasKey()) return;
    const t = requestAnimationFrame(focusCal);
    return () => cancelAnimationFrame(t);
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  const pres = usePresence(open, phone ? "normal" : "fast");
  const motion = cx(pres.closing && "is-closing", pres.entered && "is-in");
  const rng = isRange(mode);
  const rv = typeof value === "object" ? value : undefined, // 기간 값
    sv = typeof value === "string" ? value : undefined; // 나머지 값
  const start = rng ? rv?.start : mode === "day-time" ? sv?.slice(0, 10) : sv;
  const ph =
    placeholder ??
    {
      week: "주 선택",
      month: "달 선택",
      quarter: "분기 선택",
      year: "연도 선택",
      "day-time": "날짜 · 시각 선택",
      range: "시작일 – 종료일",
      "range-time": "시작일 – 종료일",
    }[mode] ??
    "날짜 선택";
  const yd = (e) =>
    e.slice(0, 4) === start?.slice(0, 4) ? dot(e).slice(5) : dot(e); // 끝 날 — 같은 해면 해를 뺌
  const wd = (iso) => WEEK[fromISO(iso).getDay()];
  const text = !start
    ? ""
    : mode === "year"
      ? `${start}년`
      : mode === "quarter"
        ? `${start.slice(0, 4)}년 ${start.slice(-1)}분기`
        : mode === "month"
          ? `${start.slice(0, 4)}년 ${+start.slice(5, 7)}월`
          : mode === "week"
            ? `${dot(start)} – ${dot(toISO(addDays(fromISO(start), 6))).slice(5)}`
            : mode === "range-time" && rv?.end // 여러 날이면 「시작 날 시각 – 끝 날 시각」 · 같은 날이면 「날 시각–시각」
              ? rv.end === start
                ? `${dot(start)} (${wd(start)}) ${rv.startTime ?? "09:00"}–${rv.endTime ?? "18:00"}`
                : `${dot(start)} (${wd(start)}) ${rv.startTime ?? "09:00"} – ${yd(rv.end)} (${wd(rv.end)}) ${rv.endTime ?? "18:00"}`
              : `${dot(start)} (${wd(start)})${rng && rv?.end ? ` – ${yd(rv.end)}` : ""}${mode === "day-time" ? ` ${sv?.slice(11, 16)}` : ""}`;

  // 지우기 — 버튼 줄 왼쪽 끝(ghost) · 값이 없으면 꺼짐 · 꺼지며 잃는 포커스는 달력 날 칸으로(누른 버튼이 포커스를 가졌을 때 · 링은 키보드일 때만)
  const draftEmpty = isRange(mode) ? !draftRv?.start && !draftRv?.end : !draft;
  const clearDraft = (e) => {
    const had = document.activeElement === e.currentTarget;
    putDraft(isRange(mode) ? { ...draftRv, start: "", end: "" } : "");
    if (had) requestAnimationFrame(focusCal);
  };
  const btnSize = phone ? "md" : "sm";
  const foot = confirm && (
    <div className="ds-time__foot ds-cal__foot">
      <Button
        variant="ghost"
        size={btnSize}
        shape={shape}
        icon={LuUndo2}
        className="ds-cal__foot-clear"
        disabled={draftEmpty}
        onClick={clearDraft}
      >
        지우기
      </Button>
      <Button
        variant="outline"
        size={btnSize}
        shape={shape}
        onClick={() => close("cancel")}
      >
        취소
      </Button>
      <Button
        size={btnSize}
        shape={shape}
        disabled={okOff}
        aria-keyshortcuts={ariaShortcut("mod+Enter")}
        onClick={ok}
      >
        확인
      </Button>
    </div>
  );
  const cal = (
    <Calendar
      mode={mode}
      value={confirm ? draft : value}
      onChange={confirm ? putDraft : onChange}
      holidays={holidays}
      onViewChange={onViewChange}
      min={min}
      max={max}
      minuteStep={minuteStep}
      weekStart={weekStart}
      weekendColor={weekendColor}
      presets={presets}
      layout={layout}
      label={label}
      footClear={confirm}
      dial={phone ? undefined : { side: open && dial, set: setDial, shape }}
      onDone={confirm ? undefined : () => close("done")}
    />
  );
  const popEl =
    pres.mounted &&
    createPortal(
      phone ? (
        <div
          className={cx("ds-scrim ds-scrim--dialog", kbIn.className, motion)}
          style={kbIn.style}
          {...scrimPress(() => open && setOpen(false))}
        >
          <div
            ref={pop}
            className={cx(
              "ds-pop ds-pop--dialog ds-pop--cal",
              isPeriod(mode) && "ds-pop--period",
              motion,
            )}
            role="dialog"
            aria-label={label ?? ph}
          >
            {cal}
            {foot}
          </div>
        </div>
      ) : (
        <div
          ref={pop}
          className={cx(
            "ds-pop ds-pop--cal",
            isPeriod(mode) && "ds-pop--period",
            motion,
          )}
          style={popStyle}
          role="dialog"
          aria-label={label ?? ph}
        >
          {cal}
          {foot}
        </div>
      ),
      document.body,
    );
  // nav — [‹ 칸 ›] 은 PeriodNav 가 그린다(화살표 · min · max 끝 · ← → 키 · 끝에서 포커스) · 화살표는 칸의 size · shape
  const withNav = (el) => (
    <PeriodNav
      mode={mode}
      value={value}
      onChange={onChange}
      min={min}
      max={max}
      label={typeof label === "string" ? label : rest["aria-label"]}
      disabled={disabled}
      arrow={{ size, shape }}
      field={el}
    />
  );
  if (trigger) {
    const el = trigger({
      open,
      text,
      toggle,
      ref: mergeRefs(ref, anchor),
    });
    return (
      <>
        {nav
          ? withNav(
              // trigger 자리 — 같은 trigger 를 가장 긴 글로 한 번 더 숨겨 그려 최소 폭을 잡음(쓰는 쪽 여백 · 글자 그대로)
              <span className="ds-dp-nav__slot">
                <span className="ds-dd__sample" aria-hidden="true" inert>
                  {trigger({
                    open: false,
                    text: NAV[mode],
                    toggle: () => {},
                    ref: null,
                  })}
                </span>
                {el}
              </span>,
            )
          : el}
        {popEl}
      </>
    );
  }
  const box = (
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
      onClick={toggle}
    >
      <span className={cx("ds-dd__value", !text && "is-placeholder")}>
        {nav && (
          <span className="ds-dd__sample" aria-hidden="true">
            {NAV[mode]}
          </span>
        )}
        <span>{text || ph}</span>
      </span>
      <LuCalendar className="ds-dd__chev" size={16} aria-hidden="true" />
    </button>
  );
  return (
    <div
      className={cx(
        "ds-field",
        `ds-field--${fieldVariant}`,
        nav && "ds-field--nav",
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
      {nav ? withNav(box) : box}
      {name &&
        formValues(value).map((v, i) => (
          <input
            key={i}
            type="hidden"
            name={name}
            value={v}
            disabled={disabled}
          />
        ))}
      <FieldHint id={`${id}-h`} hint={hint} error={error} />
      {popEl}
    </div>
  );
}
