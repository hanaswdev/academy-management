import { useId } from "../../hooks";
import { cx } from "../../utils";

/** Slider — 범위 안 값 하나를 끌어서 고름. 값은 오른쪽에 숫자로 · 정확한 값이 필요하면 TextField — props 는 d.ts */
export function Slider({
  value,
  onChange,
  min = 0,
  max = 100,
  step = 1,
  unit = "",
  label,
  disabled = false,
  className,
  style,
  id: idProp,
  ref,
  ...rest
}) {
  const gen = useId("sl");
  const id = idProp ?? gen;
  const pct = ((value - min) / (max - min || 1)) * 100;
  return (
    <div
      className={cx(
        "ds-field",
        "ds-slider",
        disabled && "is-disabled",
        className,
      )}
      style={style}
    >
      {label && (
        <div className="ds-slider__head">
          <label className="ds-field__label" htmlFor={id}>
            {label}
          </label>
          <output htmlFor={id} className="ds-slider__value">
            {value}
            {unit}
          </output>
        </div>
      )}
      <input
        {...rest}
        ref={ref}
        id={id}
        type="range"
        className="ds-slider__input"
        min={min}
        max={max}
        step={step}
        value={value}
        disabled={disabled}
        style={{ "--p": `${pct}%` }}
        onChange={(e) => onChange?.(Number(e.target.value))}
      />
    </div>
  );
}
