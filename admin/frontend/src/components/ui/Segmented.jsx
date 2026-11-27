import { useRef } from "react";
import clsx from "clsx";
import "./Segmented.css";

const NEXT = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 };

/**
 * Button group for small exclusive choices (filters). options: [{ value, label }]
 * Radio-group keyboard pattern: one Tab stop, arrow keys move and select, Home/End jump.
 */
export default function Segmented({ value, onChange, options, label, className }) {
  const refs = useRef([]);
  const selected = Math.max(0, options.findIndex((o) => o.value === value));

  const onKeyDown = (e, i) => {
    let next;
    if (e.key in NEXT) next = (i + NEXT[e.key] + options.length) % options.length;
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = options.length - 1;
    else return;
    e.preventDefault();
    onChange(options[next].value);
    refs.current[next]?.focus();
  };

  return (
    <div className={clsx("segmented", className)} role="radiogroup" aria-label={label}>
      {options.map((o, i) => (
        <button
          key={o.value}
          ref={(el) => (refs.current[i] = el)}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          tabIndex={i === selected ? 0 : -1}
          className="segmented__item"
          onClick={() => onChange(o.value)}
          onKeyDown={(e) => onKeyDown(e, i)}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
