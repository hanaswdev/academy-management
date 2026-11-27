import { useMemo, useState } from "react";
import { LoadError } from "../../components/common/EmptyState";
import Card from "../../components/common/Card";
import Pagination from "../../components/common/Pagination";
import Chip from "../../components/ui/Chip";
import Segmented from "../../components/ui/Segmented";
import Sheet from "../../components/ui/Sheet";
import Table from "../../components/ui/Table";
import useApi from "../../hooks/useApi";
import useFilters from "../../hooks/useFilters";
import { api } from "../../services/api";
import { EVENT_TYPE } from "../../utils/constants";
import { formatDateTime } from "../../utils/format";
import { isFiltered, logDefaults, logQuery } from "./logDefaults";
import LogFilters from "./LogFilters";

const EVENT_OPTIONS = [
  { value: "", label: "전체" },
  { value: "login", label: "로그인" },
  { value: "logout", label: "로그아웃" },
];

export default function AccessLogPanel({ academyId, academies, sync = true }) {
  const defaults = useMemo(() => logDefaults({ event_type: "" }), []);
  const [filters, update] = useFilters(defaults, sync);
  const [detail, setDetail] = useState(null);
  const query = logQuery(filters, academyId);
  const { data, meta, loading, error, reload } = useApi(() => api.get("/logs/access", query), [JSON.stringify(query)]);

  const columns = [
    { key: "occurred_at", header: "일시", className: "num", render: (r) => formatDateTime(r.occurred_at) },
    ...(academyId ? [] : [{ key: "academy", header: "학원", render: (r) => r.academy.name }]),
    { key: "user_id", header: "사용자 ID", mono: true },
    {
      key: "event_type",
      header: "유형",
      render: (r) => <Chip tone={EVENT_TYPE[r.event_type].tone}>{EVENT_TYPE[r.event_type].label}</Chip>,
    },
    { key: "ip", header: "IP", mono: true },
    { key: "user_agent", header: "User-Agent", truncate: true },
  ];

  return (
    <div className="stack">
      <LogFilters
        filters={filters}
        update={update}
        academies={academyId ? null : academies}
        onReset={isFiltered(filters, defaults) ? () => update(defaults) : undefined}
      >
        <Segmented label="접속 유형" value={filters.event_type} onChange={(v) => update({ event_type: v, page: "1" })} options={EVENT_OPTIONS} />
      </LogFilters>
      {error && !loading ? (
        <LoadError error={error} onRetry={reload} />
      ) : (
        <Card clip>
          <Table columns={columns} rows={data} loading={loading} empty="조건에 맞는 접속 로그가 없습니다." onRowClick={setDetail} />
          <Pagination meta={meta} onPage={(p) => update({ page: String(p) })} />
        </Card>
      )}
      <Sheet open={!!detail} onOpenChange={(o) => !o && setDetail(null)} title="접속 로그 상세">
        {detail && (
          <dl className="detail-list">
            <dt>일시</dt>
            <dd className="num">{formatDateTime(detail.occurred_at)}</dd>
            <dt>학원</dt>
            <dd>
              {detail.academy.name} <span className="mono muted">({detail.academy.slug})</span>
            </dd>
            <dt>사용자 ID</dt>
            <dd className="mono">{detail.user_id}</dd>
            <dt>유형</dt>
            <dd>{EVENT_TYPE[detail.event_type].label}</dd>
            <dt>IP</dt>
            <dd className="mono">{detail.ip || "—"}</dd>
            <dt>User-Agent</dt>
            <dd className="mono">{detail.user_agent || "—"}</dd>
          </dl>
        )}
      </Sheet>
    </div>
  );
}
