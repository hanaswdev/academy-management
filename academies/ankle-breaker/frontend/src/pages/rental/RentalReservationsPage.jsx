import { useState } from "react";
import { LuPlus, LuSearch } from "react-icons/lu";
import { Banner, Button, Dropdown, PeriodNav, Status, Table, Tabs, Tag, TextField, formatTel, nfc, useToast } from "../../design-system";
import { PURPOSES, RES_STATUSES, RES_STATUS_OPTIONS, RES_STATUS_TONES, won } from "../../constants/rental";
import { useApiData } from "../../hooks/useApiData";
import ReservationDetailModal from "./ReservationDetailModal";
import ReservationFormModal from "./ReservationFormModal";
import "./RentalPage.css";

const ALL = "";
const VIEWS = [
  { value: "list", label: "목록" },
  { value: "week", label: "주간(코트별)" },
];
const WD = ["일", "월", "화", "수", "목", "금", "토"];
const pad = (n) => String(n).padStart(2, "0");
const fmt = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const addDays = (s, n) => {
  const d = new Date(`${s}T00:00`);
  d.setDate(d.getDate() + n);
  return fmt(d);
};
const weekStart = (s) => addDays(s, -new Date(`${s}T00:00`).getDay());
const lastDay = (ym) => {
  const [y, m] = ym.split("-").map(Number);
  return new Date(y, m, 0).getDate();
};
const dayLabel = (s) => `${s}(${WD[new Date(`${s}T00:00`).getDay()]})`;

/** 주간 보기: 줄 = 요일, 열 = 코트 */
function WeekGrid({ start, courts, rows, onOpen }) {
  const days = Array.from({ length: 7 }, (_, i) => addDays(start, i));
  const used = courts.filter((c) => c.is_active || rows.some((r) => r.court_id === c.id));
  const todayS = fmt(new Date());
  return (
    <div className="rental-week" role="table" aria-label="주간 예약">
      <div className="rental-week__row rental-week__head" role="row" style={{ "--cols": used.length }}>
        <span role="columnheader">날짜</span>
        {used.map((c) => (
          <span key={c.id} role="columnheader">
            {c.name}
          </span>
        ))}
      </div>
      {days.map((d) => (
        <div key={d} className={d === todayS ? "rental-week__row is-today" : "rental-week__row"} role="row" style={{ "--cols": used.length }}>
          <span role="rowheader" className="rental-week__day">
            {dayLabel(d).slice(5)}
          </span>
          {used.map((c) => (
            <span key={c.id} role="cell" className="rental-week__cell">
              {rows
                .filter((r) => r.rental_date === d && r.court_id === c.id)
                .map((r) => (
                  <button key={r.id} type="button" className={`rental-block is-${r.status}`} onClick={() => onOpen(r)}>
                    <span className="rental-block__time">
                      {r.start_time}~{r.end_time}
                    </span>
                    <span className="rental-block__name">{r.reservee_name}</span>
                  </button>
                ))}
            </span>
          ))}
        </div>
      ))}
    </div>
  );
}

