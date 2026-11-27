import { cx, toneName } from "../../utils";

/** Timeline — 지나간 기록 줄(점 · 이음선 + 시각 · 제목 · 설명) — props 는 d.ts */
export function Timeline({
  items = [],
  size = "md",
  className,
  style,
  ref,
  ...rest
}) {
  return (
    <ol
      ref={ref}
      {...rest}
      className={cx("ds-timeline", `ds-timeline--${size}`, className)}
      style={style}
    >
      {items.map((it, i) => {
        const Icon = it.icon;
        return (
          <li
            key={i}
            className="ds-timeline__item"
            data-tone={toneName(it.tone, "gray")}
          >
            <span
              className={cx("ds-timeline__mark", Icon && "has-icon")}
              aria-hidden="true"
            >
              {Icon && <Icon size={size === "sm" ? 14 : 16} />}
            </span>
            <div className="ds-timeline__body">
              <span className="ds-timeline__time">{it.time}</span>
              <span className="ds-timeline__title">{it.title}</span>
              {it.description && (
                <span className="ds-timeline__desc">{it.description}</span>
              )}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
