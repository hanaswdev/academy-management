import { useState } from "react";
import { Banner, Dropdown, SectionTitle, Status, Table } from "../../design-system";
import { UNIFORM_STATUSES, UNIFORM_STATUS_TONES } from "../../constants/uniform";
import { useApiData } from "../../hooks/useApiData";
import "./UniformPage.css";

const DIGITS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];

/** 등번호 조회: 10 × 10 표(세로 십의 자리, 가로 일의 자리), 출생 연도 범위 필터 */
export default function NumbersTab() {
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [picked, setPicked] = useState(null);
  const res = useApiData(`/api/uniform/numbers?${from ? `from=${from}&` : ""}${to ? `to=${to}` : ""}`);
  const d = res.data;
  const thisYear = new Date().getFullYear();
  const lo = Math.min(d?.year_min ?? thisYear - 20, thisYear - 20);
  const years = Array.from({ length: thisYear - lo + 1 }, (_, i) => String(thisYear - i));
  const yearOptions = (none) => [{ value: "", label: none }, ...years.map((y) => ({ value: y, label: `${y}년생` }))];
  const cell = picked != null && d ? d.cells[picked] : null;

  return (
    <div className="ds-stack ds-stack--card">
      {res.error && <Banner tone="error" title={res.error} action={{ label: "다시 시도", onClick: res.reload }} />}
      <div className="mbr-toolbar">
        <span className="mbr-inline">
          <Dropdown aria-label="출생 연도 시작" options={yearOptions("처음부터")} value={from} onChange={(v) => setFrom(v ?? "")} />
          <span className="mbr-hint">~</span>
          <Dropdown aria-label="출생 연도 끝" options={yearOptions("끝까지")} value={to} onChange={(v) => setTo(v ?? "")} />
        </span>
        <span className="mbr-legend">
          <span><span className="unf-swatch" data-state="used" />사용(전달완료)</span>
          <span><span className="unf-swatch" data-state="reserved" />예약(신청 중)</span>
          <span><span className="unf-swatch" />비어 있음</span>
        </span>
      </div>
      <div className="unf-grid" role="grid" aria-label="등번호 사용 현황">
        <span className="unf-grid__corner" aria-hidden="true" />
        {DIGITS.map((o) => (
          <span key={`h${o}`} className="unf-grid__head" role="columnheader">{o}</span>
        ))}
        {DIGITS.map((t) => [
          <span key={`r${t}`} className="unf-grid__head" role="rowheader">{t}0</span>,
          ...DIGITS.map((o) => {
            const n = t * 10 + o;
            const c = d?.cells[n];
            const state = c?.used ? "used" : c?.reserved ? "reserved" : undefined;
            const total = (c?.used ?? 0) + (c?.reserved ?? 0);
            return (
              <button
                key={n}
                type="button"
                role="gridcell"
                className={`unf-grid__cell${picked === n ? " is-picked" : ""}`}
                data-state={state}
                aria-pressed={picked === n}
                aria-label={`${n}번${total ? ` ${total}명` : " 비어 있음"}`}
                onClick={() => setPicked(n)}
              >
                <span className="unf-grid__num">{n}</span>
                {total > 0 && <span className="unf-grid__count">{total}명</span>}
              </button>
            );
          }),
        ])}
      </div>
      <p className="mbr-note">지점 단위입니다. 00번은 0번과 같은 칸입니다. 사용 = 전달완료한 유니폼, 예약 = 입금전~입고완료 신청. 칸을 누르면 그 번호를 쓰는 멤버를 봅니다.</p>
      {cell && (
        <div className="ds-stack ds-stack--item">
          <SectionTitle title={`${cell.number}번 사용 멤버`} />
          <Table
            label={`${cell.number}번 사용 멤버`}
            columns={[
              { key: "name", label: "이름", render: (u) => <span className="mbr-strong">{u.name}</span> },
              { key: "birth_year", label: "생년", render: (u) => u.birth_year ?? "-" },
              { key: "lettering", label: "레터링", render: (u) => u.lettering },
              { key: "enrolled", label: "수강여부", render: (u) => (u.enrolled ? "수강중" : "-") },
              { key: "status", label: "유니폼", render: (u) => <Status tone={UNIFORM_STATUS_TONES[u.status]}>{UNIFORM_STATUSES[u.status]}</Status> },
            ]}
            rows={cell.members}
            rowKey={(u) => u.request_id}
            empty="이 번호를 쓰는 멤버가 없습니다."
          />
        </div>
      )}
    </div>
  );
}
