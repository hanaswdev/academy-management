import { useState } from "react";
import { LuPlus } from "react-icons/lu";
import { useNavigate } from "react-router-dom";
import {
  Banner,
  Button,
  Card,
  Chip,
  Dropdown,
  Modal,
  PeriodNav,
  Switch,
  Tabs,
  useIsPhone,
  useToast,
} from "../../design-system";
import { kindMeta } from "../../constants/schedule";
import { useApiData } from "../../hooks/useApiData";
import { useAuth } from "../../hooks/useAuth";
import { api } from "../../utils/api";
import { MonthView } from "../schedule/CalendarViews";
import { addDays, dayLabel, monthOf, rangeOf, today, weekStart } from "../schedule/dates";
import "../schedule/SchedulePage.css";
import "./coach-schedule.css";
import { CompetitionPanel } from "./CoachScheduleCompetition";
import { PersonalFormModal, PersonalViewModal } from "./CoachScheduleForm";
import { DayList, ItemViewModal, WeekList, WeekStrip } from "./CoachScheduleViews";

const VIEWS = [
  { value: "day", label: "일간" },
  { value: "week", label: "주간" },
  { value: "month", label: "월간" },
];
const PERSONAL_LABELS = { coach_available: "레슨 가능", coach_off: "휴무", coach_etc: "기타" };

// 종류별 켜고 끄기・전 지점 보기는 사용자마다 이 브라우저에 기억한다
const storageKey = (staffId) => `ankle-breaker.coach-schedule.${staffId}`;
function loadPrefs(staffId) {
  try {
    return JSON.parse(localStorage.getItem(storageKey(staffId))) ?? {};
  } catch {
    return {};
  }
}
function savePrefs(staffId, prefs) {
  try {
    localStorage.setItem(storageKey(staffId), JSON.stringify(prefs));
  } catch {
    // 저장 못 해도 이번 화면에서는 그대로 쓴다
  }
}

/** 일간 보기도 주 띠를 그리므로 한 주를 받는다 */
const fetchRange = (view, anchor) => (view === "day" ? rangeOf("week", anchor) : rangeOf(view, anchor));
const navValue = (view, anchor) => (view === "month" ? monthOf(anchor) : view === "week" ? weekStart(anchor) : anchor);

