import { LuTriangleAlert } from "react-icons/lu";
import { DescriptionList, List, ListItem, Modal, Tag } from "../../design-system";
import { itemTone } from "../../constants/schedule";
import { ItemLead } from "../schedule/CalendarViews";
import { WEEKDAY_LABELS, addDays, byDay, dayLabel, today, weekStart, weekday } from "../schedule/dates";

const DOTS = 3; // 주 띠 날짜 아래 점 수

/** 시간 글: 하루 종일 / 14:00–14:50 / 15:30 출발(끝 시각 없음) / 여러 날이면 날짜 */
function whenText(it) {
  const multi = it.start_date !== it.end_date;
  if (it.all_day) return multi ? `${it.start_date.slice(5)} ~ ${it.end_date.slice(5)}` : "하루 종일";
  if (!it.end_time) return `${it.start_time}`;
  return `${it.start_time}–${it.end_time}`;
}

/** 아이템의 할 일: 수업・레슨은 출석, 셔틀은 운행, 대회는 체크리스트, 개인 일정은 수정 */
const itemAction = (it) => it.action ?? (it.editable ? "수정" : null);

/** 폰 일간 보기 위 7일 띠. 점은 그날 일정의 색(최대 3개) */
export function WeekStrip({ anchor, items, holidays, onPick }) {
  const start = weekStart(anchor);
  const days = Array.from({ length: 7 }, (_, i) => addDays(start, i));
  const map = byDay(items, start, days[6]);
  const now = today();
  return (
    <div className="csc-strip" role="group" aria-label="날짜 선택">
      {days.map((d) => {
        const list = map[d] ?? [];
        const tone = holidays[d] || weekday(d) === 0 ? "sch-red" : weekday(d) === 6 ? "sch-blue" : "";
        const cls = ["csc-strip__day", d === anchor ? "is-selected" : "", d === now ? "is-today" : ""].filter(Boolean).join(" ");
        return (
          <button
            key={d}
            type="button"
            className={cls}
            aria-pressed={d === anchor}
            aria-label={`${dayLabel(d)}, 일정 ${list.length}건`}
            onClick={() => onPick(d)}
          >
            <span className={`csc-strip__wd ${d === anchor ? "" : tone}`}>{WEEKDAY_LABELS[weekday(d)]}</span>
            <span className="csc-strip__num">{Number(d.slice(8))}</span>
            <span className="csc-strip__dots" aria-hidden="true">
              {list.slice(0, DOTS).map((it) => (
                <span key={it.key} className={`sch-dot sch-tone--${itemTone(it)}`} />
              ))}
            </span>
          </button>
        );
      })}
    </div>
  );
}

/** 하루 일정 목록. 각 줄을 누르면 할 일(출석・운행・체크리스트・수정・자세히)로 */
export function DayList({ title, items, kindLabel, onOpen, empty, showBranch }) {
  return (
    <List title={title} titlePosition={title ? "outside" : undefined} empty={empty}>
      {items.map((it) => {
        const sub = [whenText(it), it.sub, showBranch ? it.branch_name : null].filter(Boolean).join(" · ");
        return (
          <ListItem
            key={it.key}
            leading={<ItemLead item={it} />}
            title={it.title}
            subtitle={sub}
            meta={kindLabel(it)}
            trailing={
              it.warning ? (
                <Tag size="sm" tone="warning" icon={LuTriangleAlert}>
                  수업 겹침
                </Tag>
              ) : it.cancelled ? (
                <Tag size="sm">휴강</Tag>
              ) : (
                itemAction(it)
              )
            }
            chevron
            onClick={() => onOpen(it)}
          />
        );
      })}
    </List>
  );
}

/** 주간: 날마다 목록(일정 없는 날은 한 줄) */
export function WeekList({ anchor, items, holidays, kindLabel, onOpen, showBranch }) {
  const start = weekStart(anchor);
  const days = Array.from({ length: 7 }, (_, i) => addDays(start, i));
  const map = byDay(items, start, days[6]);
  const now = today();
  return (
    <div className="ds-stack ds-stack--card">
      {days.map((d) => (
        <DayList
          key={d}
          title={`${dayLabel(d)}${d === now ? " · 오늘" : ""}${holidays[d] ? ` · ${holidays[d].join(", ")}` : ""}`}
          items={map[d] ?? []}
          kindLabel={kindLabel}
          onOpen={onOpen}
          empty="일정이 없습니다."
          showBranch={showBranch}
        />
      ))}
    </div>
  );
}

/** 원천 일정(현장 홍보・학원 일정 등) 보기 */
export function ItemViewModal({ item, onClose }) {
  return (
    <Modal open onClose={onClose} title={item.title} size="sm" actions={1} onConfirm={onClose} confirmProps={{ children: "닫기" }}>
      <DescriptionList
        items={[
          { label: "일시", value: `${dayLabel(item.start_date, true)} ${whenText(item)}` },
          ...(item.branch_name ? [{ label: "지점", value: item.branch_name }] : []),
          ...item.details,
        ]}
      />
    </Modal>
  );
}
