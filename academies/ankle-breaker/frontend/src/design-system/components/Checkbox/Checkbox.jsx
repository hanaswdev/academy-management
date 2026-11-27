import { LuCheck, LuMinus } from "react-icons/lu";
import { cx, mergeRefs } from "../../utils";

/** Checkbox — 누를 곳은 줄 전체 — props 는 d.ts */
export function Checkbox({
  checked = false,
  indeterminate = false,
  onChange,
  label,
  description,
  leading,
  line = "none",
  disabled = false,
  "aria-label": ariaLabel,
  className,
  style,
  ref,
  ...rest
}) {
  const on = checked || indeterminate;
  const bare = !label && !!ariaLabel;
  return (
    <label
      className={cx(
        "ds-choice",
        bare && "ds-choice--bare",
        !bare && leading != null && "ds-choice--row",
        line !== "none" && `ds-choice--line-${line}`,
        disabled && "is-disabled",
        className,
      )}
      style={style}
    >
      <input
        {...rest}
        type="checkbox"
        className="ds-cb-native"
        checked={checked}
        disabled={disabled}
        ref={mergeRefs(ref, (el) => {
          if (el) el.indeterminate = indeterminate;
        })}
        onChange={(e) => onChange?.(e.target.checked, e)}
        aria-label={bare ? ariaLabel : undefined}
      />
      <span className={cx("ds-check", on && "is-on")} aria-hidden="true">
        {indeterminate ? <LuMinus size={14} /> : <LuCheck size={14} />}
      </span>
      {!bare && leading != null && (
        <span className="ds-choice__lead">{leading}</span>
      )}
      {!bare && (
        <span className="ds-choice__text">
          <span>{label}</span>
          {description && <small>{description}</small>}
        </span>
      )}
    </label>
  );
}
