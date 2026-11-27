import { cx } from "../../utils";

/** Switch — 이름 왼쪽 · 스위치 오른쪽. 이름 글을 두지 않는 줄 안 스위치는 aria-label 필수(눌러도 줄 누름으로 번지지 않음) — props 는 d.ts */
export function Switch({
  checked = false,
  onChange,
  label,
  description,
  disabled = false,
  "aria-label": ariaLabel,
  className,
  style,
  ref,
  ...rest
}) {
  return (
    <label
      className={cx(
        "ds-switch-row",
        !label && "ds-switch-row--bare",
        disabled && "is-disabled",
        className,
      )}
      style={style}
      onClick={label ? undefined : (e) => e.stopPropagation()}
    >
      {label && (
        <span className="ds-choice__text">
          <span>{label}</span>
          {description && <small>{description}</small>}
        </span>
      )}
      <input
        {...rest}
        ref={ref}
        type="checkbox"
        role="switch"
        className="ds-cb-native"
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange?.(e.target.checked, e)}
        aria-label={label ? undefined : ariaLabel}
      />
      <span className={cx("ds-switch", checked && "is-on")} aria-hidden="true">
        <i />
      </span>
    </label>
  );
}