/** 코칭스태프 > 일정 (docs/specs/23_COACH_SCHEDULE.md). 로그인한 코치 본인(매니저 이상은 다른 코치도)의 일정 */
export default function CoachSchedulePage() {
  const { session } = useAuth();
  const staffId = session.user.id;
  const navigate = useNavigate();
  const toast = useToast();
  const isPhone = useIsPhone();
  const now = today();
  const [view, setView] = useState(() => (isPhone ? "day" : "month"));
  const [anchor, setAnchor] = useState(now);
  const [selected, setSelected] = useState(now);
  const [coachId, setCoachId] = useState(null); // null = 나
  const [prefs, setPrefs] = useState(() => loadPrefs(staffId));
  const [competition, setCompetition] = useState(null);
  const [form, setForm] = useState(null); // {schedule?, defaultDate}
  const [viewItem, setViewItem] = useState(null);
  const [saveWarnings, setSaveWarnings] = useState([]);

  const allBranches = Boolean(prefs.all);
  const coachQuery = coachId ? `coach_id=${coachId}` : "";
  const options = useApiData(`/api/coach/schedule/options${coachQuery ? `?${coachQuery}` : ""}`);
  const range = fetchRange(view, anchor);
  const cal = useApiData(`/api/coach/schedule?from=${range.start}&to=${range.end}${allBranches ? "&all=1" : ""}${coachQuery ? `&${coachQuery}` : ""}`);

  const o = options.data;
  const kinds = o?.kinds ?? [];
  const isOn = (k) => prefs.kinds?.[k] ?? kinds.find((x) => x.key === k)?.default_on ?? true;
  const kindLabel = (it) => PERSONAL_LABELS[it.kind] ?? kinds.find((x) => x.key === it.group)?.label ?? "";
  const items = (cal.data?.items ?? []).filter((i) => isOn(i.group));
  const holidays = cal.data?.holidays ?? {};
  const canEdit = Boolean(o?.can_edit);
  const showBranch = allBranches && (o?.branches?.length ?? 0) > 1;

  const updatePrefs = (next) => {
    setPrefs(next);
    savePrefs(staffId, next);
  };
  const toggleKind = (k) => updatePrefs({ ...prefs, kinds: { ...prefs.kinds, [k]: !isOn(k) } });
  const reload = () => {
    cal.reload();
    options.reload();
  };

  const changeView = (v) => {
    setView(v);
    if (v !== "month") setAnchor(view === "month" ? selected : anchor);
  };
  const pickDay = (d) => {
    setSelected(d);
    if (!isPhone) {
      setView("day");
      setAnchor(d);
    }
  };

  // 줄을 누르면: 수업・레슨 → 출석(24), 셔틀 → 운행(21), 대회 → 상세・체크리스트, 개인 일정 → 수정(또는 보기)
  const open = (it) => {
    if (it.group === "competition") return setCompetition(it.source_id);
    if (it.group === "personal") {
      if (it.editable) return setForm({ schedule: it.personal });
      return setViewItem(it);
    }
    if (it.link) return navigate(it.link);
    return setViewItem(it);
  };

  const remove = async (schedule) => {
    const ok = await Modal.confirm({
      title: "개인 일정을 삭제할까요?",
      description: schedule.repeat_text ? `${schedule.repeat_text} 반복 일정이 모두 삭제됩니다.` : undefined,
      confirmTone: "error",
      confirmProps: { children: "삭제" },
    });
    if (!ok) return;
    try {
      await api(`/api/coach/schedule/personal/${schedule.id}`, { method: "DELETE" });
      setForm(null);
      toast({ tone: "success", message: "삭제했습니다." });
      reload();
    } catch (err) {
      toast({ tone: "error", message: err.message });
    }
  };

  const dayItems = items.filter((i) => i.start_date <= anchor && i.end_date >= anchor);
  const selectedItems = items.filter((i) => i.start_date <= selected && i.end_date >= selected);
  const warnings = [...new Set([...saveWarnings, ...(cal.data?.warnings ?? [])])];
  const loadError = options.error || cal.error;
  const coachName = o?.coach?.name;

  return (
    <div className="ds-stack ds-stack--card">
      {loadError && <Banner tone="error" title={loadError} action={{ label: "다시 시도", onClick: reload }} />}

      <div className="csc-toolbar">
        {o?.is_manager && (
          <Dropdown
            aria-label="코치"
            size="md"
            options={o.coaches.map((c) => ({ value: String(c.id), label: c.id === staffId ? `${c.name} (나)` : c.name }))}
            value={String(coachId ?? staffId)}
            onChange={(v) => {
              setCoachId(v && Number(v) !== staffId ? Number(v) : null);
              setSaveWarnings([]);
            }}
            className="csc-coach"
          />
        )}
        {(o?.branches?.length ?? 0) > 1 && (
          <Switch label="전 지점 보기" checked={allBranches} onChange={(v) => updatePrefs({ ...prefs, all: v })} />
        )}
        {canEdit && (
          <Button
            variant="primary"
            icon={LuPlus}
            className="csc-add"
            onClick={() => setForm({ schedule: null, defaultDate: view === "month" ? selected : anchor })}
          >
            개인 일정
          </Button>
        )}
      </div>

      {o && !o.is_self && (
        <Banner
          tone="info"
          title={`${coachName} 코치의 일정`}
          description={canEdit ? "원장은 다른 코치의 개인 일정을 수정할 수 있습니다." : "다른 코치의 개인 일정은 조회만 할 수 있습니다."}
        />
      )}
      {warnings.length > 0 && (
        <Banner
          tone="warning"
          title="휴무 시간에 담당 수업이 있습니다."
          description={warnings.join(" ")}
          onDismiss={saveWarnings.length ? () => setSaveWarnings([]) : undefined}
        />
      )}

      <div className="sch-kinds" role="group" aria-label="일정 종류 표시">
        {kinds.map((k) => (
          <Chip key={k.key} size="sm" selected={isOn(k.key)} check onClick={() => toggleKind(k.key)}>
            <span className={`sch-dot sch-tone--${kindMeta(k.key === "personal" ? "coach_available" : k.key).tone}`} aria-hidden="true" />
            {k.label}
          </Chip>
        ))}
      </div>

      <Card>
        <div className="ds-stack ds-stack--item">
          <div className="sch-calbar">
            <PeriodNav
              label="기간"
              mode={view === "day" && isPhone ? "week" : view}
              value={view === "day" && isPhone ? weekStart(anchor) : navValue(view, anchor)}
              onChange={(v) => {
                if (v.length === 7) setAnchor(`${v}-01`);
                else if (view === "day" && isPhone) setAnchor(v <= now && now <= addDays(v, 6) ? now : v);
                else setAnchor(v);
              }}
              today
              format={view === "day" && !isPhone ? (v) => dayLabel(v, true) : undefined}
            />
            <Tabs variant="segment" label="보기" items={VIEWS} value={view} onChange={changeView} />
          </div>

          {view === "day" && (
            <div className="ds-stack ds-stack--card">
              {isPhone && <WeekStrip anchor={anchor} items={items} holidays={holidays} onPick={setAnchor} />}
              {holidays[anchor] && <p className="sch-holiday-line">{holidays[anchor].join(", ")}</p>}
              <DayList
                title={`${dayLabel(anchor)}${anchor === now ? " · 오늘" : ""}`}
                items={dayItems}
                kindLabel={kindLabel}
                onOpen={open}
                empty={cal.loading ? "불러오는 중…" : "일정이 없습니다."}
                showBranch={showBranch}
              />
            </div>
          )}
          {view === "week" && (
            <WeekList anchor={anchor} items={items} holidays={holidays} kindLabel={kindLabel} onOpen={open} showBranch={showBranch} />
          )}
          {view === "month" && (
            <div className="ds-stack ds-stack--card">
              <MonthView anchor={anchor} items={items.map((i) => ({ ...i, end_time: i.end_time ?? "" }))} holidays={holidays} selected={selected} onOpen={open} onDay={pickDay} />
              {isPhone && (
                <DayList
                  title={dayLabel(selected)}
                  items={selectedItems}
                  kindLabel={kindLabel}
                  onOpen={open}
                  empty="일정이 없습니다."
                  showBranch={showBranch}
                />
              )}
            </div>
          )}
        </div>
      </Card>

      {competition && (
        <CompetitionPanel
          cid={competition}
          onClose={() => {
            setCompetition(null);
            cal.reload();
          }}
        />
      )}
      {form && o && (
        <PersonalFormModal
          schedule={form.schedule}
          coachId={o.coach.id}
          defaultDate={form.defaultDate ?? anchor}
          types={o.types}
          branches={o.branches}
          onClose={() => setForm(null)}
          onDelete={remove}
          onSaved={(data, isNew) => {
            setForm(null);
            setSaveWarnings(data.warnings ?? []);
            toast({
              tone: data.warnings?.length ? "warning" : "success",
              message: data.warnings?.length ? "저장했습니다. 휴무 시간에 담당 수업이 있습니다." : isNew ? "개인 일정을 등록했습니다." : "저장했습니다.",
            });
            reload();
          }}
        />
      )}
      {viewItem &&
        (viewItem.personal ? (
          <PersonalViewModal item={viewItem} onClose={() => setViewItem(null)} />
        ) : (
          <ItemViewModal item={viewItem} onClose={() => setViewItem(null)} />
        ))}
    </div>
  );
}
