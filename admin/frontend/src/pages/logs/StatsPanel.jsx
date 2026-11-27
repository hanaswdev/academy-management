import { useMemo } from "react";
import { LoadError } from "../../components/common/EmptyState";
import Card, { CardBody } from "../../components/common/Card";
import StatBars from "../../components/common/StatBars";
import StatCard, { StatGrid } from "../../components/common/StatCard";
import Segmented from "../../components/ui/Segmented";
import Table from "../../components/ui/Table";
import useApi from "../../hooks/useApi";
import useFilters from "../../hooks/useFilters";
import { api } from "../../services/api";
import { quickRange } from "../../utils/dateRange";
import { formatDuration, formatNumber } from "../../utils/format";
import LogFilters from "./LogFilters";

const PERIODS = [
  { value: "day", label: "일별" },
  { value: "week", label: "주별" },
  { value: "month", label: "월별" },
];

const bucketLabel = (iso, period) => (period === "month" ? iso.slice(0, 7) : iso.slice(5));

export default function StatsPanel({ academyId, academies, sync = true }) {
  const defaults = useMemo(() => ({ ...quickRange(30), academy_id: "", period: "day" }), []);
  const [filters, update] = useFilters(defaults, sync);
  const base = { from: filters.from, to: filters.to, period: filters.period, academy_id: academyId ?? filters.academy_id };
  const key = JSON.stringify(base);
  const access = useApi(() => api.get("/logs/stats", { ...base, type: "access" }), [key]);
  const menu = useApi(() => api.get("/logs/stats", { ...base, type: "menu", limit: 10 }), [key]);

  const a = access.data;
  const m = menu.data;
  const days = Math.round((new Date(filters.to) - new Date(filters.from)) / 86400000) + 1;

  return (
    <div className="stack">
      <LogFilters filters={filters} update={update} academies={academyId ? null : academies} showUser={false}>
        <Segmented label="집계 단위" value={filters.period} onChange={(v) => update({ period: v })} options={PERIODS} />
      </LogFilters>

      {access.error || menu.error ? (
        <LoadError
          error={access.error || menu.error}
          onRetry={() => {
            access.reload();
            menu.reload();
          }}
        />
      ) : (
        <>
          <StatGrid>
            <StatCard label="로그인" value={a ? formatNumber(a.totals.login_count) : "—"} hint={`${days}일간`} />
            <StatCard label="순 사용자" value={a ? formatNumber(a.totals.unique_users) : "—"} hint="로그인 기준" />
            <StatCard label="로그아웃" value={a ? formatNumber(a.totals.logout_count) : "—"} />
            <StatCard label="메뉴 접근" value={m ? formatNumber(m.totals.count) : "—"} />
          </StatGrid>

          <Card title="로그인 추이" description="기간별 로그인 수 (Asia/Seoul 기준)">
            <CardBody>
              {a?.buckets.length ? (
                <StatBars
                  label="기간별 로그인 수"
                  items={a.buckets.map((b) => ({
                    label: bucketLabel(b.period_start, filters.period),
                    value: b.login_count,
                    title: `${b.period_start} · 로그인 ${formatNumber(b.login_count)} · 사용자 ${formatNumber(b.unique_users)}`,
                  }))}
                />
              ) : (
                <p className="empty-text">{access.loading ? "불러오는 중…" : "해당 기간에 로그인 기록이 없습니다."}</p>
              )}
            </CardBody>
            {a?.buckets.length > 0 && (
              <Table
                rowKey="period_start"
                columns={[
                  { key: "period_start", header: "기간 시작", className: "num" },
                  { key: "login_count", header: "로그인", num: true, render: (b) => formatNumber(b.login_count) },
                  { key: "unique_users", header: "순 사용자", num: true, render: (b) => formatNumber(b.unique_users) },
                ]}
                rows={[...a.buckets].reverse()}
              />
            )}
          </Card>

          <Card clip title="많이 접근한 메뉴" description="상위 10개">
            <Table
              rowKey="menu_path"
              loading={menu.loading}
              empty="해당 기간에 메뉴 접근 기록이 없습니다."
              columns={[
                { key: "menu_path", header: "메뉴 경로", mono: true, truncate: true },
                { key: "count", header: "접근 수", num: true, render: (r) => formatNumber(r.count) },
                { key: "unique_users", header: "사용자", num: true, render: (r) => formatNumber(r.unique_users) },
                { key: "avg_duration_sec", header: "평균 체류", num: true, render: (r) => formatDuration(r.avg_duration_sec) },
              ]}
              rows={m?.by_menu}
            />
          </Card>
        </>
      )}
    </div>
  );
}
