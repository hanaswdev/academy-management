import { useState } from "react";
import { EmptyState, List, ListItem, Loading, PeriodNav, Progress, Tabs, Tag, useIsPhone } from "../../design-system";
import { FREQUENCIES } from "../../constants/facility";
import { useApiData } from "../../hooks/useApiData";
import { CheckDetail, FacilityPanel } from "./FacilityCheckSheet";
import { STATUS_LABELS, STATUS_TONES, checkedText } from "./FacilityInspectionUtils";

const MODES = [
  { value: "day", label: "일" },
  { value: "week", label: "주" },
  { value: "month", label: "월" },
];

function mondayOf(ymd) {
  const d = new Date(`${ymd}T00:00:00`);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return d.toLocaleDateString("sv-SE");
}

/** 이력 탭: 날짜・주・달을 골라 항목별 체크 현황. 매니저는 월간 장소별 완료율 */
export default function FacilityHistory({ today, isManager }) {
  const isPhone = useIsPhone();
  const [mode, setMode] = useState("day");
  const [values, setValues] = useState({ day: today, week: mondayOf(today), month: today.slice(0, 7) });
  const [open, setOpen] = useState(null);
  const value = values[mode];
  const hist = useApiData(`/api/coach/facility/history?mode=${mode}&value=${value}`);
  const stats = useApiData(isManager && mode === "month" ? `/api/coach/facility/stats?month=${value}` : null);
  const h = hist.data;

  const row = (it, key) => (
    <ListItem
      key={key}
      title={it.title}
      meta={it.check ? checkedText(it.check, it.check.check_date) : undefined}
      subtitle={
        it.check?.note || (it.frequency !== "daily" && mode === "day" ? FREQUENCIES[it.frequency] : undefined) || undefined
      }
      subMeta={
        <Tag size="sm" tone={STATUS_TONES[it.status]}>
          {STATUS_LABELS[it.status]}
          {it.check?.late ? " · 지연" : ""}
        </Tag>
      }
      onClick={it.check ? () => setOpen(it) : undefined}
    />
  );

  return (
    <div className="ds-stack ds-stack--section">
      <div className="ds-stack ds-stack--item">
        <div className="fi-history-bar">
          <Tabs variant="segment" size="sm" label="기간 단위" items={MODES} value={mode} onChange={setMode} />
          <PeriodNav
            label="기간"
            mode={mode}
            weekStart="mon"
            value={value}
            max={today}
            onChange={(v) => setValues((s) => ({ ...s, [mode]: v }))}
            today
            fullWidth={isPhone}
            size="sm"
          />
        </div>
        {h && (
          <div className="ds-row ds-row--wrap" aria-label="요약">
            <Tag tone="green">완료 {h.summary.ok}</Tag>
            <Tag tone="red">이상 있음 {h.summary.issue}</Tag>
            <Tag tone="amber">미완료 {h.summary.missed}</Tag>
            {h.summary.open > 0 && <Tag>진행 중 {h.summary.open}</Tag>}
          </div>
        )}
      </div>

      <Loading loading={hist.loading && !h} type="skeleton" preset="list">
        {hist.error && <EmptyState kind="error" title="이력을 불러오지 못했습니다" description={hist.error} />}
        {h && (
          <div className="ds-stack ds-stack--section">
            {h.groups.length === 0 && h.others.length === 0 && (
              <EmptyState title="점검 기록이 없습니다" description="이 기간에 해야 할 점검 항목이 없습니다." />
            )}
            {h.groups.map((g) => (
              <List key={g.location_id} title={g.name}>
                {g.items.map((it) => row(it, it.id))}
              </List>
            ))}
            {h.others.length > 0 && (
              <List title="그날 한 매주 · 매월 · 수시 체크">{h.others.map((it) => row(it, `o${it.check.id}`))}</List>
            )}
            {stats.data && (
              <List
                title="장소별 완료율"
                note="끝난 주기와 이미 끝낸 진행 중 주기 기준"
                empty={<EmptyState size="sm" title="집계할 점검이 없습니다" />}
              >
                {stats.data.locations.map((l) => (
                  <ListItem key={l.location_id} title={l.name}>
                    <Progress
                      size="sm"
                      value={l.rate ?? 0}
                      tone={l.rate >= 90 ? "success" : l.rate >= 60 ? "warning" : "error"}
                      label={`${l.done} / ${l.expected}${l.issue ? ` · 이상 ${l.issue}` : ""}`}
                    />
                  </ListItem>
                ))}
              </List>
            )}
          </div>
        )}
      </Loading>

      {open && (
        <FacilityPanel open onClose={() => setOpen(null)} title={open.title}>
          <CheckDetail check={open.check} day={open.check.check_date} />
        </FacilityPanel>
      )}
    </div>
  );
}
