import { useMemo, useRef, useState } from "react";
import { LuArrowDown, LuArrowUp, LuArrowUpDown } from "react-icons/lu";
import { useScrollEdges } from "../../hooks";
import { cx, fromRow } from "../../utils";
import { Button } from "../Button/Button";
import { Checkbox } from "../Checkbox/Checkbox";
import { ScrollArea } from "../ScrollArea";
import { pickAll, sortRows } from "./tableRows";

/** 줄을 글 칸 이름으로 읽음 — 줄 타입은 서비스가 정하므로 render 없는 칸만 이렇게 본다 */
const cell = (r, k) => (k == null ? undefined : r[k]);
/** Table — 표. 헤더 · 줄 사이 선(끝까지) · 칸은 줄을 바꾸지 않고 좁으면 표 안에서 가로 스크롤(넘친 쪽 가장자리 흐림) · 긴 글 칸만 wrap · 줄이 없으면 empty 한 줄. — props 는 d.ts */
export function Table({
  columns,
  rows,
  rowKey = (r, i) => r.id ?? i,
  empty = "없음",
  line = "horizontal",
  header = "tint",
  label,
  onRowClick,
  sort: sortProp,
  onSort,
  selected,
  onSelectChange,
  selectionActions,
  stickyHeader = false,
  surface = "card",
  hover = true,
  className,
  style,
  ref: refProp,
  ...rest
}) {
  const ref = useRef(null),
    head = useRef(null),
    edges = useScrollEdges(ref);
  const [own, setOwn] = useState(null);
  const sort = sortProp !== undefined ? sortProp : own;
  const setSort = (key) => {
    const nx =
      sort?.key !== key
        ? { key, dir: "asc" }
        : sort.dir === "asc"
          ? { key, dir: "desc" }
          : null;
    if (sortProp === undefined) setOwn(nx);
    onSort?.(nx);
  };
  // 바깥에서 정렬하면(onSort) 받은 차례 그대로
  const shown = useMemo(
    () => (onSort ? rows : sortRows(rows, sort)),
    [rows, sort, onSort],
  );
  const pick = selected !== undefined;
  const sel = new Set(selected); // 줄마다 고름 확인
  const keys = shown.map((r, i) => rowKey(r, i));
  const allOn = pick && keys.length > 0 && keys.every((k) => sel.has(k));
  const someOn = pick && !allOn && keys.some((k) => sel.has(k));
  const toggle = (k, on) =>
    onSelectChange?.(on ? [...selected, k] : selected.filter((x) => x !== k));
  return (
    <ScrollArea
      {...rest}
      ref={refProp}
      axis={stickyHeader ? "both" : "x"}
      top={stickyHeader ? head : undefined}
      className={cx("ds-table-box", className)}
      style={style}
      viewportRef={ref}
      viewportClassName={cx(
        "ds-table-wrap",
        edges.l && "is-more-l",
        edges.r && "is-more-r",
        stickyHeader && "is-sticky-head",
        surface === "none" && "ds-table-wrap--surface-none",
      )}
      viewportProps={{
        tabIndex: 0,
        role: "region",
        "aria-label": label ?? "표",
      }}
    >
      {pick && selectionActions && selected.length > 0 && (
        <div
          className="ds-table__bulk"
          role="toolbar"
          aria-label="고른 줄 작업"
        >
          <span className="ds-table__bulk-n">{selected.length}개 선택</span>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => onSelectChange?.([])}
          >
            선택 해제
          </Button>
          <span className="ds-table__bulk-acts">{selectionActions}</span>
        </div>
      )}
      <table
        className={cx(
          "ds-table",
          // vertical 은 grid 의 다른 이름(같은 꼴)
          `ds-table--line-${line === "vertical" ? "grid" : line}`,
          header === "tint" && "ds-table--tint",
          hover && "ds-table--hover",
        )}
      >
        <thead ref={head}>
          <tr>
            {pick && (
              <th scope="col" className="ds-table__pick">
                <Checkbox
                  aria-label="전체 선택"
                  checked={allOn}
                  indeterminate={someOn}
                  onChange={(on) =>
                    onSelectChange?.(pickAll(selected, keys, on))
                  }
                />
              </th>
            )}
            {columns.map((c, i) => {
              const on = !!sort && c.key != null && sort.key === c.key;
              const Arrow = !on
                ? LuArrowUpDown
                : sort.dir === "asc"
                  ? LuArrowUp
                  : LuArrowDown;
              return (
                <th
                  key={i}
                  scope="col"
                  style={{ width: c.width, textAlign: c.align }}
                  aria-sort={
                    on
                      ? sort.dir === "asc"
                        ? "ascending"
                        : "descending"
                      : undefined
                  }
                >
                  {c.sortable && c.key != null ? (
                    <button
                      type="button"
                      className={cx("ds-table__sort", on && "is-on")}
                      onClick={() => setSort(c.key)}
                    >
                      {c.label}
                      <Arrow size={14} aria-hidden="true" />
                    </button>
                  ) : (
                    c.label
                  )}
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {shown.length ? (
            shown.map((r, i) => (
              <tr
                key={keys[i]}
                className={cx(
                  onRowClick && "is-click",
                  pick && sel.has(keys[i]) && "is-selected",
                )}
                {...(onRowClick
                  ? {
                      tabIndex: 0,
                      onClick: (e) => {
                        if (fromRow(e)) onRowClick(r);
                      },
                      onKeyDown: (e) => {
                        if (e.target !== e.currentTarget) return;
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          onRowClick(r);
                        }
                      },
                    }
                  : {})}
              >
                {pick && (
                  <td className="ds-table__pick">
                    <Checkbox
                      aria-label="줄 선택"
                      checked={sel.has(keys[i])}
                      onChange={(on) => toggle(keys[i], on)}
                    />
                  </td>
                )}
                {columns.map((c, j) => (
                  <td
                    key={j}
                    className={c.wrap ? "is-wrap" : undefined}
                    style={c.align ? { textAlign: c.align } : undefined}
                  >
                    {c.render ? c.render(r) : cell(r, c.key)}
                  </td>
                ))}
              </tr>
            ))
          ) : (
            <tr>
              <td
                className="ds-table__empty"
                colSpan={columns.length + (pick ? 1 : 0)}
              >
                {empty}
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </ScrollArea>
  );
}
