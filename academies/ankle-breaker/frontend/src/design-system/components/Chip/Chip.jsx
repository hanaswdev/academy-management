import { LuCheck, LuX } from "react-icons/lu";
import { cx } from "../../utils";
import { pillText } from "../Truncate/pillText";

/** 누르는 칩 — filter(선택) · input(고른 값, ✕ 로 빼기) · 넘치면 한 줄 「…」 · size xs · sm(기본) · md — 크기 표 하나 — props 는 d.ts */
export function Chip({
  variant = "filter",
  size = "sm",
  selected = false,
  check = true,
  disabled = false,
  onClick,
  onRemove,
  children,
  icon: Icon,
  iconPosition = "start",
  className,
  style,
  ref,
  ...rest
}) {
  const ic = Icon ? (
    <Icon
      className="ds-chip__ic"
      size={size === "md" ? 16 : 14}
      aria-hidden="true"
    />
  ) : null;
  if (variant === "input")
    return (
      <span
        ref={ref}
        {...rest}
        className={cx(
          className,
          "ds-chip",
          "ds-chip--input",
          `ds-chip--${size}`,
          "is-truncate",
          disabled && "is-disabled",
        )}
        style={style}
      >
        {iconPosition !== "end" && ic}
        {pillText("ds-chip__t", "ellipsis", children)}
        {iconPosition === "end" && ic}
        <button
          type="button"
          className="ds-chip__x"
          aria-label={`${String(children)} 빼기`}
          disabled={disabled}
          onClick={onRemove}
        >
          <LuX size={14} />
        </button>
      </span>
    );
  return (
    <button
      ref={ref}
      {...rest}
      type="button"
      className={cx(className, "ds-chip", `ds-chip--${size}`, "is-truncate")}
      style={style}
      aria-pressed={selected}
      disabled={disabled}
      onClick={onClick}
    >
      {selected && check && <LuCheck size={14} aria-hidden="true" />}
      {iconPosition !== "end" && ic}
      {pillText("ds-chip__t", "ellipsis", children)}
      {iconPosition === "end" && ic}
    </button>
  );
}
