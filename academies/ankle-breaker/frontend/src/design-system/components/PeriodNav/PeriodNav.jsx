import { useEffect, useRef } from "react";
import { LuChevronLeft, LuChevronRight } from "react-icons/lu";
import { cx, mergeRefs } from "../../utils";
import { Button, IconButton } from "../Button/Button";
import { DatePicker } from "../DatePicker/DatePicker";
import {
  currentPeriod,
  currentWord,
  neighborOption,
  periodLabel,
  relativeLabel,
  stepValue,
} from "../DatePicker/period";

const UNIT = {
  day: "날",
  week: "주",
  month: "달",
  quarter: "분기",
  year: "해",
  "day-time": "날",
  range: "기간",
  "range-time": "기간",
};
/** 이름 칸 최소 폭을 잡는 가장 긴 글(올해 · 다른 해) — 넘길 때 화살표가 움직이지 않게 */
const SAMPLE = {
  day: ["12월 28일 (일)", "2026년 12월 28일 (일)"],
  week: ["11월 30일 – 12월 6일", "2026년 11월 30일 – 12월 6일"],
  month: ["2026년 12월", "2026년 12월"],
  quarter: ["2026년 4분기", "2026년 4분기"],
  year: ["2026년", "2026년"],
};

/** PeriodNav — 기간 넘기기([‹ 기간 ›] + 지금 기간으로 돌아가기) · props 는 d.ts */
export function PeriodNav({
  mode = "day",
  value,
  onChange,
  options,
  min,
  max,
  weekStart = "sun",
  label,
  size = "md",
  fullWidth = false,
  picker = true,
  relative = true,
  today = false,
  format,
  disabled = false,
  className,
  style,
  field, // DatePicker nav — 기간 이름 칸 자리에 입력 필드 · trigger 를 그림(공개 props 아님)
  arrow = { size: "sm" }, // DatePicker nav — 화살표 size · shape 를 칸에 맞춤(공개 props 아님)
  ref,
  ...rest
}) {
  const ws = weekStart === "mon" ? 1 : 0;
  const now = new Date();
  const cur = currentPeriod(mode, now, ws);
  const minD = min?.slice(0, 10),
    maxD = max?.slice(0, 10);
  // min · max 안 — 기간 값(range)은 처음 · 끝 날이 모두 안, 나머지는 기간이 조금이라도 걸치면
  const span = mode === "range" || mode === "range-time";
  const inside = (st) =>
    !!st &&
    !(span
      ? (minD && st.from < minD) || (maxD && st.to > maxD)
      : (minD && st.to < minD) || (maxD && st.from > maxD));
  /** dir 쪽으로 갈 값 — 목록이 있으면 목록 이웃, 없으면 한 단위(min · max 밖이면 null) */
  const target = (dir) => {
    if (options) return neighborOption(options, value, dir);
    const st = stepValue(mode, value, dir);
    return inside(st) ? st.v : null;
  };
  const reachable = (v) =>
    options ? options.includes(v) : inside(stepValue(mode, v, 0));
  const prev = disabled ? null : target(-1);
  const next = disabled ? null : target(1);
  const go = (v) => v != null && v !== value && onChange?.(v);

  // 누른 버튼이 꺼지거나(끝) 사라지면(지금 기간 버튼) 포커스를 이름 칸 또는 켜진 화살표로 — 포커스가 문서로 빠지지 않게
  const root = useRef(null);
  const moved = useRef(false);
  useEffect(() => {
    if (!moved.current) return;
    moved.current = false;
    const el = root.current,
      at = document.activeElement;
    if (
      !el ||
      (at && at !== document.body && !(el.contains(at) && at.disabled))
    )
      return;
    (
      el.querySelector("[aria-haspopup]:not(:disabled, [inert] *)") ??
      el.querySelector(
        ".ds-pnav__prev:not(:disabled), .ds-pnav__next:not(:disabled)",
      )
    )?.focus();
  }, [value]);
  const step = (dir) => {
    moved.current = true;
    go(dir < 0 ? prev : next);
  };
  // ← → — 묶음 안 어디에 포커스가 있어도 한 기간씩(팝업 달력은 문서의 다른 자리라 받지 않음)
  const onKeyDown = (e) => {
    rest.onKeyDown?.(e);
    if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey)
      return;
    if (!e.currentTarget.contains(e.target)) return;
    const dir = e.key === "ArrowLeft" ? -1 : e.key === "ArrowRight" ? 1 : 0;
    if (!dir) return;
    e.preventDefault();
    step(dir);
  };

  const sm = size === "sm";
  const showRel = relative && !sm && !field;
  // field 를 받으면 기간 이름을 셈하지 않는다(기간 값(range)은 이름 꼴이 없음)
  const main = field
    ? null
    : format
      ? format(value)
      : periodLabel(mode, value, now);
  const sample =
    field || format || fullWidth
      ? null
      : SAMPLE[mode][/^\d{4}년/.test(main) ? 1 : 0];
  const text = (
    <>
      {sample && (
        <span className="ds-pnav__sample" aria-hidden="true">
          {sample}
        </span>
      )}
      <span className="ds-pnav__main">{main}</span>
      {showRel && (
        <span className="ds-pnav__rel">
          {relativeLabel(mode, value, now, ws)}
        </span>
      )}
    </>
  );
  const unit = UNIT[mode];
  const lastOpt = options?.[options.length - 1];
  const pickMin = options?.length ? stepValue(mode, options[0], 0).from : min;
  const pickMax = options?.length ? stepValue(mode, lastOpt, 0).to : max;

  return (
    <div
      {...rest}
      ref={mergeRefs(ref, root)}
      role="group"
      aria-label={label}
      className={cx(
        "ds-pnav",
        `ds-pnav--${size}`,
        fullWidth && "ds-pnav--full",
        showRel && "has-rel",
        className,
      )}
      style={style}
      onKeyDown={onKeyDown}
    >
      <IconButton
        {...arrow}
        className="ds-pnav__prev"
        icon={LuChevronLeft}
        label={`이전 ${unit}`}
        disabled={prev == null}
        onClick={() => step(-1)}
      />
      {field ??
        (picker && !disabled ? (
          <DatePicker
            mode={mode}
            value={value}
            min={pickMin}
            max={pickMax}
            weekStart={weekStart}
            aria-label={label}
            onChange={(v) => {
              if (typeof v === "string" && v && reachable(v)) go(v);
            }}
            trigger={({ open, toggle, ref: anchor }) => (
              <button
                ref={anchor}
                type="button"
                className="ds-pnav__label is-pick"
                aria-haspopup="dialog"
                aria-expanded={open}
                aria-live="polite"
                onClick={toggle}
              >
                {text}
              </button>
            )}
          />
        ) : (
          <span
            className={cx("ds-pnav__label", disabled && "is-disabled")}
            aria-live="polite"
          >
            {text}
          </span>
        ))}
      <IconButton
        {...arrow}
        className="ds-pnav__next"
        icon={LuChevronRight}
        label={`다음 ${unit}`}
        disabled={next == null}
        onClick={() => step(1)}
      />
      {today && !disabled && value !== cur && reachable(cur) && (
        <Button
          className="ds-pnav__now"
          variant="outline"
          size="sm"
          onClick={() => {
            moved.current = true;
            go(cur);
          }}
        >
          {currentWord(mode)}
        </Button>
      )}
    </div>
  );
}
