import { useState } from "react";
import clsx from "clsx";
import { Popover } from "radix-ui";
import { HiChevronLeft, HiChevronRight, HiOutlineCalendar } from "react-icons/hi2";
import { QUICK_RANGES, quickRange } from "../../utils/dateRange";
import { kstToday } from "../../utils/format";
import Button from "../ui/Button";
import "./DateRangePicker.css";

const WEEKDAYS = ["일", "월", "화", "수", "목", "금", "토"];
const MAX_SPAN_DAYS = 366; // server limit for log queries (ADMIN.md §6.4), inclusive

const dayDiff = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 86400000);
const spokenDate = (date) => {
  const [y, m, d] = date.split("-").map(Number);
  return `${y}년 ${m}월 ${d}일`;
};
const monthOf = (date) => {
  const [y, m] = date.split("-").map(Number);
  return { y, m: m - 1 };
};

const iso = (y, m, d) => new Date(Date.UTC(y, m, d)).toISOString().slice(0, 10);

function monthGrid(year, month) {
  const first = new Date(Date.UTC(year, month, 1)).getUTCDay();
  return Array.from({ length: 42 }, (_, i) => {
    const date = iso(year, month, i - first + 1);
    return { date, day: Number(date.slice(8)), outside: Number(date.slice(5, 7)) !== month + 1, weekday: i % 7 };
  });
}

/** value: { from: "YYYY-MM-DD", to: "YYYY-MM-DD" } (KST, inclusive). */
export default function DateRangePicker({ value, onChange }) {
  const [open, setOpen] = useState(false);
  const [draftFrom, setDraftFrom] = useState(null);
  const [cursor, setCursor] = useState(() => monthOf(value.to || kstToday()));
  const today = kstToday();
  const activeQuick = QUICK_RANGES.find((q) => {
    const r = quickRange(q.days);
    return r.from === value.from && r.to === value.to;
  });

  const shift = (n) =>
    setCursor(({ y, m }) => {
      const d = new Date(Date.UTC(y, m + n, 1));
      return { y: d.getUTCFullYear(), m: d.getUTCMonth() };
    });

  const pick = (date) => {
    if (!draftFrom) {
      setDraftFrom(date);
      return;
    }
    const [from, to] = date < draftFrom ? [date, draftFrom] : [draftFrom, date];
    setDraftFrom(null);
    onChange({ from, to });
    setOpen(false);
  };

  const from = draftFrom || value.from;
  const to = draftFrom ? draftFrom : value.to;

  return (
    <Popover.Root
      open={open}
      onOpenChange={(o) => {
        setOpen(o);
        setDraftFrom(null);
        if (o) setCursor(monthOf(value.to || kstToday())); // follow the current value (e.g. after a reset)
      }}
    >
      <Popover.Trigger asChild>
        <Button variant="outline" className="date-range__trigger">
          <HiOutlineCalendar />
          <span className="num">
            {value.from} ~ {value.to}
          </span>
        </Button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content className="popover date-range" align="start" sideOffset={6}>
          <div className="quick-range">
            {QUICK_RANGES.map((q) => (
              <button
                key={q.days}
                type="button"
                className={clsx("quick-range__chip", activeQuick === q && "quick-range__chip--selected")}
                onClick={() => {
                  onChange(quickRange(q.days));
                  setOpen(false);
                }}
              >
                {q.label}
              </button>
            ))}
          </div>
          <div className="date-range__nav">
            <Button variant="ghost" size="icon-sm" onClick={() => shift(-1)} aria-label="이전 달">
              <HiChevronLeft />
            </Button>
            <span className="date-range__month">
              {cursor.y}년 {cursor.m + 1}월
            </span>
            <Button variant="ghost" size="icon-sm" onClick={() => shift(1)} aria-label="다음 달">
              <HiChevronRight />
            </Button>
          </div>
          <div className="date-range__grid">
            {WEEKDAYS.map((w, i) => (
              <span
                key={w}
                className={clsx(
                  "date-range__weekday",
                  i === 6 && "date-range__weekday--saturday",
                  i === 0 && "date-range__weekday--sunday",
                )}
              >
                {w}
              </span>
            ))}
            {monthGrid(cursor.y, cursor.m).map((c) => {
              const isFrom = c.date === from;
              const isTo = c.date === to;
              const tooFar = !!draftFrom && Math.abs(dayDiff(draftFrom, c.date)) >= MAX_SPAN_DAYS;
              return (
                <button
                  key={c.date}
                  type="button"
                  disabled={c.date > today || tooFar}
                  aria-label={`${spokenDate(c.date)}${isFrom ? ", 시작일" : ""}${isTo && !isFrom ? ", 종료일" : ""}`}
                  aria-pressed={isFrom || isTo}
                  className={clsx("date-range__day", {
                    "is-outside": c.outside,
                    "is-today": c.date === today,
                    "is-in-range": c.date > from && c.date < to,
                    "is-edge": isFrom || isTo,
                    "is-from": isFrom,
                    "is-to": isTo,
                  })}
                  onClick={() => pick(c.date)}
                >
                  {c.day}
                </button>
              );
            })}
          </div>
          <p className="date-range__hint">{draftFrom ? `종료일을 선택하세요. (최대 ${MAX_SPAN_DAYS}일)` : "시작일을 선택하세요."}</p>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
