import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { LuPlus } from "react-icons/lu";
import { Banner, Button, Drawer, FilterBar, Pagination, Status, Table, Tabs, Tag, TextField, nfc, useToast } from "../../design-system";
import { MEMBER_STATUSES, MEMBER_STATUS_TONES, pct, tel, yn } from "../../constants/members";
import { useApiData } from "../../hooks/useApiData";
import MemberDetail from "./MemberDetail";
import MemberFormModal from "./MemberFormModal";
import "./MemberPage.css";

const FILTERS = ["all", "none", "trial", "trial_ended", "active", "ended"];
const PAGE_SIZES = [10, 20, 50, 100];
const ADULT_AGE = 19; // 미성년 = 만 19세 미만 (19_MEMBERS.md)

/** 멤버 상세 Drawer: 상세를 불러와 MemberDetail로 그린다. */
function MemberDrawer({ id, onClose, onChanged }) {
  const res = useApiData(`/api/member/members/${id}`);
  return (
    <Drawer open onClose={onClose} title={res.data ? res.data.name : "멤버"} size="lg">
      {res.error && <Banner tone="error" title={res.error} action={{ label: "다시 시도", onClick: res.reload }} />}
      {res.data ? <MemberDetail key={res.data.id} data={res.data} reload={res.reload} onChanged={onChanged} /> : !res.error && <p className="mbr-hint">불러오는 중…</p>}
    </Drawer>
  );
}

/** 회원관리 > 멤버・등록 (docs/specs/19_MEMBERS.md). 현재 지점 */
export default function MembersPage() {
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const [status, setStatus] = useState("all");
  const [q, setQ] = useState("");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(PAGE_SIZES[1]);
  const [adding, setAdding] = useState(false);
  const openId = params.get("member");
  const open = (id) => setParams(id ? { member: String(id) } : {}, { replace: true });
  const res = useApiData(`/api/member/members?page=${page}&page_size=${pageSize}${status !== "all" ? `&status=${status}` : ""}${query ? `&q=${encodeURIComponent(query)}` : ""}`);
  const d = res.data;
  const counts = d?.counts ?? {};

  // 한 멤버가 수업을 여러 개 들으면 수업별로 행을 나누고, 멤버 칸은 첫 행에만 쓴다.
  const rows = (d?.items ?? []).flatMap((m) => {
    const ens = m.enrollments.length ? m.enrollments : [null];
    return ens.map((e, i) => ({ key: `${m.id}-${e?.id ?? 0}`, m, e, first: i === 0 }));
  });
  const mcell = (fn) => (r) => (r.first ? fn(r.m) : "");
  const ecell = (fn) => (r) => (r.e ? fn(r.e) : "-");
  const columns = [
    { key: "name", label: "이름", render: mcell((m) => <span className="mbr-strong">{m.name}</span>) },
    { key: "age", label: "나이", align: "right", render: mcell((m) => (m.age != null && m.age < ADULT_AGE ? <Tag tone="amber" size="sm">{m.age} 미성년</Tag> : m.age ?? "-")) },
    { key: "phone", label: "연락처", render: mcell((m) => tel(m.phone)) },
    { key: "guardian_phone", label: "보호자 연락처", render: mcell((m) => tel(m.guardian_phone)) },
    { key: "relation", label: "관계", render: mcell((m) => m.guardian_relation ?? "-") },
    { key: "class", label: "수업", render: ecell((e) => e.label) },
    { key: "time", label: "시간", render: ecell((e) => e.time_text ?? "-") },
    { key: "count", label: "수업 횟수", align: "right", render: ecell((e) => `${e.done}/${e.total}`) },
    { key: "rate", label: "출석률", align: "right", render: ecell((e) => pct(e.attendance_rate)) },
    { key: "end", label: "수업 종료일", render: ecell((e) => e.end_date ?? "-") },
    { key: "shuttle", label: "셔틀 여부", render: mcell((m) => (m.status === "active" ? yn(m.shuttle) : "-")) },
    { key: "channel", label: "채널 가입", render: mcell((m) => yn(m.kakao_channel_joined)) },
    { key: "marketing", label: "마케팅 수신 동의", render: mcell((m) => yn(m.marketing_agreed_at)) },
    { key: "status", label: "상태", render: mcell((m) => <Status tone={MEMBER_STATUS_TONES[m.status]}>{MEMBER_STATUSES[m.status]}</Status>) },
  ];
  const search = () => {
    setPage(1);
    setQuery(nfc(q.trim()));
  };

  return (
    <div className="ds-stack ds-stack--card">
      {res.error && <Banner tone="error" title={res.error} action={{ label: "다시 시도", onClick: res.reload }} />}
      <Tabs
        variant="segment"
        label="상태"
        items={FILTERS.map((f) => ({ value: f, label: `${f === "all" ? "전체" : MEMBER_STATUSES[f]}${counts[f] != null ? ` ${counts[f]}` : ""}` }))}
        value={status}
        onChange={(v) => {
          setStatus(v);
          setPage(1);
        }}
      />
      <FilterBar
        search={
          <TextField
            type="search"
            aria-label="멤버 검색"
            placeholder="이름 · 연락처 · 보호자 연락처"
            value={q}
            onValueChange={(v) => {
              setQ(v ?? "");
              if (!v) {
                setPage(1);
                setQuery("");
              }
            }}
            onKeyDown={(e) => e.key === "Enter" && search()}
            onBlur={search}
          />
        }
        actions={
          <Button variant="primary" icon={LuPlus} onClick={() => setAdding(true)}>
            멤버 추가
          </Button>
        }
      />
      <Table label="멤버" columns={columns} rows={rows} rowKey={(r) => r.key} onRowClick={(r) => open(r.m.id)} empty={res.loading ? "불러오는 중…" : query ? `「${query}」 검색 결과가 없습니다.` : "멤버가 없습니다."} />
      {d && d.total > 0 && (
        <Pagination
          page={d.page}
          total={d.total}
          pageSize={d.page_size}
          pageSizeOptions={PAGE_SIZES}
          onChange={setPage}
          onPageSizeChange={(n) => {
            setPageSize(n);
            setPage(1);
          }}
          showTotal
        />
      )}
      <p className="mbr-note">상태는 수강 등록 기록으로 자동 계산합니다. 수업 횟수 = 진행한 회차 / 등록 회차, 출석률은 출석을 체크한 회차 기준입니다(시간표 수업 창에서 체크).</p>

      {adding && (
        <MemberFormModal
          onClose={() => setAdding(false)}
          onSaved={(m, sent) => {
            setAdding(false);
            if (sent?.error) toast({ tone: "warning", message: `${m.name} 멤버를 등록했습니다. 안내 메시지는 보내지 못했습니다: ${sent.error}` });
            else toast({ tone: "success", message: `${m.name} 멤버를 등록했습니다.` });
            res.reload();
            open(m.id);
          }}
        />
      )}
      {openId && <MemberDrawer key={openId} id={openId} onClose={() => open(null)} onChanged={res.reload} />}
    </div>
  );
}
