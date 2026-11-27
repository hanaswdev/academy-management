import clsx from "clsx";
import Spinner from "./Spinner";
import "./Button.css";

export default function Button({
  variant = "outline",
  size = "default",
  loading = false,
  disabled,
  className,
  children,
  type = "button",
  ...props
}) {
  return (
    <button
      type={type}
      className={clsx("btn", `btn--${variant}`, `btn--size-${size}`, className)}
      disabled={disabled || loading}
      data-loading={loading || undefined}
      {...props}
    >
      {loading && <Spinner size={14} />}
      {children}
    </button>
  );
}
