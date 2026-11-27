import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { LuInfo, LuRefreshCw } from "react-icons/lu";
import { Banner, BarChart, Button, Card, Dropdown, EmptyState, LineChart, List, ListItem, SectionTitle, Stat, Tag, Tooltip } from "../../design-system";
import { useApiData } from "../../hooks/useApiData";
import { ItemLead } from "../schedule/CalendarViews";
import "../schedule/SchedulePage.css";
import "./overview.css";

const num = (n) => Number(n ?? 0).toLocaleString("ko-KR");
const monthLabel = (m) => `${Number(m.slice(5))}월`;
const timeText = (it) => (it.all_day ? "하루 종일" : [it.start_time, it.end_time].filter(Boolean).join("~"));
const hm = (iso) => {
  if (!iso) return "-";
  const d = new Date(iso);
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
};
// 비용・미수금은 줄면 좋다
const DOWN_IS_GOOD = new Set(["expense", "receivable"]);

function delta(k) {
  if (k.value == null || k.previous == null) return undefined;
  const diff = k.value - k.previous;
  if (diff === 0) return { value: "변동 없음", direction: "flat" };
  const up = diff > 0;
  const good = DOWN_IS_GOOD.has(k.key) ? !up : up;
  const text = k.unit === "%" ? `${Math.abs(diff)}%p` : `${num(Math.abs(diff))}${k.unit}`;
  return { value: `${up ? "+" : "−"}${text}`, direction: up ? "up" : "down", tone: good ? "success" : "error" };
}

function KpiCard({ k }) {
  return (
    <Card>
      <div className="ovw-kpi">
        <Stat label={k.label} value={k.value == null ? "-" : num(k.value)} unit={k.value == null ? undefined : k.unit} delta={delta(k)} />
        <Tooltip content={k.help}>
          <span className="ovw-kpi__help" tabIndex={0} aria-label={`${k.label} 정의`}>
            <LuInfo size={16} />
          </span>
        </Tooltip>
      </div>
    </Card>
  );
}

function Alerts({ items, onOpen }) {
  return (
    <List className="ovw-alerts" title="오늘 할 일" empty="확인할 일이 없습니다.">
      {items.map((a) => (
        <ListItem
          key={a.key}
          title={a.label}
          subtitle={a.items.map((x) => x.title).join(", ") + (a.count > a.items.length ? ` 외 ${a.count - a.items.length}건` : "")}
          trailing={
            <span className="ovw-inline">
              {a.amount != null && <span className="ovw-count">{num(a.amount)}원</span>}
              <Tag size="sm" tone="red">
                {a.count}건
              </Tag>
            </span>
          }
          chevron
          onClick={() => onOpen(a.link)}
        />
      ))}
    </List>
  );
}

function Today({ data, onOpen }) {
  const items = data?.items ?? [];
  return (
    <List className="ovw-today" title="오늘 일정" empty="오늘 일정이 없습니다.">
      {items.map((it) => (
        <ListItem
          key={`${it.key}-${it.branch_name ?? ""}`}
          leading={<ItemLead item={it} />}
          title={it.title}
          subtitle={[timeText(it), it.kind_label, it.sub, it.branch_name].filter(Boolean).join(" · ")}
          trailing={
            it.attendance && it.attendance.total > 0 ? (
              <span className="ovw-count" aria-label="출석 체크 진행">
                {it.attendance.checked}/{it.attendance.total}
              </span>
            ) : undefined
          }
          onClick={it.link ? () => onOpen(it.link) : undefined}
        />
      ))}
    </List>
  );
}

function ChartCard({ title, meta, children }) {
  return (
    <Card>
      <div className="ds-stack ds-stack--item">
        <SectionTitle title={title} meta={meta} />
        {children}
      </div>
    </Card>
  );
}

