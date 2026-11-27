import { boxSize, cx } from "../../utils";
import { ScrollArea } from "../ScrollArea";

/** Card — 패널. 회색 화면 위 흰 면 · 테두리 없이 면 대비 · 그림자 없음 · 높이를 정하면 헤더는 제자리 · 내용만 패널 안 스크롤 — props 는 d.ts */
export function Card({
  variant = "plain",
  flush = false,
  title,
  description,
  actions,
  children,
  width,
  height,
  className,
  style,
  ...rest
}) {
  const box = boxSize({ width, height });
  const scroll = height != null && height !== "";
  return (
    <section
      className={cx(
        "ds-card",
        variant === "subtle" && "ds-card--subtle",
        flush && "ds-card--flush",
        box.className,
        className,
      )}
      style={{ ...box.style, ...style }}
      {...rest}
    >
      {(title || actions) && (
        <header className="ds-card__head">
          <div className="ds-card__text">
            {title && <h3>{title}</h3>}
            {description && <p>{description}</p>}
          </div>
          {actions && <div className="ds-card__acts">{actions}</div>}
        </header>
      )}
      {scroll ? (
        <ScrollArea
          className="ds-card__scroll"
          viewportClassName="ds-card__body"
        >
          {children}
        </ScrollArea>
      ) : (
        children
      )}
    </section>
  );
}
