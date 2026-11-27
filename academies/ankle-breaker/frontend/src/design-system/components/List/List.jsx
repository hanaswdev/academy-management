import { useMemo, useRef } from "react";
import { cx, mergeRefs } from "../../utils";
import { SectionHead } from "../SectionTitle/SectionTitle";
import { ListContext } from "./ListContext";
import { useRowMin } from "./useRowMin";

/** List — ListItem 묶음. variant 가 card · cards 면 List 가 리스트 카드를 스스로 그린다(카드에는 줄만 · 제목 · 행동은 카드 밖 위 또는 카드 안 헤더 띠). 선은 묶음에서 정하고 안의 줄이 물려받는다 — props 는 d.ts */
export function List({
  variant = "card",
  title,
  actions,
  titlePosition = "outside",
  header = "tint",
  empty,
  note,
  line,
  size, // 받되 쓰지 않음 — 줄 높이는 안에 든 것이 정한다(d.ts @deprecated)
  children,
  className,
  style,
  ref: refProp,
  ...rest
}) {
  const ref = useRef(null);
  useRowMin(ref);
  const ctx = useMemo(() => ({ line }), [line]);
  const card = variant === "card" || variant === "cards";
  // 카드 안 헤더 띠는 한 카드(card)에만 — 줄마다 카드(cards)의 제목은 늘 카드 밖 위
  const inside = variant === "card" && titlePosition === "inside";
  const hasHead = card && (title || actions);
  const rows = (
    <div
      {...(card ? {} : rest)}
      ref={card ? ref : mergeRefs(refProp, ref)}
      className={cx(
        "ds-list",
        `ds-list--${card ? variant : "plain"}`,
        !card && className,
      )}
      style={card ? undefined : style}
    >
      {hasHead && inside && (
        <div className="ds-list__head" data-header={header}>
          {title && <h3 className="ds-list__title">{title}</h3>}
          {actions && <div className="ds-list__acts">{actions}</div>}
        </div>
      )}
      {children}
      {empty && !hasRows(children) && (
        <div className="ds-list__empty">{empty}</div>
      )}
    </div>
  );
  return (
    <ListContext.Provider value={ctx}>
      {card ? (
        <section
          {...rest}
          ref={refProp}
          className={cx("ds-listbox", className)}
          style={style}
        >
          {/* 카드 밖 위 제목 줄 — SectionTitle 과 같은 줄(제목 요소는 h3) */}
          {hasHead && !inside && (
            <SectionHead as="h3" title={title} actions={actions} />
          )}
          {rows}
          {note != null && note !== false && (
            <p className="ds-listbox__note">{note}</p>
          )}
        </section>
      ) : (
        rows
      )}
    </ListContext.Provider>
  );
}

/** 줄이 하나라도 있는지 — 빈 배열 · false · null 만 있으면 빈 목록 */
function hasRows(children) {
  const flat = [children].flat(Infinity);
  return flat.some(
    (c) => c !== null && c !== undefined && c !== false && c !== "",
  );
}
