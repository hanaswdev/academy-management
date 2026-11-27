import { useState } from "react";
import { LuPlus } from "react-icons/lu";
import { Banner, Button, Card, Chip, Modal, PeriodNav, Tabs, useIsPhone, useToast } from "../../design-system";
import { kindMeta } from "../../constants/schedule";
import { useApiData } from "../../hooks/useApiData";
import { useAuth } from "../../hooks/useAuth";
import { api } from "../../utils/api";
import { ItemList, MonthView, WeekView } from "./CalendarViews";
import { EventDetailModal, ScopeModal } from "./EventDetailModal";
import EventFormModal from "./EventFormModal";
import { addDays, dayLabel, monthOf, rangeOf, today, weekStart } from "./dates";
import "./SchedulePage.css";

const VIEWS = [
  { value: "month", label: "월간" },
  { value: "week", label: "주간" },
  { value: "day", label: "일간" },
];
const UPCOMING_DAYS = 7;

// 종류별 켜고 끄기는 사용자마다 이 브라우저에 기억한다
const storageKey = (staffId) => `ankle-breaker.schedule.kinds.${staffId}`;
function loadToggles(staffId) {
  try {
    return JSON.parse(localStorage.getItem(storageKey(staffId))) ?? {};
  } catch {
    return {};
  }
}
function saveToggles(staffId, toggles) {
  try {
    localStorage.setItem(storageKey(staffId), JSON.stringify(toggles));
  } catch {
    // 저장 못 해도 이번 화면에서는 그대로 쓴다
  }
}

const navValue = (view, anchor) => (view === "month" ? monthOf(anchor) : view === "week" ? weekStart(anchor) : anchor);

