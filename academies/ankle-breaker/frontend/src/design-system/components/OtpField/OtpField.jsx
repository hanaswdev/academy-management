import { useRef, useState } from "react";
import { isComposing, useId } from "../../hooks";
import { cx, setRef } from "../../utils";
import { FieldHint } from "../TextField/FieldHint";

/** OtpField — 인증 번호 입력. 칸마다 숫자 하나 · 적으면 다음 빈칸 · 가운데 칸만 지우고 고칠 수 있음 · 붙여 넣으면 나눠 채움 · 문자로 온 번호 자동 채움(one-time-code) — props 는 d.ts */
export function OtpField({
  length = 6,
  variant = "outline",
  value = "",
  onChange,
  label,
  hint,
  error,
  disabled = false,
  className,
  style,
  id: idProp,
  name,
  ref,
  ...rest
}) {
  const gen = useId("otp");
  const id = idProp ?? gen;
  const refs = useRef([]);
  // 칸 자리는 안에서 기억한다(가운데 빈칸 유지) — value 는 채워진 숫자만 이은 글이라, 안쪽 숫자를 이은 것과 다르면(밖에서 바꿈 · 비움) 앞에서부터 다시 채운다
  const fill = (v) => Array.from({ length }, (_, i) => v[i] ?? "");
  const [slots, setSlots] = useState(() => fill(value));
  const digits =
    slots.length === length && slots.join("") === value ? slots : fill(value);
  const emit = (next) => {
    setSlots(next);
    onChange?.(next.join(""));
  };
  // start 부터 덮어 채움 · 자릿수만큼 다 붙여 넣으면 첫 칸부터 → 빈칸에 적었으면 다음 빈칸(없으면 다음 칸) · 찬 칸을 덮어썼으면 다음 칸으로
  const put = (start, text) => {
    const clean = text.replace(/\D/g, "");
    if (!clean) return;
    const from = clean.length >= length ? 0 : start;
    const next = digits.slice();
    [...clean].slice(0, length - from).forEach((d, k) => (next[from + k] = d));
    emit(next);
    const end = Math.min(from + clean.length, length);
    const gap = digits[from]
      ? -1 // 찬 칸을 덮어쓰면 바로 다음 칸
      : next.findIndex((d, k) => k >= end && !d);
    refs.current[gap >= 0 ? gap : Math.min(end, length - 1)]?.focus();
  };
  const clear = (i) => {
    const next = digits.slice();
    next[i] = "";
    emit(next);
  };
  return (
    <div
      className={cx(
        "ds-field",
        "ds-otp",
        `ds-field--${variant}`,
        error && "is-error",
        disabled && "is-disabled",
        className,
      )}
      style={style}
    >
      {label && (
        <span className="ds-field__label" id={`${id}-l`}>
          {label}
        </span>
      )}
      <div
        id={idProp}
        className="ds-otp__boxes"
        role="group"
        aria-labelledby={label ? `${id}-l` : undefined}
      >
        {digits.map((d, i) => (
          <input
            {...(i === 0 ? rest : undefined)}
            key={i}
            ref={(el) => {
              refs.current[i] = el;
              if (i === 0) setRef(ref, el);
            }}
            className="ds-field__box ds-otp__box"
            inputMode="numeric"
            autoComplete={i === 0 ? "one-time-code" : "off"}
            aria-label={`${i + 1}번째 자리`}
            maxLength={i === 0 ? length : 2}
            value={d}
            disabled={disabled}
            aria-invalid={!!error || undefined}
            onChange={(e) => {
              const v = e.target.value;
              if (!v) clear(i);
              // 칸의 고름이 풀린 채 적으면(WebKit 은 마우스를 놓을 때 고름을 푼다) 있던 숫자 옆에 붙는다 — 커서 앞 새 글자로 그 칸을 바꾼다
              else if (d && v.length === d.length + 1)
                put(i, v[e.target.selectionStart - 1] ?? v.slice(-1));
              else put(i, v);
            }}
            onKeyDown={(e) => {
              // 숫자 · 지우기 · 이동은 기본 동작(커서 자리 · 고름)에 맡기지 않는다 — 같은 숫자를 다시 적어도 다음 칸으로
              if (isComposing(e)) return;
              const mod = e.metaKey || e.ctrlKey || e.altKey;
              if (/^\d$/.test(e.key) && !mod) {
                e.preventDefault();
                put(i, e.key);
              }
              if (e.key === "Backspace") {
                e.preventDefault();
                if (d) clear(i);
                else if (i > 0) {
                  clear(i - 1);
                  refs.current[i - 1]?.focus();
                }
              }
              if (e.key === "Delete") {
                e.preventDefault();
                clear(i);
              }
              if (e.key === "ArrowLeft" && i > 0) {
                e.preventDefault();
                refs.current[i - 1]?.focus();
              }
              if (e.key === "ArrowRight" && i < length - 1) {
                e.preventDefault();
                refs.current[i + 1]?.focus();
              }
            }}
            onPaste={(e) => {
              e.preventDefault();
              put(i, e.clipboardData.getData("text"));
            }}
            onFocus={(e) => e.target.select()}
          />
        ))}
        {name && (
          <input type="hidden" name={name} value={value} disabled={disabled} />
        )}
      </div>
      <FieldHint hint={hint} error={error} />
    </div>
  );
}
