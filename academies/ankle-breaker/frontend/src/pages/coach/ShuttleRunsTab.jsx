import { useState } from "react";
import { Banner, EmptyState, List, ListItem, PeriodNav, SectionTitle, SkeletonPreset, Status, Tag } from "../../design-system";
import { useApiData } from "../../hooks/useApiData";
import ShuttleRunDetail from "./ShuttleRunDetail";
import { RUN_STATUS_TONES, WEEKDAY_LABELS, addDays, monday } from "./ShuttleUtils";

/** 운행 탭: 주간 띠(오늘 기본) → 그날 운행(내 운행 먼저) → 운행 상세.
 *  운행 = 셔틀 학생이 있는 수업 회차 × 방향(수업 전 등원・수업 뒤 하원). 코치는 본인 수업만, 원장・매니저는 전체 */
export default function ShuttleRunsTab({ options }) {
  const [day, setDay] = useState(options.today);
  const [open, setOpen] = useState(null); // 운행 { session_id, direction }
  const start = monday(day);
  const res = useApiData(`/api/coach/shuttle/week?start=${start}`);
  const days = res.data?.days ?? [];
  const runs = days.find((d) => d.date === day)?.runs ?? [];

  return (
    <div className="ds-stack ds-stack--card">
      <div className="mbr-toolbar">
        <PeriodNav label="주 선택" mode="week" weekStart="mon" value={start} onChange={(v) => setDay(v === monday(options.today) ? options.today : v)} today />
      </div>
      <div className="shu-week" role="group" aria-label="요일 선택">
        {Array.from({ length: 7 }, (_, i) => addDays(start, i)).map((d, i) => {
          const n = (days.find((x) => x.date === d)?.runs ?? []).filter((r) => !r.closure).length;
          const cls = ["shu-week__day", d === day && "is-selected", d === options.today && "is-today"].filter(Boolean).join(" ");
          return (
            <button key={d} type="button" className={cls} aria-pressed={d === day} aria-label={`${d} ${WEEKDAY_LABELS[i]}요일 운행 ${n}건`} onClick={() => setDay(d)}>
              <span className="shu-week__wd">{WEEKDAY_LABELS[i]}</span>
              <span className="shu-week__num">{Number(d.slice(8))}</span>
              <span className="shu-week__count">{n ? `${n}건` : ""}</span>
            </button>
          );
        })}
      </div>
      {res.error && <Banner tone="error" title={res.error} action={{ label: "다시 시도", onClick: res.reload }} />}
      <div className="ds-stack ds-stack--item">
        <SectionTitle title={`${day.slice(5).replace("-", ".")} (${WEEKDAY_LABELS[(new Date(`${day}T00:00`).getDay() + 6) % 7]}) 운행`} meta={`${runs.length}건`} />
        {!res.data && !res.error ? (
          <SkeletonPreset preset="list" rows={3} />
        ) : (
          <List
            variant="cards"
            empty={<EmptyState size="sm" title="이 날짜에 셔틀 운행이 없습니다." description="멤버 상세에서 수업에 셔틀을 등록하면 그 수업 회차가 운행으로 나옵니다." />}
          >
            {runs.map((r) => (
              <ListItem
                key={r.id}
                title={`${r.run_time} ${r.direction_label} · ${r.class_name}`}
                meta={`${r.rider_count}명`}
                subtitle={[r.closure && `휴원: ${r.closure}`, `${r.class_time} 수업 ${r.direction === "dropoff" ? "후" : "전"}`, r.locations_text, r.driver_name && `코치 ${r.driver_name}`, r.vehicle_label].filter(Boolean).join(" · ")}
                subMeta={r.closure ? <Status tone="gray">휴원</Status> : <Status tone={RUN_STATUS_TONES[r.run_status]}>{r.run_status_label}</Status>}
                chevron
                onClick={() => setOpen({ session_id: r.session_id, direction: r.direction })}
              >
                {(r.mine || r.warning) && (
                  <span className="shu-inline">
                    {r.mine && <Tag size="sm" tone="primary">내 운행</Tag>}
                    {r.warning && <Tag size="sm" tone="warning">정원 초과</Tag>}
                  </span>
                )}
              </ListItem>
            ))}
          </List>
        )}
      </div>
      {open && <ShuttleRunDetail sessionId={open.session_id} direction={open.direction} options={options} onClose={() => setOpen(null)} onChanged={res.reload} />}
    </div>
  );
}