/** 대시보드 > 학원일정 (docs/specs/29_SCHEDULE.md). 현재 지점의 모든 일정 */
export default function SchedulePage() {
  const { session } = useAuth();
  const staffId = session.user.id;
  const toast = useToast();
  const isPhone = useIsPhone();
  const now = today();
  const [view, setView] = useState("month");
  const [anchor, setAnchor] = useState(now);
  const [selected, setSelected] = useState(now);
  const [toggles, setToggles] = useState(() => loadToggles(staffId));
  const [detail, setDetail] = useState(null);
  const [scopeAsk, setScopeAsk] = useState(null); // {mode: edit|delete, item}
  const [form, setForm] = useState(null); // {event, scope, occurrence, defaultDate}

  const range = rangeOf(view, anchor);
  const cal = useApiData(`/api/schedule?from=${range.start}&to=${range.end}`);
  const soon = useApiData(`/api/schedule?from=${now}&to=${addDays(now, UPCOMING_DAYS)}`);
  const options = useApiData("/api/schedule/options");

  const kinds = cal.data?.kinds ?? soon.data?.kinds ?? [];
  const kindLabel = (k) => kinds.find((x) => x.key === k)?.label ?? "";
  const isOn = (k) => toggles[k] ?? kinds.find((x) => x.key === k)?.default_on ?? true;
  const visible = (cal.data?.items ?? []).filter((i) => isOn(i.kind));
  const soonItems = (soon.data?.items ?? []).filter((i) => isOn(i.kind));
  const todayItems = soonItems.filter((i) => i.start_date <= now && i.end_date >= now);
  const upcoming = soonItems.filter((i) => i.start_date > now);
  const holidays = cal.data?.holidays ?? {};

  const toggle = (k) => {
    const next = { ...toggles, [k]: !isOn(k) };
    setToggles(next);
    saveToggles(staffId, next);
  };
  const reload = () => {
    cal.reload();
    soon.reload();
  };

  const pickDay = (d) => {
    setSelected(d);
    if (!isPhone) {
      setView("day");
      setAnchor(d);
    }
  };
  const changeView = (v) => {
    setView(v);
    setAnchor(view === "month" && v !== "month" && monthOf(selected) === monthOf(anchor) ? selected : anchor);
  };

  // 수정・삭제 흐름: 반복 일정이면 범위를 먼저 묻는다
  const startEdit = (item) => {
    setDetail(null);
    if (item.event.repeat_rule !== "none") setScopeAsk({ mode: "edit", item });
    else setForm({ event: item.event, scope: "all" });
  };
  const remove = async (item, scope) => {
    const query = item.event.repeat_rule !== "none" ? `?scope=${scope}&date=${item.occurrence_date}` : "";
    try {
      await api(`/api/schedule-events/${item.source_id}${query}`, { method: "DELETE" });
      toast({ tone: "success", message: "일정을 삭제했습니다." });
      reload();
    } catch (err) {
      toast({ tone: "error", message: err.message });
    }
  };
  const startDelete = async (item) => {
    setDetail(null);
    if (item.event.repeat_rule !== "none") {
      setScopeAsk({ mode: "delete", item });
      return;
    }
    const ok = await Modal.confirm({
      title: `${item.title} 일정을 삭제할까요?`,
      confirmTone: "error",
      confirmProps: { children: "삭제" },
    });
    if (ok) remove(item, "all");
  };
  const onScope = (scope) => {
    const { mode, item } = scopeAsk;
    setScopeAsk(null);
    if (mode === "delete") remove(item, scope);
    else setForm({ event: item.event, scope, occurrence: item.occurrence_date });
  };

  const selectedItems = visible.filter((i) => i.start_date <= selected && i.end_date >= selected);
  const dayItems = visible.filter((i) => i.start_date <= anchor && i.end_date >= anchor);
  const loadError = cal.error || soon.error;

  return (
    <div className="ds-stack ds-stack--card">
      {loadError && <Banner tone="error" title={loadError} action={{ label: "다시 시도", onClick: reload }} />}

      <div className="sch-toolbar">
        <div className="sch-kinds" role="group" aria-label="일정 종류 표시">
          {kinds.map((k) => (
            <Chip key={k.key} size="sm" selected={isOn(k.key)} check onClick={() => toggle(k.key)}>
              <span className={`sch-dot sch-tone--${kindMeta(k.key).tone}`} aria-hidden="true" />
              {k.label}
            </Chip>
          ))}
        </div>
        <Button variant="primary" icon={LuPlus} onClick={() => setForm({ event: null, defaultDate: view === "month" ? selected : anchor })}>
          일정 등록
        </Button>
      </div>

      <div className="sch-layout">
        <Card>
          <div className="ds-stack ds-stack--item">
            <div className="sch-calbar">
              <PeriodNav
                label="기간"
                mode={view}
                value={navValue(view, anchor)}
                onChange={(v) => setAnchor(v.length === 7 ? `${v}-01` : v)}
                today
                format={view === "day" ? (v) => dayLabel(v, true) : undefined}
              />
              <Tabs variant="segment" label="보기" items={VIEWS} value={view} onChange={changeView} />
            </div>
            {view === "month" && (
              <MonthView anchor={anchor} items={visible} holidays={holidays} selected={selected} onOpen={setDetail} onDay={pickDay} />
            )}
            {view === "week" && <WeekView anchor={anchor} items={visible} holidays={holidays} onOpen={setDetail} onDay={pickDay} />}
            {view === "day" && (
              <div className="ds-stack ds-stack--item">
                {holidays[anchor] && <p className="sch-holiday-line">{holidays[anchor].join(", ")}</p>}
                <ItemList items={dayItems} onOpen={setDetail} empty={cal.loading ? "불러오는 중…" : "일정이 없습니다."} />
              </div>
            )}
          </div>
        </Card>

        <aside className="ds-stack ds-stack--card" aria-label="오늘과 다가오는 일정">
          {isPhone && view === "month" && (
            <ItemList
              title={dayLabel(selected)}
              titlePosition="outside"
              items={selectedItems}
              onOpen={setDetail}
              empty="일정이 없습니다."
            />
          )}
          <ItemList title={`오늘 · ${dayLabel(now)}`} titlePosition="outside" items={todayItems} onOpen={setDetail} empty="오늘 일정이 없습니다." />
          <ItemList
            title={`다가오는 ${UPCOMING_DAYS}일`}
            titlePosition="outside"
            items={upcoming}
            onOpen={setDetail}
            empty="다가오는 일정이 없습니다."
            dateMeta
          />
        </aside>
      </div>

      {detail && (
        <EventDetailModal
          item={detail}
          kindLabel={kindLabel(detail.kind)}
          onClose={() => setDetail(null)}
          onEdit={startEdit}
          onDelete={startDelete}
        />
      )}
      {scopeAsk && <ScopeModal mode={scopeAsk.mode} onClose={() => setScopeAsk(null)} onConfirm={onScope} />}
      {form && (
        <EventFormModal
          {...form}
          options={options.data}
          onClose={() => setForm(null)}
          onSaved={(saved, isNew) => {
            setForm(null);
            toast({ tone: "success", message: isNew ? `${saved.title} 일정을 등록했습니다.` : "저장했습니다." });
            reload();
          }}
        />
      )}
    </div>
  );
}
