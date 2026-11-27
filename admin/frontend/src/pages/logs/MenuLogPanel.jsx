import { useEffect, useMemo, useState } from "react";
import { LoadError } from "../../components/common/EmptyState";
import Card from "../../components/common/Card";
import Pagination from "../../components/common/Pagination";
import { Input } from "../../components/ui/Input";
import Table from "../../components/ui/Table";
import useApi from "../../hooks/useApi";
import useDebounce from "../../hooks/useDebounce";
import useFilters from "../../hooks/useFilters";
import { api } from "../../services/api";
import { formatDateTime, formatDuration } from "../../utils/format";
import { isFiltered, logDefaults, logQuery } from "./logDefaults";
import LogFilters from "./LogFilters";

export default function MenuLogPanel({ academyId, academies, sync = true }) {
  const defaults = useMemo(() => logDefaults({ menu_path: "" }), []);
  const [filters, update] = useFilters(defaults, sync);
  const [path, setPath] = useState(filters.menu_path);
  const debouncedPath = useDebounce(path.trim(), 300);
  const query = logQuery(filters, academyId);
  const { data, meta, loading, error, reload } = useApi(() => api.get("/logs/menu", query), [JSON.stringify(query)]);

  useEffect(() => {
    if (debouncedPath !== filters.menu_path) update({ menu_path: debouncedPath, page: "1" });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedPath]);

  const columns = [
    { key: "accessed_at", header: "일시", className: "num", render: (r) => formatDateTime(r.accessed_at) },
    ...(academyId ? [] : [{ key: "academy", header: "학원", render: (r) => r.academy.name }]),
    { key: "user_id", header: "사용자 ID", mono: true },
    { key: "menu_path", header: "메뉴 경로", mono: true, truncate: true },
    { key: "duration_sec", header: "체류 시간", num: true, render: (r) => formatDuration(r.duration_sec) },
  ];

  return (
    <div className="stack">
      <LogFilters
        filters={filters}
        update={update}
        academies={academyId ? null : academies}
        onReset={isFiltered(filters, defaults) ? () => (setPath(""), update(defaults)) : undefined}
      >
        <Input filled value={path} placeholder="메뉴 경로" onChange={(e) => setPath(e.target.value)} aria-label="메뉴 경로" className="filter-bar__field" />
      </LogFilters>
      {error && !loading ? (
        <LoadError error={error} onRetry={reload} />
      ) : (
        <Card clip>
          <Table columns={columns} rows={data} loading={loading} empty="조건에 맞는 메뉴 접속 로그가 없습니다." />
          <Pagination meta={meta} onPage={(p) => update({ page: String(p) })} />
        </Card>
      )}
    </div>
  );
}
