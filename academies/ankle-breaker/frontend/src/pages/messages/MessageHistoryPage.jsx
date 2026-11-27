import { useState } from "react";
import { LuRefreshCw, LuSearch } from "react-icons/lu";
import { Banner, Button, Card, DatePicker, Dropdown, Pagination, Stat, Status, Table, Tag, TextField, nfc, useToast } from "../../design-system";
import { CHANNEL_TONES, LOG_CHANNELS, LOG_CHANNEL_OPTIONS, LOG_STATUSES, LOG_STATUS_OPTIONS, LOG_STATUS_TONES } from "../../constants/messages";
import { useApiData } from "../../hooks/useApiData";
import { api } from "../../utils/api";
import LogDetailModal from "./LogDetailModal";
import { SetupBanner } from "./MessageTemplatesPage";
import "./MessagesPage.css";

const ALL = "";
const PAGE_SIZE = 20;
const day = (d) => d.toLocaleDateString("sv-SE");
const lastWeek = () => {
  const end = new Date();
  const start = new Date();
  start.setDate(start.getDate() - 6);
  return { start: day(start), end: day(end) };
};
const dt = (s) => (s ? new Date(s).toLocaleString("ko-KR", { month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" }) : "-");

/** 메시지 > 발송현황 (docs/specs/26_MESSAGE_HISTORY.md). 현재 지점의 발송 기록 */
export default function MessageHistoryPage() {
  const toast = useToast();
  const [range, setRange] = useState(lastWeek);
  const [filters, setFilters] = useState({ channel: ALL, trigger_code: ALL, status: ALL });
  const [q, setQ] = useState("");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [detail, setDetail] = useState(null);
  const [refreshing, setRefreshing] = useState(false);
  const opts = useApiData("/api/messages/options");
  const templates = useApiData("/api/messages/templates");
  const filterQ = Object.entries({ ...filters, q: query })
    .filter(([, v]) => v)
    .map(([k, v]) => `&${k}=${encodeURIComponent(v)}`)
    .join("");
  const logs = useApiData(`/api/messages/logs?from=${range.start}&to=${range.end}${filterQ}&page=${page}&size=${PAGE_SIZE}`);
  const data = logs.data;
  const st = data?.stats;

  const setFilter = (k) => (v) => {
    setFilters((f) => ({ ...f, [k]: v ?? ALL }));
    setPage(1);
  };
  const refresh = async () => {
    setRefreshing(true);
    try {
      const { data: r } = await api("/api/messages/logs/refresh", { method: "POST" });
      toast({ tone: "success", message: r.updated ? `${r.updated}건의 결과를 받았습니다.` : "새로 바뀐 결과가 없습니다." });
      logs.reload();
    } catch (err) {
      toast({ tone: "error", message: err.message });
    } finally {
      setRefreshing(false);
    }
  };
  const open = async (row) => {
    try {
      const { data: full } = await api(`/api/messages/logs/${row.id}`);
      setDetail(full);
    } catch (err) {
      toast({ tone: "error", message: err.message });
    }
  };

  const columns = [
    { key: "created_at", label: "발송 일시", render: (l) => dt(l.sent_at ?? l.created_at) },
    { key: "recipient_name", label: "수신자", render: (l) => l.recipient_name || "-" },
    { key: "recipient_phone", label: "수신 번호", render: (l) => <span className="msg-code">{l.recipient_phone || "-"}</span> },
    { key: "channel", label: "종류", render: (l) => <Tag size="sm" tone={CHANNEL_TONES[l.channel]}>{LOG_CHANNELS[l.channel]}</Tag> },
    {
      key: "template_title",
      label: "템플릿(트리거)",
      render: (l) => (
        <span className="msg-two">
          <span>{l.template_title ?? "-"}</span>
          <span className="msg-sub msg-code">{l.trigger_code}</span>
        </span>
      ),
    },
    { key: "source", label: "관련 기록", render: (l) => (l.source_type ? `${l.source_type} #${l.source_id}` : l.is_test ? "테스트" : "-") },
    { key: "status", label: "상태", render: (l) => <Status tone={LOG_STATUS_TONES[l.status]}>{LOG_STATUSES[l.status]}</Status> },
    { key: "fail_reason", label: "실패 사유", render: (l) => l.fail_reason || "-" },
    { key: "fallback_status", label: "대체 발송", render: (l) => (l.fallback_status ? (l.fallback_status === "sent" ? "문자 성공" : "문자 실패") : "-") },
    { key: "sent_by_name", label: "발송자" },
  ];

  return (
    <div className="ds-stack ds-stack--section">
      <SetupBanner setup={opts.data?.setup} />
      {logs.error && <Banner tone="error" title={logs.error} action={{ label: "다시 시도", onClick: logs.reload }} />}

      <div className="msg-toolbar msg-toolbar--bar">
        <DatePicker
          aria-label="기간"
          mode="range"
          value={range}
          onChange={(v) => {
            if (v?.start && v?.end) {
              setRange({ start: v.start, end: v.end });
              setPage(1);
            }
          }}
        />
        <Button variant="outline" icon={LuRefreshCw} onClick={refresh} loading={refreshing}>
          결과 새로 고침
        </Button>
      </div>

      <div className="msg-kpis">
        <Card>
          <Stat label="발송 건수" value={(st?.total ?? 0).toLocaleString()} unit="건" />
        </Card>
        <Card>
          <Stat label="성공률" value={st?.success_rate == null ? "-" : st.success_rate} unit={st?.success_rate == null ? undefined : "%"} />
        </Card>
        <Card>
          <Stat
            label="종류별"
            value={
              st && Object.keys(st.by_channel).length
                ? Object.entries(st.by_channel)
                    .map(([k, n]) => `${LOG_CHANNELS[k]} ${n}`)
                    .join(" · ")
                : "-"
            }
          />
        </Card>
        <Card>
          <Stat label="예상 비용" value={(st?.estimated_cost ?? 0).toLocaleString()} unit="원" />
        </Card>
      </div>

      <section className="ds-stack ds-stack--item" aria-label="발송 목록">
        <div className="msg-toolbar">
          <Dropdown aria-label="메시지 종류" options={[{ value: ALL, label: "전체 종류" }, ...LOG_CHANNEL_OPTIONS]} value={filters.channel} onChange={setFilter("channel")} />
          <Dropdown
            aria-label="템플릿"
            searchable
            options={[{ value: ALL, label: "전체 템플릿" }, ...(templates.data ?? []).map((t) => ({ value: t.trigger_code, label: t.title }))]}
            value={filters.trigger_code}
            onChange={setFilter("trigger_code")}
          />
          <Dropdown aria-label="상태" options={[{ value: ALL, label: "전체 상태" }, ...LOG_STATUS_OPTIONS]} value={filters.status} onChange={setFilter("status")} />
          <TextField
            aria-label="수신자 검색"
            icon={LuSearch}
            placeholder="이름・번호 검색"
            value={q}
            onValueChange={setQ}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                setQuery(nfc(q.trim()));
                setPage(1);
              }
            }}
            onBlur={() => {
              setQuery(nfc(q.trim()));
              setPage(1);
            }}
          />
        </div>
        <Table
          label="발송 목록"
          columns={columns}
          rows={data?.items ?? []}
          rowKey={(l) => l.id}
          onRowClick={open}
          empty={logs.loading ? "불러오는 중…" : "이 기간에 보낸 메시지가 없습니다."}
        />
        {data && data.total > PAGE_SIZE && <Pagination page={page} total={data.total} pageSize={PAGE_SIZE} onChange={setPage} showTotal />}
        <p className="msg-note">수신 번호는 가운데를 가립니다. 행을 누르면 보낸 내용과 전체 번호를 봅니다. 결과는 솔라피에서 받아 오며, "결과 새로 고침"으로 바로 받을 수 있습니다.</p>
      </section>

      {detail && (
        <LogDetailModal
          log={detail}
          onClose={() => setDetail(null)}
          onResent={() => {
            setDetail(null);
            logs.reload();
          }}
        />
      )}
    </div>
  );
}