/** 렌탈 > 예약현황 (docs/specs/10_RENTAL_RESERVATIONS.md). 현재 지점 */
export default function RentalReservationsPage() {
  const toast = useToast();
  const now = fmt(new Date());
  const [view, setView] = useState("list");
  const [month, setMonth] = useState(now.slice(0, 7));
  const [week, setWeek] = useState(weekStart(now));
  const [status, setStatus] = useState(ALL);
  const [q, setQ] = useState("");
  const [query, setQuery] = useState("");
  const [editing, setEditing] = useState(null); // {} | reservation
  const [viewing, setViewing] = useState(null);
  const options = useApiData("/api/rental/reservation-options");

  const range = view === "list" ? { from: `${month}-01`, to: `${month}-${lastDay(month)}` } : { from: week, to: addDays(week, 6) };
  const res = useApiData(
    `/api/rental/reservations?from=${range.from}&to=${range.to}${status ? `&status=${status}` : ""}${query ? `&q=${encodeURIComponent(query)}` : ""}`,
  );
  const rows = res.data ?? [];
  const flags = { deposit: rows.filter((r) => r.deposit_overdue).length, balance: rows.filter((r) => r.balance_overdue).length };

  const columns = [
    { key: "reservee_name", label: "예약자 이름", render: (r) => <span className="rental-strong">{r.reservee_name}</span> },
    { key: "reservee_phone", label: "연락처", render: (r) => formatTel(r.reservee_phone) },
    { key: "sport_name", label: "종목" },
    { key: "court_label", label: "코트" },
    { key: "headcount", label: "인원 수", align: "right", render: (r) => (r.headcount ? `${r.headcount}명` : "-") },
    { key: "when", label: "이용 일시", render: (r) => `${dayLabel(r.rental_date)} ${r.start_time}~${r.end_time}` },
    { key: "purpose", label: "용도", render: (r) => PURPOSES[r.purpose] },
    { key: "deposit_amount", label: "예약금", align: "right", render: (r) => won(r.deposit_amount) },
    { key: "total_amount", label: "총 가격", align: "right", render: (r) => won(r.total_amount) },
    { key: "method", label: "결제 방법", render: () => "오프라인" },
    {
      key: "status",
      label: "상태",
      render: (r) => (
        <span className="rental-two">
          <Status tone={RES_STATUS_TONES[r.status]}>{RES_STATUSES[r.status]}</Status>
          {r.deposit_overdue && (
            <Tag size="sm" tone="amber">
              예약금 미입금
            </Tag>
          )}
          {r.balance_overdue && (
            <Tag size="sm" tone="red">
              잔금 미수
            </Tag>
          )}
        </span>
      ),
    },
    { key: "note", label: "노트", render: (r) => r.note || "-" },
  ];

  const opts = options.data;
  const loadError = res.error || options.error;
  const refresh = () => res.reload();

  return (
    <div className="ds-stack ds-stack--card">
      {loadError && <Banner tone="error" title={loadError} action={{ label: "다시 시도", onClick: refresh }} />}
      <div className="rental-toolbar rental-toolbar--bar">
        <span className="rental-toolbar">
          <Tabs variant="segment" label="보기" items={VIEWS} value={view} onChange={setView} />
          {view === "list" ? (
            <PeriodNav label="달" mode="month" value={month} onChange={setMonth} today />
          ) : (
            <PeriodNav label="주" mode="week" value={week} onChange={setWeek} today />
          )}
        </span>
        <Button variant="primary" icon={LuPlus} onClick={() => setEditing({})} disabled={!opts}>
          예약 등록
        </Button>
      </div>
      <div className="rental-toolbar">
        <Dropdown aria-label="상태" options={[{ value: ALL, label: "전체 상태" }, ...RES_STATUS_OPTIONS]} value={status} onChange={setStatus} />
        <TextField
          aria-label="예약자 검색"
          icon={LuSearch}
          placeholder="이름・연락처 검색"
          value={q}
          onValueChange={setQ}
          onKeyDown={(e) => e.key === "Enter" && setQuery(nfc(q.trim()))}
          onBlur={() => setQuery(nfc(q.trim()))}
        />
        {flags.deposit > 0 && <Tag tone="amber">예약금 미입금 {flags.deposit}</Tag>}
        {flags.balance > 0 && <Tag tone="red">잔금 미수 {flags.balance}</Tag>}
      </div>

      {view === "list" ? (
        <Table label="대관 예약" columns={columns} rows={rows} rowKey={(r) => r.id} onRowClick={setViewing} empty={res.loading ? "불러오는 중…" : "이 기간에 예약이 없습니다."} />
      ) : (
        <WeekGrid start={week} courts={opts?.courts ?? []} rows={rows.filter((r) => r.status !== "cancelled")} onOpen={setViewing} />
      )}
      <p className="rental-note">
        예약완료 이후 예약은 학원일정에 표시되고(예약대기는 흐리게), 입금을 확인하면 대관료 수입으로 등록됩니다. 결제는 지금 오프라인(현장・계좌 입금)만 받고, 온라인 결제는 토스페이먼츠 연동 때 더합니다.
      </p>

      {editing && opts && (
        <ReservationFormModal
          reservation={editing.id ? editing : null}
          options={opts}
          defaultDate={view === "week" ? week : now}
          onClose={() => setEditing(null)}
          onSaved={(saved, isNew) => {
            setEditing(null);
            toast({ tone: "success", message: isNew ? `${saved.reservee_name} 예약을 등록했습니다.` : "저장했습니다." });
            refresh();
            if (!isNew) setViewing(saved);
          }}
        />
      )}
      {viewing && !editing && (
        <ReservationDetailModal
          key={viewing.id + viewing.status}
          reservation={viewing}
          onClose={() => setViewing(null)}
          onEdit={(r) => {
            setViewing(null);
            setEditing(r);
          }}
          onChanged={refresh}
        />
      )}
    </div>
  );
}
