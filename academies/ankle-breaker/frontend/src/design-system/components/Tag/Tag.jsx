import { cx, toneName } from "../../utils";
import { pillText } from "../Truncate/pillText";

/** Tag · Status — 보여 주기만. 색은 tone 하나(안 주면 gray) · 값으로 색을 정할 때는 tone={statusTone(표, 값)} — props 는 d.ts */
export function Tag({
  tone,
  size = "md",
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
      className="ds-tag__ic"
      size={size === "md" ? 16 : 14}
      aria-hidden="true"
    />
  ) : null;
  return (
    <span
      ref={ref}
      {...rest}
      className={cx("ds-tag", `ds-tag--${size}`, "is-truncate", className)}
      data-tone={toneName(tone, "gray")}
      style={style}
    >
      {iconPosition !== "end" && ic}
      {pillText("ds-tag__t", "ellipsis", children)}
      {iconPosition === "end" && ic}
    </span>
  );
}
export function Status({
  tone,
  size = "md",
  children,
  // Tag 와 같은 설정을 넘겨도 점 · 글 꼴이라 쓰지 않고 DOM 에도 붙이지 않는다
  icon: _icon, // eslint-disable-line no-unused-vars
  iconPosition: _iconPosition, // eslint-disable-line no-unused-vars
  className,
  style,
  ref,
  ...rest
}) {
  return (
    <span
      ref={ref}
      {...rest}
      className={cx(
        "ds-status",
        `ds-status--${size}`,
        "is-truncate",
        className,
      )}
      data-tone={toneName(tone, "gray")}
      style={style}
    >
      <i />
      {pillText("ds-status__t", "ellipsis", children)}
    </span>
  );
}
