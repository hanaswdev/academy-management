import { HiChevronLeft, HiChevronRight } from "react-icons/hi2";
import { formatNumber } from "../../utils/format";
import Button from "../ui/Button";
import "./Pagination.css";

function pageWindow(page, last) {
  const pages = new Set([1, last, page - 1, page, page + 1].filter((p) => p >= 1 && p <= last));
  const sorted = [...pages].sort((a, b) => a - b);
  const out = [];
  sorted.forEach((p, i) => {
    if (i && p - sorted[i - 1] > 1) out.push(`gap-${p}`);
    out.push(p);
  });
  return out;
}

export default function Pagination({ meta, onPage }) {
  if (!meta) return null;
  const { page, size, total } = meta;
  const last = Math.max(1, Math.ceil(total / size));
  const from = total ? (page - 1) * size + 1 : 0;
  const to = Math.min(page * size, total);
  return (
    <div className="pagination">
      <span className="pagination__summary">
        총 {formatNumber(total)}건 · {formatNumber(from)}–{formatNumber(to)}
      </span>
      {last > 1 && (
        <nav className="pagination__pages" aria-label="페이지">
          <Button variant="ghost" size="icon-sm" disabled={page <= 1} onClick={() => onPage(page - 1)} aria-label="이전 페이지">
            <HiChevronLeft />
          </Button>
          {pageWindow(page, last).map((p) =>
            typeof p === "string" ? (
              <span key={p} className="pagination__gap">
                …
              </span>
            ) : (
              <Button
                key={p}
                variant="ghost"
                size="icon-sm"
                className="pagination__page"
                aria-current={p === page ? "page" : undefined}
                onClick={() => onPage(p)}
              >
                {p}
              </Button>
            ),
          )}
          <Button variant="ghost" size="icon-sm" disabled={page >= last} onClick={() => onPage(page + 1)} aria-label="다음 페이지">
            <HiChevronRight />
          </Button>
        </nav>
      )}
    </div>
  );
}
