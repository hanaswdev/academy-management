import clsx from "clsx";
import "./Table.css";

/**
 * columns: [{ key, header, render?(row), className?, num?, mono?, truncate? }]
 * Renders skeleton rows while loading and an empty cell when no rows.
 * With onRowClick, rows are also focusable and open with Enter or Space (keyboard users).
 */
export default function Table({ columns, rows, rowKey = "id", loading, empty = "데이터가 없습니다.", onRowClick, tall, className }) {
  const cellClass = (c) =>
    clsx(
      "table__cell",
      c.num && "table__cell--num",
      c.mono && "table__cell--mono",
      c.truncate && "table__cell--truncate",
      c.className,
    );
  return (
    <div className={clsx("table-container", className)}>
      <table className={clsx("table", tall && "table--tall")}>
        <thead>
          <tr className="table__row">
            {columns.map((c) => (
              <th key={c.key} className={clsx("table__head", c.num && "table__cell--num", c.className)} scope="col">
                {c.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {loading && !rows?.length ? (
            Array.from({ length: 5 }, (_, i) => (
              <tr key={i} className="table__row">
                {columns.map((c) => (
                  <td key={c.key} className="table__cell">
                    <span className="skeleton" />
                  </td>
                ))}
              </tr>
            ))
          ) : !rows?.length ? (
            <tr>
              <td className="table__empty-cell" colSpan={columns.length}>
                {empty}
              </td>
            </tr>
          ) : (
            rows.map((row) => (
              <tr
                key={row[rowKey]}
                className={clsx("table__row", onRowClick && "table__row--link")}
                onClick={onRowClick ? () => onRowClick(row) : undefined}
                tabIndex={onRowClick ? 0 : undefined}
                onKeyDown={
                  onRowClick
                    ? (e) => {
                        if (e.target !== e.currentTarget || (e.key !== "Enter" && e.key !== " ")) return;
                        e.preventDefault();
                        onRowClick(row);
                      }
                    : undefined
                }
              >
                {columns.map((c) => (
                  <td key={c.key} className={cellClass(c)} title={c.truncate ? String(row[c.key] ?? "") : undefined}>
                    {c.render ? c.render(row) : (row[c.key] ?? "—")}
                  </td>
                ))}
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}