function Charts({ c }) {
  const cards = [];
  if (c.finance) {
    const months = c.finance.monthly;
    const byBranch = c.finance.by_branch ?? [];
    cards.push(
      <ChartCard key="finance" title="월별 수입・지출" meta="최근 12개월">
        {byBranch.length > 1 ? (
          <BarChart
            label="지점별 월별 수입・지출"
            categories={months.map((m) => monthLabel(m.month))}
            series={byBranch.flatMap((b) => [
              { name: `${b.name} 수입`, data: b.monthly.map((m) => m.income), stack: "수입" },
              { name: `${b.name} 지출`, data: b.monthly.map((m) => m.expense), stack: "지출" },
            ])}
            multiple
            stacked
            stackColor="series"
            unit="원"
            markLast
            height="lg"
          />
        ) : (
          <BarChart
            label="월별 수입・지출"
            categories={months.map((m) => monthLabel(m.month))}
            series={[
              { name: "수입", data: months.map((m) => m.income), color: "var(--tone-blue-dot)" },
              { name: "지출", data: months.map((m) => m.expense), color: "var(--tone-amber-dot)" },
              { name: "순이익", data: months.map((m) => m.net), mark: "plan" },
            ]}
            multiple
            negative
            unit="원"
            markLast
            height="lg"
          />
        )}
      </ChartCard>,
    );
  }
  if (c.students) {
    cards.push(
      <ChartCard key="students" title="수강생 추이" meta="최근 12개월 · 월말 기준">
        <LineChart
          label="수강생 추이"
          categories={c.students.map((m) => monthLabel(m.month))}
          series={[
            { name: "수강생", data: c.students.map((m) => m.students) },
            { name: "신규", data: c.students.map((m) => m.new) },
            { name: "종료", data: c.students.map((m) => m.ended), dash: true },
          ]}
          unit="명"
          markLast
          height="lg"
        />
      </ChartCard>,
    );
  }
  if (c.counsel) {
    cards.push(
      <ChartCard key="counsel" title="상담 경로별 등록" meta="최근 3개월">
        {c.counsel.length ? (
          <BarChart
            label="상담 경로별 상담 수와 등록 수"
            orientation="horizontal"
            categories={c.counsel.map((x) => x.label)}
            series={[
              { name: "상담", data: c.counsel.map((x) => x.counsels) },
              { name: "등록", data: c.counsel.map((x) => x.registered) },
            ]}
            multiple
            unit="건"
          />
        ) : (
          <EmptyState title="최근 3개월 상담이 없습니다" />
        )}
      </ChartCard>,
    );
  }
  if (c.class_fill) {
    cards.push(
      <ChartCard key="class_fill" title="수업별 정원 대비 인원" meta="앞뒤 4주 평균">
        {c.class_fill.length ? (
          <BarChart
            label="그룹 수업별 평균 인원과 정원"
            orientation="horizontal"
            categories={c.class_fill.map((x) => x.label)}
            series={[
              { name: "평균 인원", data: c.class_fill.map((x) => x.average) },
              { name: "정원", data: c.class_fill.map((x) => x.capacity), mark: "target" },
            ]}
            multiple
            unit="명"
          />
        ) : (
          <EmptyState title="그룹 수업이 없습니다" />
        )}
      </ChartCard>,
    );
  }
  if (!cards.length) return null;
  return <div className="ovw-charts">{cards}</div>;
}

/** 대시보드 > 운영현황 (docs/specs/30_DASHBOARD.md). 조회만, 누르면 해당 화면으로 */
export default function OverviewPage() {
  const navigate = useNavigate();
  const [scope, setScope] = useState("branch");
  const res = useApiData(`/api/dashboard/overview${scope === "all" ? "?scope=all" : ""}`);
  const d = res.data;
  const open = (link) => link && navigate(link);

  return (
    <div className="ds-stack ds-stack--section">
      <div className="ovw-toolbar">
        <span className="ovw-inline">
          {d?.can_all && (
            <Dropdown
              aria-label="보기 범위"
              options={[
                { value: "branch", label: "현재 지점" },
                { value: "all", label: "전 지점 합산" },
              ]}
              value={scope}
              onChange={(v) => setScope(v ?? "branch")}
            />
          )}
        </span>
        <span className="ovw-inline">
          <p className="ovw-updated">{d ? `마지막 갱신 ${hm(d.updated_at)}` : res.loading ? "불러오는 중…" : ""}</p>
          <Button variant="outline" icon={LuRefreshCw} onClick={res.reload} loading={res.loading}>
            새로고침
          </Button>
        </span>
      </div>
      {res.error && <Banner tone="error" title={res.error} action={{ label: "다시 시도", onClick: res.reload }} />}
      {d && (
        <>
          <div className="ovw-mobile-first ds-stack ds-stack--section">
            {d.kpis.length > 0 && (
              <section className="ds-stack ds-stack--item ovw-kpis-section" aria-label="핵심 지표">
                <SectionTitle title="핵심 지표" meta="이번 달" />
                <div className="ovw-kpis">
                  {d.kpis.map((k) => (
                    <KpiCard key={k.key} k={k} />
                  ))}
                </div>
              </section>
            )}
            <div className="ovw-row">
              <Alerts items={d.alerts} onOpen={open} />
              <Today data={d.today} onOpen={open} />
            </div>
          </div>
          <Charts c={d.charts} />
        </>
      )}
    </div>
  );
}
