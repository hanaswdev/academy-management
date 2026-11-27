import { useRef, useState } from "react";
import { LuCircleAlert, LuMinus, LuPlus, LuSearch, LuX } from "react-icons/lu";
import { isComposing, useFieldVariant, useId } from "../../hooks";
import {
  boxSize,
  cx,
  nfc,
  formatTel,
  formatInt,
  formatDec,
  caretByDigits,
} from "../../utils";
import { fitNumber, stepNumber } from "./numberStep";

const FMT = {
  tel: formatTel,
  numeric: formatInt,
  decimal: formatDec,
};

/** TextField — props 는 d.ts */
export function TextField({
  shape = "corner",
  label,
  hint,
  error,
  variant: variantProp,
  filled = false,
  readOnly = false,
  size = "md",
  icon,
  iconPosition = "start",
  prefix,
  clearable,
  type: typeProp,
  enterKeyHint,
  required = false,
  disabled = false,
  inputMode = "text",
  limit,
  multiline = false,
  height,
  suffix,
  min,
  max,
  step,
  stepper = false,
  value,
  defaultValue,
  onChange,
  onValueChange,
  onBlur,
  className,
  style,
  ref,
  ...rest
}) {
  const id = useId("tf");
  // 찾기 꼴(type="search") — 앞 돋보기 · 지우기 버튼 · 키보드 「검색」 키가 기본(브라우저 기본 지우기 ×는 CSS 로 숨김)
  const search = typeProp === "search" && !multiline;
  const Icon = icon ?? (search ? LuSearch : undefined);
  const clear = clearable ?? search;
  const variant = useFieldVariant(variantProp);
  const [inner, setInner] = useState(defaultValue ?? "");
  const v = value ?? inner;
  // 지우기 · 글자 조합 끝 · 칸을 떠날 때 고친 값도 같은 onChange 로 알린다(값은 onValueChange)
  const set = (nv, e) => {
    if (value === undefined) setInner(nv);
    onValueChange?.(nv);
    onChange?.(e);
  };
  const showErr = !!error;
  const n = [...String(v)].length,
    over = limit != null && n > limit;
  const composing = useRef(false);
  // 숫자 칸 — 범위 · 칸은 칸을 벗어날 때 맞추고 ↑↓ · 증감 버튼은 한 칸씩
  const num =
    FMT[inputMode] &&
    inputMode !== "tel" &&
    (min != null || max != null || step != null || stepper);
  const range = { min, max, step };
  const numOf = (s) =>
    String(s).trim() === "" ? NaN : Number(String(s).replace(/,/g, ""));
  const textOf = (x) =>
    Number.isFinite(x) ? FMT[inputMode](String(x)) : String(v);
  const cur = num ? numOf(v) : NaN;
  const bump = (dir, e) => set(textOf(stepNumber(cur, dir, range)), e);

  const handle = (e) => {
    const el = e.target;
    let nv = el.value;
    const f = FMT[inputMode];
    if (f && !composing.current) {
      const nd = nv.slice(0, el.selectionStart ?? 0).replace(/\D/g, "").length;
      nv = f(nv);
      caretByDigits(el, nv, nd);
    }
    set(nv, e);
  };
  const keyDown = (e) => {
    if (isComposing(e)) return; // 글자 조합 중 키는 조합에 맡긴다
    if (num && (e.key === "ArrowUp" || e.key === "ArrowDown")) {
      e.preventDefault();
      if (!readOnly && !filled) bump(e.key === "ArrowUp" ? 1 : -1, e);
      return;
    }
    // 하이픈 · 쉼표 위에서 지우기 — 그 앞 숫자를 지움
    const fmt = FMT[inputMode];
    if (!fmt || e.key !== "Backspace") return;
    const el = e.currentTarget,
      a = el.selectionStart;
    if (
      a == null ||
      a !== el.selectionEnd ||
      a === 0 ||
      /\d/.test(el.value[a - 1])
    )
      return;
    e.preventDefault();
    const nd = el.value.slice(0, a).replace(/\D/g, "").length,
      d = el.value.replace(/\D/g, "");
    const nv = fmt(d.slice(0, nd - 1) + d.slice(nd));
    caretByDigits(el, nv, Math.max(0, nd - 1));
    set(nv, e);
  };
  const type =
    typeProp ??
    (inputMode === "email" ? "email" : inputMode === "tel" ? "tel" : "text");
  // textarea 도 같은 속성으로 그린다 — 타입은 input 속성 + rows 로 본다
  const Input = multiline ? "textarea" : "input";
  // 여러 줄 칸 높이(height) — 칸(테두리 박스)이 처음부터 그 높이 · 넘치는 내용은 칸 안 스크롤 · 한 줄 칸은 받지 않음
  const sized = multiline ? boxSize({ height }) : null;
  return (
    <div
      className={cx(
        "ds-field",
        `ds-field--${variant}`,
        `ds-field--${size}`,
        (filled || readOnly) && variant === "outline" && "is-filled",
        (showErr || over) && "is-error",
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
      <div
        className={cx(
          "ds-field__box",
          multiline && "ds-field__box--multi",
          sized?.className,
        )}
        style={sized?.className ? sized.style : undefined}
      >
        {Icon && iconPosition !== "end" && (
          <Icon className="ds-field__icon" size={16} aria-hidden="true" />
        )}
        {prefix && <span className="ds-field__prefix">{prefix}</span>}
        <Input
          id={id}
          className="ds-field__input"
          type={multiline ? undefined : type}
          rows={multiline ? 3 : undefined}
          inputMode={inputMode === "text" ? undefined : inputMode}
          enterKeyHint={enterKeyHint ?? (search ? "search" : undefined)}
          value={v}
          onChange={handle}
          onKeyDown={keyDown}
          readOnly={filled || readOnly}
          disabled={disabled}
          required={required}
          aria-invalid={showErr || over || undefined}
          role={num ? "spinbutton" : undefined}
          aria-valuemin={num ? min : undefined}
          aria-valuemax={num ? max : undefined}
          aria-valuenow={num && Number.isFinite(cur) ? cur : undefined}
          aria-describedby={
            hint || error || limit != null ? `${id}-h` : undefined
          }
          onCompositionStart={() => {
            composing.current = true;
          }}
          onCompositionEnd={(e) => {
            composing.current = false;
            const n = nfc(e.currentTarget.value);
            if (n !== e.currentTarget.value) set(n, e);
          }}
          onBlur={(e) => {
            const n = nfc(e.currentTarget.value).replace(
              inputMode === "decimal" ? /\.$/ : /$^/,
              "",
            );
            const fit =
              num && n.trim() !== "" ? textOf(fitNumber(numOf(n), range)) : n;
            if (fit !== e.currentTarget.value) set(fit, e);
            onBlur?.(e);
          }}
          ref={ref}
          {...rest}
        />
        {suffix && <span className="ds-field__suffix">{suffix}</span>}
        {num && stepper && (
          <span className="ds-field__steps">
            {[
              [-1, "줄이기", LuMinus, min],
              [1, "늘리기", LuPlus, max],
            ].map(([dir, name, I, edge]) => (
              <button
                key={dir}
                type="button"
                tabIndex={-1}
                className="ds-field__step"
                aria-label={name}
                onMouseDown={(e) => e.preventDefault()}
                disabled={
                  disabled ||
                  readOnly ||
                  filled ||
                  (edge != null && Number.isFinite(cur) && cur === edge)
                }
                onClick={(e) => bump(dir, e)}
              >
                <I size={16} aria-hidden="true" />
              </button>
            ))}
          </span>
        )}
        {Icon && iconPosition === "end" && (
          <Icon className="ds-field__icon" size={16} aria-hidden="true" />
        )}
        {clear && v && !filled && !readOnly && !disabled && (
          <button
            type="button"
            className="ds-field__clear"
            aria-label="지우기"
            // 누름은 포커스를 옮기지 않음(쓰던 칸은 그대로) · ✕ 가 포커스를 가졌으면(키보드 · 화면 읽기) 사라지는 ✕ 대신 칸으로
            onMouseDown={(e) => e.preventDefault()}
            onClick={(e) => {
              const had = document.activeElement === e.currentTarget;
              const input =
                e.currentTarget.parentElement?.querySelector(
                  ".ds-field__input",
                );
              set("", e);
              if (had) input?.focus();
            }}
          >
            <LuX size={14} />
          </button>
        )}
      </div>
      {limit != null ? (
        <div id={`${id}-h`} className="ds-field__foot">
          <p className="ds-field__hint" role={showErr ? "alert" : undefined}>
            {showErr ? (
              <>
                <LuCircleAlert size={14} aria-hidden="true" />
                {error}
              </>
            ) : (
              hint
            )}
          </p>
          <span className={cx("ds-field__count", over && "is-over")}>
            {n.toLocaleString()} / {limit.toLocaleString()}
          </span>
        </div>
      ) : (
        (showErr || hint) && (
          <p
            id={`${id}-h`}
            className="ds-field__hint"
            role={showErr ? "alert" : undefined}
          >
            {showErr ? (
              <>
                <LuCircleAlert size={14} aria-hidden="true" />
                {error}
              </>
            ) : (
              hint
            )}
          </p>
        )
      )}
    </div>
  );
}
