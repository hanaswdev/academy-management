import {
  LuInfo,
  LuCircleCheck,
  LuTriangleAlert,
  LuCircleAlert,
  LuX,
  LuArrowUpRight,
  LuChevronDown,
} from "react-icons/lu";
import { useState } from "react";
import { useId } from "../../hooks";
import { cx, toneName } from "../../utils";
import { Collapse } from "../Collapse/Collapse";

const BN_ICON = {
  info: LuInfo,
  success: LuCircleCheck,
  warning: LuTriangleAlert,
  error: LuCircleAlert,
};

/** Banner (Inline Message) — 화면 · 영역 안에 머무는 안내 — props 는 d.ts */
export function Banner({
  tone: toneProp = "info",
  title,
  description,
  action,
  onDismiss,
  icon,
  className,
  style,
  ref,
  ...rest
}) {
  const tone = toneName(toneProp);
  const Icon = icon === false ? null : (icon ?? BN_ICON[tone]);
  const id = useId("bn"),
    [open, setOpen] = useState(false);
  const detail = action?.detail;
  return (
    <div
      ref={ref}
      {...rest}
      className={cx("ds-banner", !description && "ds-banner--one", className)}
      style={style}
      data-tone={tone}
      role={tone === "error" ? "alert" : "status"}
    >
      <div
        className={cx(
          "ds-banner__in",
          action && "has-action",
          onDismiss && "has-close",
        )}
      >
        {Icon && (
          <Icon className="ds-banner__icon" size={18} aria-hidden="true" />
        )}
        <div className="ds-banner__text">
          <b>{title}</b>
          {description && <span>{description}</span>}
        </div>
        {action &&
          (action.href ? (
            <a className="ds-banner__action" href={action.href}>
              {action.label}
              <LuArrowUpRight size={14} aria-hidden="true" />
            </a>
          ) : detail ? (
            <button
              type="button"
              className="ds-banner__action"
              aria-expanded={open}
              aria-controls={`${id}-d`}
              onClick={() => setOpen((o) => !o)}
            >
              {open ? "접기" : action.label}
              <LuChevronDown
                className="ds-banner__chev"
                size={14}
                aria-hidden="true"
              />
            </button>
          ) : (
            <button
              type="button"
              className="ds-banner__action"
              onClick={action.onClick}
            >
              {action.label}
            </button>
          ))}
        {onDismiss && (
          <button
            type="button"
            className="ds-banner__close"
            aria-label="닫기"
            onClick={onDismiss}
          >
            <LuX size={16} />
          </button>
        )}
      </div>
      {detail && (
        <Collapse open={open}>
          <div id={`${id}-d`} className="ds-banner__detail">
            {detail}
          </div>
        </Collapse>
      )}
    </div>
  );
}
