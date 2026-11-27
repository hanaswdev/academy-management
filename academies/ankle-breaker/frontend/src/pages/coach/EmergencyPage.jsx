import { useEffect, useState } from "react";
import { LuCar, LuHistory, LuHospital, LuPencil, LuPhone, LuPlus, LuShieldAlert, LuSiren, LuUserRound, LuWrench } from "react-icons/lu";
import { Banner, Button, EmptyState, IconButton, List, Loading, Tabs, TextField, nfc, useToast } from "../../design-system";
import { useApiData } from "../../hooks/useApiData";
import { api } from "../../utils/api";
import { formatDate } from "../../utils/format";
import { CallRow, ContactFormModal, ContactSheet, LogSheet, StudentRow } from "./EmergencyParts";
import "./emergency.css";

const CATEGORY_ICONS = { public: LuSiren, hospital: LuHospital, etc: LuPhone };

/** 코칭스태프 > 긴급연락처 (docs/specs/25_EMERGENCY.md). 현재 지점, 모바일 우선 */
export default function EmergencyPage() {
  const toast = useToast();
  const res = useApiData("/api/coach/emergency");
  const [tab, setTab] = useState("general");
  const [query, setQuery] = useState("");
  const [sheet, setSheet] = useState(null);
  const [form, setForm] = useState(null);
  const [logsOpen, setLogsOpen] = useState(false);
  const logs = useApiData(logsOpen ? "/api/coach/emergency/logs" : null);
  const d = res.data;

  if (res.loading && !d) return <Loading />;
  if (res.error && !d) return <EmptyState kind="error" title="긴급연락처를 불러오지 못했습니다" description={res.error} action={{ label: "다시 시도", onClick: res.reload }} />;

  const riders = d.shuttle.runs.reduce((n, r) => n + r.riders.length, 0);
  const players = d.competitions.reduce((n, c) => n + c.players.length, 0);
  const tabs = [
    { value: "general", label: "일반" },
    { value: "students", label: "내 학생", count: d.students.length },
    { value: "shuttle", label: "오늘 셔틀", count: riders },
    { value: "competition", label: "오늘 대회", count: players },
    { value: "vehicle", label: "차량" },
  ];
  const saved = (msg) => {
    setForm(null);
    toast({ tone: "success", message: msg });
    res.reload();
    if (logsOpen) logs.reload();
  };

  return (
    <div className="ds-stack ds-stack--card emc-page">
      <TextField type="search" aria-label="학생 이름 검색" placeholder="학생 이름 검색" value={query} onValueChange={(x) => setQuery(x ?? "")} />
      {query.trim() ? (
        <SearchResults query={query} onOpen={setSheet} />
      ) : (
        <>
          <Tabs variant="underline" label="긴급연락처 구역" items={tabs} value={tab} onChange={setTab} />
          {res.error && <Banner tone="error" title={res.error} action={{ label: "다시 시도", onClick: res.reload }} />}
          {tab === "general" && <GeneralTab g={d.general} onAdd={() => setForm({})} onEdit={(c) => setForm({ contact: c })} onLogs={() => setLogsOpen(true)} />}
          {tab === "students" && <StudentsTab students={d.students} manager={d.is_manager} onOpen={setSheet} />}
          {tab === "shuttle" && <ShuttleTab shuttle={d.shuttle} today={d.today} onOpen={setSheet} />}
          {tab === "competition" && <CompetitionTab competitions={d.competitions} onOpen={setSheet} />}
          {tab === "vehicle" && <VehicleTab v={d.vehicles} />}
        </>
      )}
      <ContactSheet student={sheet} onClose={() => setSheet(null)} />
      {form && <ContactFormModal contact={form.contact} categories={d.categories} onClose={() => setForm(null)} onSaved={saved} />}
      <LogSheet open={logsOpen} logs={logs} onClose={() => setLogsOpen(false)} />
    </div>
  );
}

function GeneralTab({ g, onAdd, onEdit, onLogs }) {
  const last = g.last_log;
  return (
    <div className="ds-stack ds-stack--section">
      <List title="원장・지점장・매니저" note="스태프 정보의 연락처" empty={<EmptyState size="sm" title="등록된 연락처가 없습니다" description={false} />}>
        {g.staff.map((s) => (
          <CallRow key={s.id} icon={LuUserRound} title={`${s.name} (${s.role_label})`} phone={s.phone} />
        ))}
      </List>
      <List
        title="공공기관・병원"
        actions={
          <span className="emc-trail">
            <Button variant="ghost" size="sm" icon={LuHistory} onClick={onLogs}>
              수정 이력
            </Button>
            <Button variant="secondary" size="sm" icon={LuPlus} onClick={onAdd}>
              추가
            </Button>
          </span>
        }
        note={last ? `지점 코치가 함께 관리. 마지막 ${last.action_label} ${formatDate(last.created_at)} ${last.staff_name ?? ""}` : "지점 코치가 함께 관리"}
        empty={<EmptyState size="sm" title="등록된 연락처가 없습니다" description={false} />}
      >
        {g.contacts.map((c) => (
          <CallRow
            key={c.id}
            icon={CATEGORY_ICONS[c.category]}
            title={c.name}
            subtitle={[c.phone, c.memo].filter(Boolean).join(" · ")}
            phone={c.phone}
            extra={<IconButton icon={LuPencil} label={`${c.name} 수정`} size="md" onClick={() => onEdit(c)} />}
          />
        ))}
      </List>
    </div>
  );
}

