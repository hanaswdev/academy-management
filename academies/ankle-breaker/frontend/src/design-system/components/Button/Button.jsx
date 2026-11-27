import { cx } from "../../utils";
import { CountBadge } from "../CountBadge/CountBadge";
import { Spinner } from "../Spinner/Spinner";
import { Truncate } from "../Truncate/Truncate";

/* 글 옆 아이콘 — 크기 단계 값(sm 14 · md 16 · lg · xl 18) · 아이콘 ↔ 글 6 */
const ICON = { sm: 14, md: 16, lg: 18, xl: 18 };

/** Button — props 는 d.ts */
export function Button({
  variant = "primary",
  size = "md",
  shape = "corner",
  icon: Icon,
  iconPosition = "start",
  loading = false,
  disabled = false,
  fullWidth = false,
  grow = false,
  badge, // IconButton 숫자 표지 — Button 공개 props 아님
  href,
  className,
  children,
  type = "button",
  ref,
  ...rest
}) {
  const only = Icon && iconPosition === "only";
  const ic = Icon ? (
    <Icon
      size={only ? (size === "sm" ? 16 : 20) : (ICON[size] ?? 16)}
      aria-hidden="true"
    />
  ) : null;
  const Tag = href ? "a" : "button";
  const off = disabled || loading;
  return (
    <Tag
      {...(href
        ? { href: off ? undefined : href, "aria-disabled": off || undefined }
        : { type, disabled: off })}
      className={cx(
        "ds-btn",
        `ds-btn--${variant}`,
        `ds-btn--${size}`,
        only && "ds-btn--icon",
        fullWidth && "ds-btn--full",
        grow && "ds-btn--grow",
        !only && "is-truncate",
        loading && "is-loading",
        className,
      )}
      data-shape={shape}
      aria-busy={loading || undefined}
      ref={ref}
      {...rest}
    >
      {loading && (
        <span className="ds-btn__spin" aria-hidden="true">
          <Spinner size="sm" />
        </span>
      )}
      <span className="ds-btn__in">
        {iconPosition !== "end" && ic}
        {!only && <Truncate className="ds-btn__t">{children}</Truncate>}
        {iconPosition === "end" && ic}
      </span>
      {only && <CountBadge count={badge} className="ds-count--on-icon" />}
    </Tag>
  );
}

/** 아이콘만 있는 버튼 — Button(ghost · iconPosition="only") · label 은 화면 읽기 이름(숫자 표지가 있으면 「알림 3건」) · shape corner(모서리) · round(동그라미) */
export function IconButton({
  icon,
  label,
  size = "md",
  shape = "corner",
  badge,
  ref,
  ...rest
}) {
  return (
    <Button
      variant="ghost"
      icon={icon}
      iconPosition="only"
      size={size}
      shape={shape}
      badge={badge}
      aria-label={badge ? `${label} ${badge}건` : label}
      title={label}
      ref={ref}
      {...rest}
    />
  );
}
