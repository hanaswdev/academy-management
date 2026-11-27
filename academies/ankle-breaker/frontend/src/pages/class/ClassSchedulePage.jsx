import { useMemo, useState } from "react";
import { LuClock, LuPlus, LuPrinter } from "react-icons/lu";
import { Banner, Button, Card, Dropdown, PeriodNav, Popover, Tabs, useToast } from "../../design-system";
import { KIND_FILTERS } from "../../constants/classes";
import { useApiData } from "../../hooks/useApiData";
import { WEEKDAY_LABELS, addDays, today, weekStart } from "../schedule/dates";
import { SessionModal, SlotFormModal, ViewRangeModal } from "./ScheduleModals";
import "./ClassPage.css";

const MAX_LANES = 3;
const toMin = (hm) => {
  const [h, m] = hm.split(":").map(Number);
  return h * 60 + m;
};
const hm = (min) => `${String(Math.floor(min / 60)).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;

/** 하루의 수업을 겹침 묶음으로 나눠 칸(lane)을 준다. 묶음이 4칸 이상이면 3칸만 그리고 나머지는 +N. */
function layoutDay(items) {
  const sorted = [...items].sort((a, b) => toMin(a.start_time) - toMin(b.start_time) || toMin(b.end_time) - toMin(a.end_time));
  const placed = [];
  const overflows = [];
  let cluster = [];
  let clusterEnd = -1;
  const flush = () => {
    if (!cluster.length) return;
    const laneEnds = [];
    for (const it of cluster) {
      let lane = laneEnds.findIndex((end) => end <= toMin(it.start_time));
      if (lane < 0) lane = laneEnds.length;
      laneEnds[lane] = toMin(it.end_time);
      it.lane = lane;
    }
    const lanes = Math.min(laneEnds.length, MAX_LANES);
    const hidden = cluster.filter((it) => it.lane >= MAX_LANES);
    cluster.filter((it) => it.lane < MAX_LANES).forEach((it) => placed.push({ ...it, lanes }));
    if (hidden.length) overflows.push({ start: toMin(cluster[0].start_time), items: hidden });
    cluster = [];
    clusterEnd = -1;
  };
  for (const it of sorted) {
    if (cluster.length && toMin(it.start_time) >= clusterEnd) flush();
    cluster.push({ ...it });
    clusterEnd = Math.max(clusterEnd, toMin(it.end_time));
  }
  flush();
  return { placed, overflows };
}

const LESSON_TYPES = { hobby: "그룹레슨", advanced: "팀레슨", private: "개인레슨" };
const LESSON_TONES = { hobby: "blue", advanced: "purple", private: "green" };

function blockClass(s) {
  return ["cls-block", s.class_kind === "private" ? "is-private" : `is-${s.class_type}`, s.status === "cancelled" ? "is-cancelled" : ""].filter(Boolean).join(" ");
}

function Block({ s, vs, onOpen }) {
  const top = Math.max(0, toMin(s.start_time) - vs);
  const len = toMin(s.end_time) - Math.max(vs, toMin(s.start_time));
  return (
    <button
      type="button"
      className={blockClass(s)}
      style={{ "--top": top, "--len": len, "--lane": s.lane ?? 0, "--lanes": s.lanes ?? 1, ...(s.coach_color ? { "--coach": s.coach_color } : {}) }}
      aria-label={`${s.start_time} ${s.title}${s.status === "cancelled" ? " 휴강" : ""}`}
      onClick={(e) => {
        e.stopPropagation();
        onOpen(s.id);
      }}
    >
      <span className="cls-block__type" data-tone={LESSON_TONES[s.class_type] ?? "gray"}>
        {LESSON_TYPES[s.class_type] ?? s.class_type}
      </span>
      <span className="cls-block__title">{s.label ?? s.short_name}</span>
      <span className="cls-block__meta">{s.coach_name}</span>
      <span className="cls-block__count">{s.status === "cancelled" ? `휴강${s.cancel_reason ? ` · ${s.cancel_reason}` : ""}` : `(${s.enrolled}/${s.capacity ?? "-"})`}</span>
    </button>
  );
}

/** 수업관리 > 수업시간표 (docs/specs/17_CLASS_SCHEDULE.md). 현재 지점, 주 단위(일~토) */
export default function ClassSchedulePage() {
  const toast = useToast();
  const [week, setWeek] = useState(weekStart(today()));
  const [kind, setKind] = useState("");
  const [coachIds, setCoachIds] = useState([]);
  const [court, setCourt] = useState("");
  const [modal, setModal] = useState(null); // {kind: slot|session|change|range, ...}
  const end = addDays(week, 6);
  const qs = new URLSearchParams({ from: week, to: end, ...(kind ? { kind } : {}), ...(coachIds.length ? { coach_ids: coachIds.join(",") } : {}), ...(court ? { court_id: court } : {}) });
  const data = useApiData(`/api/class/schedule?${qs}`);
  const courts = useApiData("/api/class/courts");
  const classes = useApiData("/api/class/groups?active=1");
  const d = data.data;
  const days = Array.from({ length: 7 }, (_, i) => addDays(week, i));
  const vs = d ? toMin(d.settings.view_start) : 9 * 60;
  const ve = d ? toMin(d.settings.view_end) : 23 * 60;
  const rows = Math.max(1, Math.ceil((ve - vs) / 30));
  const byDay = useMemo(() => {
    const out = {};
    for (const day of days) out[day] = layoutDay((d?.sessions ?? []).filter((s) => s.date === day && toMin(s.end_time) > vs && toMin(s.start_time) < ve));
    return out;
  }, [d, week, vs, ve]); // eslint-disable-line react-hooks/exhaustive-deps
  const outside = (d?.sessions ?? []).filter((s) => toMin(s.end_time) <= vs || toMin(s.start_time) >= ve).length;
  const close = () => setModal(null);
  const reload = () => data.reload();

  const pickCell = (day, e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const row = Math.floor(((e.clientY - rect.top) / rect.height) * rows);
    const wd = ((new Date(`${day}T00:00`).getDay() + 6) % 7) + 1; // 1 월 ~ 7 일
    setModal({ kind: "slot", preset: { weekday: wd, start_time: hm(vs + row * 30), start_date: day >= today() ? day : today(), court_id: court } });
  };

  return (
    <div className="ds-stack ds-stack--card">
      {(data.error || courts.error) && <Banner tone="error" title={data.error || courts.error} action={{ label: "다시 시도", onClick: reload }} />}
      <div className="cls-toolbar cls-toolbar--bar">
        <span className="cls-toolbar">
          <PeriodNav label="주" mode="week" weekStart="sun" value={week} onChange={(v) => setWeek(weekStart(v))} today />
        </span>
        <span className="cls-toolbar">
          <Button variant="outline" icon={LuClock} onClick={() => d && setModal({ kind: "range" })}>
            표시 시간
          </Button>
          <Button variant="outline" icon={LuPrinter} onClick={() => d && printWeek(days, d, byDay, vs, ve)} disabled={!d}>
            인쇄
          </Button>
          <Button variant="primary" icon={LuPlus} onClick={() => setModal({ kind: "slot", preset: { court_id: court } })}>
            수업 배치
          </Button>
        </span>
      </div>
      <div className="cls-toolbar">
        <Tabs variant="segment" label="수업 종류" items={KIND_FILTERS} value={kind} onChange={setKind} />
        <Dropdown
          aria-label="코치"
          multiple
          allLabel="코치 전체"
          placeholder="코치 전체"
          options={(d?.coaches ?? []).map((c) => ({ value: String(c.id), label: c.name }))}
          value={coachIds}
          onChange={(x) => setCoachIds(x ?? [])}
        />
        <Dropdown aria-label="코트" options={[{ value: "", label: "코트 전체" }, ...(courts.data ?? []).map((c) => ({ value: String(c.id), label: `${c.parent_id ? "└ " : ""}${c.name}` }))]} value={court} onChange={(x) => setCourt(x ?? "")} />
      </div>
      {d && (
        <ul className="cls-legend" aria-label="코치 색상">
          {d.coaches.map((c) => (
            <li key={c.id} style={c.color ? { "--coach": c.color } : undefined}>
              <span className="cls-legend__dot" aria-hidden="true" />
              {c.name}
            </li>
          ))}
          <li className="cls-legend__private">
            <span className="cls-legend__box" aria-hidden="true" />
            개인 수업(표시만)
          </li>
        </ul>
      )}
      <Card flush>
        <div className="cls-week" style={{ "--rows": rows }}>
          <div className="cls-week__head">
            <span />
            {days.map((day, i) => {
              const hol = d?.holidays?.[day];
              return (
                <span key={day} className={`cls-week__day${i === 0 || hol ? " is-red" : ""}${day === (d?.today ?? today()) ? " is-today" : ""}`}>
                  <span className="cls-week__dow">{WEEKDAY_LABELS[i]}</span>
                  <span className="cls-week__date">{Number(day.slice(8))}</span>
                  {hol && <span className="cls-week__hol">{hol.join(", ")}</span>}
                </span>
              );
            })}
          </div>
          <div className="cls-week__body">
            <div className="cls-week__times" aria-hidden="true">
              {Array.from({ length: rows }, (_, r) => (
                <span key={r}>{(vs + r * 30) % 60 === 0 && r > 0 ? hm(vs + r * 30) : ""}</span>
              ))}
            </div>
            {days.map((day) => (
              <div
                key={day}
                className={`cls-week__col${day === (d?.today ?? today()) ? " is-today" : ""}`}
                role="button"
                tabIndex={-1}
                aria-label={`${day} 빈 칸: 수업 배치`}
                onClick={(e) => pickCell(day, e)}
              >
                {Array.from({ length: rows }, (_, r) => (
                  <span key={r} className={`cls-week__line${(vs + r * 30) % 60 === 0 ? " is-hour" : ""}`} />
                ))}
                {byDay[day]?.placed.map((s) => (
                  <Block key={s.id} s={s} vs={vs} onOpen={(id) => setModal({ kind: "session", id })} />
                ))}
                {byDay[day]?.overflows.map((o) => (
                  <Popover
                    key={o.start}
                    title={`${hm(o.start)} 수업 ${o.items.length}개 더`}
                    trigger={
                      <button type="button" className="cls-more" style={{ "--top": o.start - vs }} onClick={(e) => e.stopPropagation()} aria-label={`${hm(o.start)} 수업 ${o.items.length}개 더 보기`}>
                        +{o.items.length}
                      </button>
                    }
                  >
                    {({ close: closePop }) => (
                      <ul className="cls-more-list">
                        {o.items.map((s) => (
                          <li key={s.id}>
                            <button
                              type="button"
                              onClick={() => {
                                closePop();
                                setModal({ kind: "session", id: s.id });
                              }}
                            >
                              <span className="cls-strong">{s.start_time}</span> {s.title}
                              {s.status === "cancelled" ? " (휴강)" : ""}
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}
                  </Popover>
                ))}
              </div>
            ))}
          </div>
        </div>
      </Card>
      <p className="cls-note">
        빈 칸을 누르면 그 요일・시간으로 수업을 배치합니다. 수업 블록을 누르면 그 날짜의 수업 상세가 열립니다. 블록 색은 코치의 표시 색상이고, 개인 수업은 점선(표시만)입니다.
        {outside > 0 && ` 표시 시간 밖의 수업 ${outside}개는 보이지 않습니다.`}
      </p>

      {modal?.kind === "slot" && (
        <SlotFormModal
          preset={modal.preset}
          classes={classes.data ?? []}
          courts={courts.data ?? []}
          onClose={close}
          onSaved={(slot) => {
            close();
            toast({ tone: "success", message: `배치했습니다(${slot.session_count}회, ${slot.first_session ?? "-"}부터).` });
            reload();
          }}
        />
      )}
      {modal?.kind === "session" && (
        <SessionModal sessionId={modal.id} onClose={close} onChanged={reload} onChangeSlot={(s) => setModal({ kind: "change", session: s })} />
      )}
      {modal?.kind === "change" && (
        <SlotFormModal
          change={{ session: modal.session, slot: modal.session.slot }}
          classes={classes.data ?? []}
          courts={courts.data ?? []}
          onClose={close}
          onSaved={(slot) => {
            close();
            toast({ tone: "success", message: `배치를 바꿨습니다(${slot.start_date}부터 매주 ${slot.weekday_name} ${slot.start_time}).` });
            reload();
          }}
        />
      )}
      {modal?.kind === "range" && d && (
        <ViewRangeModal
          settings={d.settings}
          onClose={close}
          onSaved={() => {
            close();
            reload();
          }}
        />
      )}
    </div>
  );
}

/** 이번 주 시간표를 A4 가로로 인쇄한다(현재 필터, 수강생 정보 없음). 흑백에서도 구분되게 종류별 테두리를 다르게 한다. */
function printWeek(days, d, byDay, vs, ve) {
  const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const rows = Math.ceil((ve - vs) / 30);
  const head = days.map((day, i) => `<th>${WEEKDAY_LABELS[i]} ${Number(day.slice(5, 7))}/${Number(day.slice(8))}${d.holidays[day] ? `<br><small>${esc(d.holidays[day].join(", "))}</small>` : ""}</th>`).join("");
  const times = Array.from({ length: rows }, (_, r) => `<div class="t">${(vs + r * 30) % 60 === 0 ? hm(vs + r * 30) : ""}</div>`).join("");
  const cols = days
    .map((day) => {
      const blocks = byDay[day].placed
        .map((s) => {
          const top = ((Math.max(vs, toMin(s.start_time)) - vs) / (ve - vs)) * 100;
          const h = ((toMin(s.end_time) - Math.max(vs, toMin(s.start_time))) / (ve - vs)) * 100;
          const cls = s.status === "cancelled" ? "x" : s.class_kind === "private" ? "p" : s.class_type === "advanced" ? "a" : "h";
          return `<div class="b ${cls}" style="top:${top}%;height:${h}%;left:${(100 / s.lanes) * s.lane}%;width:${100 / s.lanes}%"><b>${esc(s.title)}</b><br>${s.start_time}~${s.end_time} · ${esc(s.court_name ?? "")}${s.status === "cancelled" ? " · 휴강" : ""}</div>`;
        })
        .join("");
      const more = byDay[day].overflows.map((o) => `<div class="m" style="top:${((o.start - vs) / (ve - vs)) * 100}%">+${o.items.length}</div>`).join("");
      return `<td><div class="c">${blocks}${more}</div></td>`;
    })
    .join("");
  const html = `<!doctype html><html lang="ko"><head><meta charset="utf-8"><title>수업시간표 ${days[0]} ~ ${days[6]}</title>
