import { useState } from "react";
import { LuPlus, LuSearch } from "react-icons/lu";
import { Banner, Button, Dropdown, Status, Table, Tag, TextField, nfc, useToast } from "../../design-system";
import { STATES, STATE_OPTIONS, STATE_TONES, TYPES, TYPE_OPTIONS, won } from "../../constants/competition";
import { useApiData } from "../../hooks/useApiData";
import CompetitionDetailModal from "./CompetitionDetailModal";
import CompetitionFormModal from "./CompetitionFormModal";
import "./CompetitionPage.css";

const ALL = "";

/** 대회・시합 > 대회・시합 (docs/specs/12_COMPETITION_MATCHES.md). 학원 공통 */
export default function MatchesPage() {
  const toast = useToast();
  const thisYear = new Date().getFullYear();
  const [year, setYear] = useState(String(thisYear));
  const [type, setType] = useState(ALL);
  const [state, setState] = useState(ALL);
  const [q, setQ] = useState("");
  const [query, setQuery] = useState("");
  const [creating, setCreating] = useState(false);
  const [openId, setOpenId] = useState(null);
  const options = useApiData("/api/competition/options");
  const params = [year && `year=${year}`, type && `type=${type}`, state && `state=${state}`, query && `q=${encodeURIComponent(query)}`].filter(Boolean).join("&");
  const list = useApiData(`/api/competition/competitions?${params}`);

  const years = [thisYear + 1, thisYear, thisYear - 1, thisYear - 2].map((y) => ({ value: String(y), label: `${y}년` }));
  const columns = [
    { key: "type", label: "유형", render: (c) => <Tag size="sm" tone={c.type === "tournament" ? "purple" : "teal"}>{TYPES[c.type]}</Tag> },
    { key: "name", label: "대회(시합)명", render: (c) => <span className="comp-strong">{c.name}</span> },
    { key: "start_date", label: "시작일" },
    { key: "end_date", label: "종료일" },
    { key: "days", label: "기간(일)", align: "right" },
    { key: "venue", label: "장소", render: (c) => c.venue || "-" },
    { key: "staff_names", label: "인솔자", render: (c) => c.staff_names.join(", ") || "-" },
    { key: "opponent", label: "상대팀", render: (c) => c.opponent || "-" },
    { key: "fee", label: "참가비", align: "right", render: (c) => won(c.fee) },
    { key: "companion_fee", label: "동반자 참가비", align: "right", render: (c) => won(c.companion_fee) },
    { key: "player_count", label: "선수", align: "right", render: (c) => `${c.player_count}명` },
    {
      key: "state",
      label: "상태",
      render: (c) => (
        <span className="comp-two">
          <Status tone={STATE_TONES[c.state]}>{STATES[c.state]}</Status>
          {c.result_rank && <span className="comp-sub">{c.result_rank}</span>}
        </span>
      ),
    },
  ];

  return (
    <div className="ds-stack ds-stack--card">
      {list.error && <Banner tone="error" title={list.error} action={{ label: "다시 시도", onClick: list.reload }} />}
      <div className="comp-toolbar comp-toolbar--bar">
        <span className="comp-toolbar">
          <Dropdown aria-label="연도" options={[{ value: ALL, label: "전체 연도" }, ...years]} value={year} onChange={setYear} />
          <Dropdown aria-label="유형" options={[{ value: ALL, label: "전체 유형" }, ...TYPE_OPTIONS]} value={type} onChange={setType} />
          <Dropdown aria-label="상태" options={[{ value: ALL, label: "전체 상태" }, ...STATE_OPTIONS]} value={state} onChange={setState} />
          <TextField aria-label="검색" icon={LuSearch} placeholder="대회명・장소・상대팀" value={q} onValueChange={setQ} onKeyDown={(e) => e.key === "Enter" && setQuery(nfc(q.trim()))} onBlur={() => setQuery(nfc(q.trim()))} />
        </span>
        <Button variant="primary" icon={LuPlus} onClick={() => setCreating(true)} disabled={!options.data}>
          대회・시합 등록
        </Button>
      </div>
      <Table label="대회・시합" columns={columns} rows={list.data ?? []} rowKey={(c) => c.id} onRowClick={(c) => setOpenId(c.id)} empty={list.loading ? "불러오는 중…" : "대회・시합이 없습니다."} />
      <p className="comp-note">행을 누르면 기본 정보 / 일정・기록지 / 로스터・참가비 / 체크리스트를 봅니다. 일정은 담당 지점의 학원일정에, 참가비는 담당 지점의 수입으로 들어갑니다.</p>

      {creating && (
        <CompetitionFormModal
          options={options.data}
          onClose={() => setCreating(false)}
          onSaved={(saved) => {
            setCreating(false);
            toast({ tone: "success", message: `${saved.name}을(를) 등록했습니다.` });
            list.reload();
            setOpenId(saved.id);
          }}
        />
      )}
      {openId && <CompetitionDetailModal id={openId} options={options.data} onClose={() => setOpenId(null)} onChanged={list.reload} />}
    </div>
  );
}
