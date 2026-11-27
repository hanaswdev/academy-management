import { WEEKDAYS, todayStr } from "../../constants/members";

const pad = (n) => String(n).padStart(2, "0");

/**
 * 월간 달력 칸(멤버 상세 캘린더, 그룹 수강 날짜 고르기). month = "YYYY-MM".
 * day(dateStr) → { disabled, picked, selected, full, dots: [{tone, label}], sub, label } 로 칸 모양을 정한다.
 */
export default function MonthGrid({ month, day, onPick, label }) {
  const [y, m] = month.split("-").map(Number);
  const first = new Date(y, m - 1, 1).getDay();
  const last = new Date(y, m, 0).getDate();
  const today = todayStr();
  const cells = [...Array(first).fill(null), ...Array.from({ length: last }, (_, i) => `${month}-${pad(i + 1)}`)];
  return (
    <div className="mbr-cal" role="grid" aria-label={label}>
      {WEEKDAYS.map((w) => (
        <span key={w} className="mbr-cal__head" role="columnheader">
          {w}
        </span>
      ))}
      {cells.map((d, i) => {
        if (!d) return <span key={`e${i}`} className="mbr-cal__day is-empty" aria-hidden="true" />;
        const s = day(d) ?? {};
        const cls = ["mbr-cal__day", d === today && "is-today", s.selected && "is-selected", s.picked && "is-picked", s.full && "is-full"].filter(Boolean).join(" ");
        return (
          <button
            key={d}
            type="button"
            role="gridcell"
            className={cls}
            disabled={s.disabled}
            aria-pressed={s.picked || s.selected ? true : undefined}
            aria-label={`${d}${s.label ? ` ${s.label}` : ""}`}
            onClick={() => onPick(d)}
          >
            <span className="mbr-cal__num">{Number(d.slice(8))}</span>
            <span className="mbr-cal__dots" aria-hidden="true">
              {(s.dots ?? []).slice(0, 4).map((dot, j) => (
                <span key={j} className="mbr-dot" data-tone={dot.tone} />
              ))}
            </span>
            {s.sub && <span className="mbr-cal__sub">{s.sub}</span>}
          </button>
        );
      })}
    </div>
  );
}
