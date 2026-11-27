import { cx } from "../../utils";
import { useId } from "../../hooks";
import { Checkbox } from "./Checkbox";

/** CheckboxGroup — 체크 묶음(평평한 목록). 단계가 있는 고르기는 Tree multiple — props 는 d.ts */
export function CheckboxGroup({
  items,
  value = [],
  onChange,
  line = "none",
  disabled = false,
  label,
  className,
  style,
  "aria-label": ariaLabel,
  ref,
  ...rest
}) {
  const id = useId("cg");
  const pick = (v, on) => {
    const s = new Set(value);
    on ? s.add(v) : s.delete(v);
    onChange?.([...s]);
  };
  return (
    <div
      ref={ref}
      {...rest}
      role="group"
      aria-label={ariaLabel}
      aria-labelledby={label ? id : undefined}
      className={cx("ds-check-tree", className)}
      style={style}
      data-line={line}
    >
      {label && (
        <span id={id} className="ds-field__label">
          {label}
        </span>
      )}
      {items.map((n) => (
        <div key={n.value} className="ds-check-tree__row">
          <Checkbox
            label={n.label}
            description={n.description}
            leading={n.leading}
            checked={value.includes(n.value)}
            disabled={disabled || n.disabled}
            onChange={(c) => pick(n.value, c)}
          />
        </div>
      ))}
    </div>
  );
}
