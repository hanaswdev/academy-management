import { useState } from "react";
import { LuChevronDown } from "react-icons/lu";
import { useId } from "../../hooks";
import { cx } from "../../utils";
import { Collapse } from "../Collapse/Collapse";

export function Accordion({
  items,
  variant = "contained",
  size = "md",
  multiple = false,
  defaultOpen = [],
  className,
  style,
  ref,
  ...rest
}) {
  const [open, setOpen] = useState(new Set(defaultOpen));
  const id = useId("ac");
  const toggle = (k) =>
    setOpen((o) => {
      const n = new Set(multiple ? o : []);
      if (o.has(k)) n.delete(k);
      else n.add(k);
      return n;
    });
  return (
    <div
      ref={ref}
      {...rest}
      className={cx(
        className,
        "ds-acc",
        `ds-acc--${variant}`,
        `ds-acc--${size}`,
      )}
      style={style}
    >
      {items.map(({ id: k, title, summary, icon: Icon, content }) => {
        const on = open.has(k);
        return (
          <div key={k} className={cx("ds-acc__item", on && "is-open")}>
            <h3 className="ds-acc__head">
              <button
                type="button"
                aria-expanded={on}
                aria-controls={`${id}-${k}`}
                id={`${id}-${k}-h`}
                onClick={() => toggle(k)}
              >
                {Icon && (
                  <Icon className="ds-acc__icon" size={18} aria-hidden="true" />
                )}
                <span className="ds-acc__title">{title}</span>
                {summary && <span className="ds-acc__summary">{summary}</span>}
                <LuChevronDown
                  className="ds-acc__chev"
                  size={18}
                  aria-hidden="true"
                />
              </button>
            </h3>
            {/* 패널 — 펼침 · 접힘은 Collapse 한 곳(높이만 열림 · 시간 · 접힌 동안 inert) */}
            <Collapse
              open={on}
              className="ds-acc__panel"
              id={`${id}-${k}`}
              role="region"
              aria-labelledby={`${id}-${k}-h`}
            >
              <div className="ds-acc__body">{content}</div>
            </Collapse>
          </div>
        );
      })}
    </div>
  );
}
