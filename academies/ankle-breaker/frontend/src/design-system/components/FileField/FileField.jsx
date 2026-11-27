import { useEffect, useRef, useState } from "react";
import { LuCircleAlert, LuPaperclip, LuUpload, LuX } from "react-icons/lu";
import { useId } from "../../hooks";
import { boxSize, cx, mergeRefs, nfc } from "../../utils";
import { fileHint } from "./fileHint";

/** FileField — 파일 칸. TextField 와 같은 이름 · 도움말 · 오류 모양 · 누르면 OS 파일 고르기 · 넓은 화면은 끌어 놓기 · 고른 파일 이름(여럿이면 「이름 외 n」) · ✕ 로 비움 — props 는 d.ts */
export function FileField({
  label,
  hint,
  error,
  value = [],
  onChange,
  accept,
  multiple = false,
  placeholder,
  title,
  height,
  variant = "field",
  size = "md",
  required = false,
  disabled = false,
  className,
  style,
  id: idProp,
  ref,
  ...rest
}) {
  const drop = variant === "drop";
  // 놓는 칸 높이(drop · height) — 칸이 그 높이에 서고 안의 것은 가운데 · field 꼴은 받지 않음
  const sized = drop ? boxSize({ height }) : null;
  const help = hint ?? (fileHint(accept, multiple) || undefined);
  const gen = useId("ff");
  const id = idProp ?? gen,
    input = useRef(null),
    [over, setOver] = useState(false);
  // 고른 파일을 숨은 file 입력에도 실어 폼 제출 · form.reset() 이 같은 값을 본다
  useEffect(() => {
    const el = input.current;
    if (!el || typeof DataTransfer === "undefined") return;
    const dt = new DataTransfer();
    value.forEach((f) => dt.items.add(f));
    el.files = dt.files;
  }, [value]);
  const ok = (f) =>
    !accept ||
    accept
      .split(",")
      .map((a) => a.trim().toLowerCase())
      .some((a) =>
        a.startsWith(".")
          ? f.name.toLowerCase().endsWith(a)
          : a.endsWith("/*")
            ? f.type.startsWith(a.slice(0, -1))
            : f.type === a,
      );
  const put = (list) => {
    if (!list) return;
    const fs = [...list].filter(ok);
    if (fs.length)
      onChange?.(multiple ? (drop ? [...value, ...fs] : fs) : fs.slice(0, 1));
  };
  const text =
    value.length && !drop
      ? `${nfc(value[0].name)}${value.length > 1 ? ` 외 ${value.length - 1}` : ""}`
      : "";
  // 놓는 칸 안 제목(drop · title) — 아이콘 아래 굵은 한 줄 · 한 줄 글은 그 아래 설명 · 화면 읽기 이름은 이름표 + 제목 · field 꼴의 title 은 입력 요소의 title 속성 그대로
  const head = drop && title != null && title !== false && title !== "";
  const named = head && {
    "aria-labelledby":
      rest["aria-labelledby"] ??
      [label && `${id}-l`, `${id}-t`].filter(Boolean).join(" "),
  };
  return (
    <div
      className={cx(
        "ds-field",
        "ds-field--outline",
        `ds-field--${size}`,
        error && "is-error",
        disabled && "is-disabled",
        className,
      )}
      style={style}
    >
      {label && (
        <label
          className="ds-field__label"
          htmlFor={id}
          id={head ? `${id}-l` : undefined}
        >
          {label}
          {required && <em aria-hidden="true">*</em>}
        </label>
      )}
      <div
        className={cx(
          "ds-field__box ds-file",
          drop && "ds-file--drop",
          sized?.className,
          over && "is-over",
        )}
        style={sized?.className ? sized.style : undefined}
        onDragOver={(e) => {
          if (disabled) return;
          e.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          if (disabled) return;
          e.preventDefault();
          setOver(false);
          put(e.dataTransfer.files);
        }}
      >
        {drop ? (
          <LuUpload className="ds-field__icon" size={24} aria-hidden="true" />
        ) : (
          <LuPaperclip
            className="ds-field__icon"
            size={16}
            aria-hidden="true"
          />
        )}
        {head && (
          <b id={`${id}-t`} className="ds-file__title">
            {title}
          </b>
        )}
        <span className={cx("ds-dd__value", !text && "is-placeholder")}>
          {text ||
            placeholder ||
            (drop ? "파일을 끌어 놓거나 눌러서 선택" : "파일 선택")}
        </span>
        <input
          {...rest}
          ref={mergeRefs(ref, input)}
          id={id}
          className="ds-file__input"
          type="file"
          accept={accept}
          multiple={multiple}
          disabled={disabled}
          required={required && !value.length}
          aria-invalid={error ? true : undefined}
          aria-describedby={help || error ? `${id}-h` : undefined}
          title={drop ? undefined : title}
          {...named}
          onChange={(e) => {
            put(e.target.files);
            e.target.value = "";
          }}
        />
        {text && !disabled && (
          <button
            type="button"
            className="ds-field__clear ds-file__clear"
            aria-label="파일 비우기"
            // TextField 지우기와 같음 — 누름은 포커스를 옮기지 않고 ✕ 가 포커스를 가졌으면 파일 칸으로
            onMouseDown={(e) => e.preventDefault()}
            onClick={(e) => {
              const had = document.activeElement === e.currentTarget;
              onChange?.([]);
              if (had) input.current?.focus();
            }}
          >
            <LuX size={14} />
          </button>
        )}
      </div>
      {(error || help) && (
        <p
          id={`${id}-h`}
          className="ds-field__hint"
          role={error ? "alert" : undefined}
        >
          {error ? (
            <>
              <LuCircleAlert size={14} aria-hidden="true" />
              {error}
            </>
          ) : (
            help
          )}
        </p>
      )}
      {drop && value.length > 0 && (
        <ul className="ds-file__list">
          {value.map((f, i) => (
            <li key={`${f.name}-${i}`}>
              <LuPaperclip size={16} aria-hidden="true" />
              <span className="ds-file__name">{nfc(f.name)}</span>
              <span className="ds-file__size">{fileSize(f.size)}</span>
              {!disabled && (
                <button
                  type="button"
                  className="ds-field__clear"
                  aria-label={`${nfc(f.name)} 빼기`}
                  onClick={() => onChange?.(value.filter((_, j) => j !== i))}
                >
                  <LuX size={14} />
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
const fileSize = (n) =>
  n < 1024 * 1024
    ? `${Math.max(1, Math.round(n / 1024))}KB`
    : `${(n / 1024 / 1024).toFixed(1)}MB`;
