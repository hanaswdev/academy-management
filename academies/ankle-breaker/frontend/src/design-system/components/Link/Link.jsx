import { LuExternalLink } from "react-icons/lu";
import { cx } from "../../utils";

/** Link — 문장 안 · 줄 끝 글자 링크(<a>) — props 는 d.ts */
export function Link({
  href,
  external = false,
  underline = false,
  tone = "primary",
  children,
  className,
  style,
  ref,
  ...rest
}) {
  return (
    <a
      ref={ref}
      {...(external ? { target: "_blank", rel: "noopener noreferrer" } : null)}
      {...rest}
      href={href}
      className={cx(
        "ds-link",
        `ds-link--${tone}`,
        underline && "ds-link--underline",
        className,
      )}
      style={style}
    >
      {children}
      {external && (
        <>
          <LuExternalLink className="ds-link__ext" aria-hidden="true" />
          <span className="ds-sr">(새 창)</span>
        </>
      )}
    </a>
  );
}
