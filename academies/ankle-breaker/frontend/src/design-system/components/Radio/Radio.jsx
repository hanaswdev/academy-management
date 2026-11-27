import { useId } from "../../hooks";
import { cx } from "../../utils";

/** Radio — 같은 name 끼리 묶음. RadioGroup 을 쓰면 편함 — props 는 d.ts */
export function Radio({
  name,
  value,
  checked,
  onChange,
  label,
  description,
  leading,
  line = "none",
  disabled,
  "aria-label": ariaLabel,
  className,
  style,
  ref,
  ...rest
}) {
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
        ref={ref}
        type="radio"
        className="ds-cb-native"
        name={name}
        value={value}
        checked={checked}
        disabled={disabled}
        onChange={() => onChange?.(value)}
        aria-label={bare ? ariaLabel : undefined}
      />
      <span className={cx("ds-radio", checked && "is-on")} aria-hidden="true" />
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

/** RadioGroup — options: [{ value, label, description?, disabled? }] */
export function RadioGroup({
  line = "none",
  label,
  options,
  value,
  onChange,
  disabled,
  name,
  required,
  className,
  style,
  ref,
  ...rest
}) {
  const id = useId("rg");
  return (
    <div
      ref={ref}
      {...rest}
      role="radiogroup"
      aria-labelledby={label ? id : undefined}
      className={cx("ds-choice-group ds-check-tree", className)}
      style={style}
      data-line={line}
    >
      {label && (
        <span id={id} className="ds-field__label">
          {label}
          {required && <em aria-hidden="true">*</em>}
        </span>
      )}
      {options.map((o) => (
        <div key={o.value} className="ds-check-tree__row">
          <Radio
            name={name ?? id}
            required={required}
            {...o}
            disabled={disabled || o.disabled}
            checked={value === o.value}
            onChange={onChange}
          />
        </div>
      ))}
    </div>
  );
}