function StudentsTab({ students, manager, onOpen }) {
  return (
    <List
      title={manager ? "지점 수강생" : "내 학생"}
      note="누르면 보호자에게 전화(성인은 본인). 보호자가 여럿이면 선택"
      empty={<EmptyState size="sm" title="현재 수강 중인 학생이 없습니다" description={false} />}
    >
      {students.map((s) => (
        <StudentRow key={s.member_id} s={s} onOpen={onOpen} />
      ))}
    </List>
  );
}

function ShuttleTab({ shuttle, today, onOpen }) {
  if (!shuttle.runs.length) {
    return <EmptyState title="오늘 셔틀 운행이 없습니다" description={shuttle.available ? `${today} 기준` : "셔틀 운행표가 아직 없습니다"} />;
  }
  return (
    <div className="ds-stack ds-stack--section">
      {shuttle.runs.map((r, i) => (
        <List key={`${r.route_id}-${i}`} title={[r.depart_time && `${r.depart_time} 출발`, r.direction_label, r.vehicle_label].filter(Boolean).join(" · ")} empty={<EmptyState size="sm" title="탑승 학생이 없습니다" description={false} />}>
          {r.riders.map((s, j) => (
            <StudentRow key={`${s.member_id}-${j}`} s={s} onOpen={onOpen} />
          ))}
        </List>
      ))}
    </div>
  );
}

function CompetitionTab({ competitions, onOpen }) {
  if (!competitions.length) return <EmptyState title="오늘 열리는 대회・시합이 없습니다" description={false} />;
  return (
    <div className="ds-stack ds-stack--section">
      {competitions.map((c) => (
        <List key={c.id} title={`${c.type_label} · ${c.name}`} note={c.venue || undefined} empty={<EmptyState size="sm" title="참가 선수가 없습니다" description={false} />}>
          {c.players.map((p) => {
            const companions = p.companions.filter((x) => x.phone).map((x) => ({ label: `동반자 ${x.name}`, phone: x.phone, kind: "companion" }));
            return <StudentRow key={p.member_id} s={{ ...p, extras: [...p.extras, ...companions] }} onOpen={onOpen} />;
          })}
        </List>
      ))}
    </div>
  );
}

function VehicleTab({ v }) {
  if (!v.vehicles.length && !v.shops.length) return <EmptyState title="등록된 차량이 없습니다" description={false} />;
  return (
    <div className="ds-stack ds-stack--section">
      {v.vehicles.map((x) => (
        <List key={x.id} title={x.name}>
          {x.insurer_phone ? (
            <CallRow icon={LuShieldAlert} title={`사고접수 · ${x.insurer}`} subtitle={x.insurance_expired ? "보험 기간 만료 · 확인 필요" : undefined} phone={x.insurer_phone} />
          ) : (
            <CallRow icon={LuShieldAlert} title={x.insurer ? `사고접수 · ${x.insurer}` : "보험 정보 없음"} subtitle="사고접수 연락처 없음" />
          )}
          {x.shop_name && <CallRow icon={LuWrench} title={`정비 · ${x.shop_name}`} subtitle={x.shop_phone ? undefined : "연락처 없음"} phone={x.shop_phone} />}
        </List>
      ))}
      {v.shops.length > 0 && (
        <List title="정비업체">
          {v.shops.map((s) => (
            <CallRow key={s.id} icon={LuCar} title={s.name} subtitle={undefined} phone={s.phone} />
          ))}
        </List>
      )}
    </div>
  );
}

/** 학생 이름 검색(지점 전체 멤버) */
function SearchResults({ query, onOpen }) {
  const q = nfc(query.trim());
  const [state, setState] = useState({ q: "", data: null, error: null });
  useEffect(() => {
    let alive = true;
    const t = setTimeout(() => {
      api(`/api/coach/emergency/search?q=${encodeURIComponent(q)}`)
        .then(({ data }) => alive && setState({ q, data, error: null }))
        .catch((err) => alive && setState({ q, data: null, error: err.message }));
    }, 250);
    return () => {
      alive = false;
      clearTimeout(t);
    };
  }, [q]);
  if (state.error) return <Banner tone="error" title={state.error} />;
  if (state.q !== q || !state.data) return <Loading />;
  return (
    <List title="검색 결과" empty={<EmptyState size="sm" kind="no-result" title="일치하는 학생이 없습니다" description={false} />}>
      {state.data.map((s) => (
        <StudentRow key={s.member_id} s={s} onOpen={onOpen} />
      ))}
    </List>
  );
}