<style>@page{size:A4 landscape;margin:10mm}body{font-family:sans-serif;margin:0;color:#000;font-size:9px}h1{font-size:14px;margin:0 0 6px}
table{width:100%;border-collapse:collapse;table-layout:fixed}th{border:1px solid #000;padding:3px;font-size:10px}td{border:1px solid #000;padding:0;vertical-align:top}
td.tc{width:34px}.t{height:${100 / rows}%;font-size:8px;text-align:right;padding-right:2px}.c,.tw{position:relative;height:160mm}.tw{display:flex;flex-direction:column}
.b{position:absolute;box-sizing:border-box;padding:1px 2px;overflow:hidden;background:#fff;line-height:1.2}.h{border:1px solid #000}.a{border:2.5px double #000}.p{border:1px dashed #000}.x{border:1px dotted #777;color:#777;text-decoration:line-through}
.m{position:absolute;right:1px;font-weight:bold}.legend{margin-top:4px}</style></head><body>
<h1>수업시간표 ${days[0]} ~ ${days[6]}</h1>
<table><thead><tr><th class="tc"></th>${head}</tr></thead><tbody><tr><td class="tc"><div class="tw">${times}</div></td>${cols}</tr></tbody></table>
<p class="legend">테두리: 실선 hobby · 이중선 advanced(team) · 점선 개인 수업 · 흐린 점선과 취소선 휴강</p></body></html>`;
  const w = window.open("", "_blank");
  if (!w) return;
  w.document.write(html);
  w.document.close();
  w.focus();
  w.print();
}
