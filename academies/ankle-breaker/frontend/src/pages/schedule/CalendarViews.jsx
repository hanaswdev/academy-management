import { List, ListItem } from "../../design-system";
import { itemTone, kindMeta } from "../../constants/schedule";
import { WEEKDAY_LABELS, addDays, byDay, dayLabel, monthGrid, monthOf, timeText, today, weekStart, weekday } from "./dates";

const MONTH_MAX = 3; // 월간 칸에 보이는 일정 수

const dayTone = (d, holidays) => (holidays[d] || weekday(d) === 0 ? "sch-red" : weekday(d) === 6 ? "sch-blue" : "");

/** 월간 칸의 일정 막대. 여러 날 일정은 이어 그리고 글은 첫날(또는 주의 첫날)에만 */
function Pill({ item, day, onOpen }) {
  const multi = item.start_date !== item.end_date;
  const isStart = day === item.start_date;
  const isEnd = day === item.end_date;
  const showText = !multi || isStart || weekday(day) === 0;
  const cls = [
    "sch-pill",
    `sch-tone--${itemTone(item)}`,
    multi && !isStart && weekday(day) !== 0 ? "is-cont-left" : "",
    multi && !isEnd && weekday(day) !== 6 ? "is-cont-right" : "",
    item.tentative ? "is-tentative" : "",
  ]
    .filter(Boolean)
    .join(" ");
  return (
    <button type="button" className={cls} onClick={() => onOpen(item)} aria-label={`${item.title}, ${timeText(item)}`}>
      {showText && (
        <>
          {!item.all_day && isStart && <span className="sch-pill__time">{item.start_time}</span>}
          <span className="sch-pill__text">{item.title}</span>
        </>
      )}
    </button>
  );
}

export function MonthView({ anchor, items, holidays, selected, onOpen, onDay }) {
  const { start, end, weeks } = monthGrid(anchor);
  const map = byDay(items, start, end);
  const month = monthOf(anchor);
  const now = today();
  return (
    <div className="sch-month" role="grid" aria-label={`${Number(month.slice(0, 4))}년 ${Number(month.slice(5))}월`}>
      <div className="sch-month__head" role="row">
        {WEEKDAY_LABELS.map((w, i) => (
          <span key={w} role="columnheader" className={i === 0 ? "sch-red" : i === 6 ? "sch-blue" : ""}>
            {w}
          </span>
        ))}
      </div>
      {weeks.map((week) => (
        <div key={week[0]} className="sch-month__week" role="row">
          {week.map((d) => {
            const list = map[d] ?? [];
            const hol = holidays[d];
            const cls = [
              "sch-day",
              monthOf(d) !== month ? "is-outside" : "",
              d === now ? "is-today" : "",
              d === selected ? "is-selected" : "",
            ]
              .filter(Boolean)
              .join(" ");
            return (
              <div key={d} role="gridcell" className={cls} aria-selected={d === selected}>
                <div className="sch-day__head">
                  <button
                    type="button"
                    className={`sch-day__num ${dayTone(d, holidays)}`}
                    onClick={() => onDay(d)}
                    aria-label={`${dayLabel(d)}${hol ? ` ${hol.join(", ")}` : ""}, 일정 ${list.length}건`}
                  >
                    {Number(d.slice(8))}
                  </button>
                  {hol && <span className="sch-day__holiday">{hol.join(", ")}</span>}
                </div>
                <div className="sch-day__items">
                  {list.slice(0, MONTH_MAX).map((it) => (
                    <Pill key={it.key} item={it} day={d} onOpen={onOpen} />
                  ))}
                </div>
                {list.length > MONTH_MAX && (
                  <button type="button" className="sch-day__more" onClick={() => onDay(d)}>
                    +{list.length - MONTH_MAX}건
                  </button>
                )}
                {list.length > 0 && <span className="sch-day__dots" aria-hidden="true">{list.length}</span>}
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );
}

export function WeekView({ anchor, items, holidays, onOpen, onDay }) {
  const start = weekStart(anchor);
  const days = Array.from({ length: 7 }, (_, i) => addDays(start, i));
  const map = byDay(items, start, days[6]);
  const now = today();
  return (
    <div className="sch-week">
      {days.map((d) => {
        const list = map[d] ?? [];
        const hol = holidays[d];
        return (
          <section key={d} className={d === now ? "sch-week__day is-today" : "sch-week__day"} aria-label={dayLabel(d)}>
            <button type="button" className="sch-week__head" onClick={() => onDay(d)}>
              <span className={dayTone(d, holidays)}>{WEEKDAY_LABELS[weekday(d)]}</span>
              <span className={`sch-week__num ${dayTone(d, holidays)}`}>{Number(d.slice(8))}</span>
              {hol && <span className="sch-day__holiday">{hol.join(", ")}</span>}
            </button>
            <div className="sch-week__list">
              {list.map((it) => (
                <button
                  key={it.key}
                  type="button"
                  className={`sch-block sch-tone--${itemTone(it)}${it.tentative ? " is-tentative" : ""}`}
                  onClick={() => onOpen(it)}
                >
                  <span className="sch-block__time">{timeText(it)}</span>
                  <span className="sch-block__title">{it.title}</span>
                </button>
              ))}
              {list.length === 0 && <span className="sch-muted">일정 없음</span>}
            </div>
          </section>
        );
      })}
    </div>
  );
}

export function ItemLead({ item }) {
  const Icon = kindMeta(item.kind).icon;
  return (
    <span className={`sch-lead sch-tone--${itemTone(item)}`} aria-hidden="true">
      <Icon size={16} />
    </span>
  );
}

/** 일정 목록(일간 보기・오늘・다가오는 일정). dateMeta면 날짜를 오른쪽에 */
export function ItemList({ title, items, onOpen, empty, dateMeta = false, titlePosition }) {
  return (
    <List title={title} titlePosition={titlePosition} empty={empty}>
      {items.map((it) => (
        <ListItem
          key={it.key}
          leading={<ItemLead item={it} />}
          title={it.title}
          subtitle={[timeText(it), it.sub].filter(Boolean).join(" · ")}
          meta={dateMeta ? `${it.start_date.slice(5)} ${WEEKDAY_LABELS[weekday(it.start_date)]}` : undefined}
          onClick={() => onOpen(it)}
        />
      ))}
    </List>
  );
}
