import { useState } from "react";
import { LuDownload, LuPlus, LuSettings2 } from "react-icons/lu";
import {
  Banner,
  BarChart,
  Button,
  Card,
  DatePicker,
  Dropdown,
  EmptyState,
  Modal,
  Pagination,
  PeriodNav,
  PieChart,
  SectionTitle,
  Stat,
  Status,
  Table,
  Tabs,
  Tag,
  useToast,
} from "../../design-system";
import {
  METHODS,
  METHOD_OPTIONS,
  ORIGIN_OPTIONS,
  TX_STATUSES,
  TX_STATUS_TONES,
  TX_TYPES,
  TX_TYPE_OPTIONS,
  TX_TYPE_TONES,
  won,
} from "../../constants/finance";
import { useApiData } from "../../hooks/useApiData";
import { api } from "../../utils/api";
import { downloadFile } from "../../utils/files";
import CategoriesModal from "./CategoriesModal";
import TransactionDetailModal from "./TransactionDetailModal";
import TransactionFormModal from "./TransactionFormModal";
import "./FinancePage.css";

const PERIODS = [
  { value: "month", label: "월" },
  { value: "quarter", label: "분기" },
  { value: "year", label: "연" },
  { value: "custom", label: "직접 지정" },
];
const ALL = "";
const PAGE_SIZE = 20;
const pad = (n) => String(n).padStart(2, "0");
const lastDay = (y, m) => new Date(y, m, 0).getDate();

/** 기간 값 → {from, to}. 월 'YYYY-MM' · 분기 'YYYY-Q1' · 연 'YYYY' */
function rangeOf(period, value, custom) {
  if (period === "custom") return { from: custom.start, to: custom.end };
  const y = Number(value.slice(0, 4));
  if (period === "year") return { from: `${y}-01-01`, to: `${y}-12-31` };
  if (period === "quarter") {
    const q = Number(value.slice(6));
    const m1 = (q - 1) * 3 + 1;
    return { from: `${y}-${pad(m1)}-01`, to: `${y}-${pad(m1 + 2)}-${lastDay(y, m1 + 2)}` };
  }
  const m = Number(value.slice(5, 7));
  return { from: `${value}-01`, to: `${value}-${lastDay(y, m)}` };
}
function periodValue(period, now = new Date()) {
  const y = now.getFullYear();
  if (period === "year") return String(y);
  if (period === "quarter") return `${y}-Q${Math.floor(now.getMonth() / 3) + 1}`;
  return `${y}-${pad(now.getMonth() + 1)}`;
}
function monthRangeNow() {
  const r = rangeOf("month", periodValue("month"));
  return { start: r.from, end: r.to };
}

/** 지난 기간 대비 */
function delta(cur, prev, goodWhenUp = true) {
  const diff = cur - prev;
  if (diff === 0) return { value: "변동 없음", direction: "flat" };
  const up = diff > 0;
  return {
    value: `${up ? "+" : "−"}${won(Math.abs(diff))}원`,
    direction: up ? "up" : "down",
    tone: up === goodWhenUp ? "success" : "error",
  };
}

/** 대시보드 > 수입・지출 (docs/specs/28_FINANCE.md) */
export default function FinancePage() {
  const toast = useToast();
  const [scope, setScope] = useState("branch");
  const [period, setPeriod] = useState("month");
  const [value, setValue] = useState(periodValue("month"));
  const [custom, setCustom] = useState(monthRangeNow);
  const [filters, setFilters] = useState({ type: ALL, category_id: ALL, method: ALL, origin: ALL });
  const [page, setPage] = useState(1);
  const [shareType, setShareType] = useState("income");
  const [editing, setEditing] = useState(null); // null | {} | tx
  const [viewing, setViewing] = useState(null);
  const [catsOpen, setCatsOpen] = useState(false);

  const opts = useApiData("/api/finance/options");
  const cats = useApiData("/api/finance/categories");
  const { from, to } = rangeOf(period, value, custom);
  const scopeQ = scope === "all" ? "&scope=all" : "";
  const filterQ = Object.entries(filters)
    .filter(([, v]) => v)
    .map(([k, v]) => `&${k}=${encodeURIComponent(v)}`)
    .join("");
  const base = `from=${from}&to=${to}${scopeQ}`;
  const sum = useApiData(`/api/finance/summary?${base}`);
  const txs = useApiData(`/api/finance/transactions?${base}${filterQ}&page=${page}&size=${PAGE_SIZE}`);
  const rec = useApiData(`/api/finance/receivables?${scopeQ.slice(1)}`);

  const o = opts.data;
  const categories = cats.data ?? [];
  const s = sum.data;
  const list = txs.data;
  const all = scope === "all";

  const reload = () => {
    sum.reload();
    txs.reload();
    cats.reload();
  };
  const setFilter = (key) => (v) => {
    setFilters((f) => ({ ...f, [key]: v ?? ALL, ...(key === "type" ? { category_id: ALL } : {}) }));
    setPage(1);
  };
  const changePeriod = (p) => {
    setPeriod(p);
    if (p !== "custom") setValue(periodValue(p));
    setPage(1);
  };

  const openTx = (tx) => (tx.auto || tx.status === "cancelled" ? setViewing(tx) : setEditing(tx));
  const cancelTx = async (tx) => {
    const ok = await Modal.confirm({
      title: "이 거래를 취소할까요?",
      description: "잘못 등록한 거래를 취소합니다. 목록에는 남고 합계에서 빠집니다. 환불은 취소가 아니라 지출(환불) 거래로 등록하세요.",
      confirmTone: "error",
      confirmProps: { children: "거래 취소" },
    });
    if (!ok) return;
    try {
      await api(`/api/finance/transactions/${tx.id}/cancel`, { method: "POST" });
      setEditing(null);
      toast({ tone: "success", message: "거래를 취소했습니다." });
      reload();
    } catch (err) {
      toast({ tone: "error", message: err.message });
    }
  };
  const exportCsv = () =>
    downloadFile(`/api/finance/transactions/export?${base}${filterQ}`, `수입지출_${from}_${to}.csv`).catch((err) =>
      toast({ tone: "error", message: err.message }),
    );

  const columns = [
    ...(all ? [{ key: "branch_name", label: "지점" }] : []),
    { key: "tx_date", label: "거래일" },
    { key: "type", label: "구분", render: (t) => <Tag size="sm" tone={TX_TYPE_TONES[t.type]}>{TX_TYPES[t.type]}</Tag> },
    { key: "category_name", label: "카테고리" },
    { key: "description", label: "내용", render: (t) => <span className={t.status === "cancelled" ? "fin-strike" : undefined}>{t.description}</span> },
    {
      key: "amount",
      label: "금액",
      align: "right",
      render: (t) => <span className={`fin-amount is-${t.type}${t.status === "cancelled" ? " fin-strike" : ""}`}>{won(t.amount)}</span>,
    },
    { key: "method", label: "결제 수단", render: (t) => METHODS[t.method] ?? "-" },
    { key: "source_label", label: "출처", render: (t) => t.source_label ?? "수동" },
    { key: "status", label: "상태", render: (t) => <Status tone={TX_STATUS_TONES[t.status]}>{TX_STATUSES[t.status]}</Status> },
    { key: "created_by_name", label: "등록자" },
  ];
  const recColumns = [
    ...(all ? [{ key: "branch_name", label: "지점" }] : []),
    { key: "source", label: "출처" },
    { key: "target", label: "대상" },
    { key: "description", label: "내용" },
    { key: "amount", label: "금액", align: "right", render: (r) => won(r.amount) },
    { key: "base_label", label: "기준일" },
    { key: "days", label: "경과일", align: "right", render: (r) => `${r.days}일` },
  ];

  const typeCategories = categories.filter((c) => !filters.type || c.type === filters.type);
  const share = s?.by_category?.[shareType] ?? [];
  const months = s?.monthly ?? [];
  const loadError = sum.error || txs.error || cats.error || opts.error;

  return (
    <div className="ds-stack ds-stack--section">
      {loadError && <Banner tone="error" title={loadError} action={{ label: "다시 시도", onClick: reload }} />}

      <div className="fin-toolbar">
        <div className="fin-toolbar__period">
          {o?.can_all_branches && (
            <Dropdown
              aria-label="보기 범위"
              options={[
                { value: "branch", label: "현재 지점" },
                { value: "all", label: "전 지점 합산" },
              ]}
              value={scope}
              onChange={(v) => {
                setScope(v);
                setPage(1);
              }}
            />
          )}
          <Tabs variant="segment" label="기간 단위" items={PERIODS} value={period} onChange={changePeriod} />
          {period === "custom" ? (
            <DatePicker
              aria-label="기간"
              mode="range"
              value={custom}
              onChange={(v) => {
                if (v?.start && v?.end) {
                  setCustom(v);
                  setPage(1);
                }
              }}
            />
          ) : (
            <PeriodNav
              label="기간"
              mode={period}
              value={value}
              onChange={(v) => {
                setValue(v);
                setPage(1);
              }}
              today
            />
          )}
        </div>
        <div className="fin-toolbar__actions">
          <Button variant="outline" icon={LuDownload} onClick={exportCsv}>
            엑셀(CSV) 내보내기
          </Button>
          <Button variant="outline" icon={LuSettings2} onClick={() => setCatsOpen(true)}>
            카테고리 관리
          </Button>
          <Button variant="primary" icon={LuPlus} onClick={() => setEditing({})}>
            거래 등록
          </Button>
        </div>
      </div>

      <div className="fin-kpis">
        <Card>
          <Stat label="총 수입" value={won(s?.income)} unit="원" delta={s && delta(s.income, s.previous.income)} />
        </Card>
        <Card>
          <Stat label="총 지출" value={won(s?.expense)} unit="원" delta={s && delta(s.expense, s.previous.expense, false)} />
        </Card>
        <Card>
          <Stat label="순이익" value={won(s?.net)} unit="원" delta={s && delta(s.net, s.previous.net)} />
        </Card>
        <Card>
          <Stat
            label="미수금"
            value={won(s?.receivable.amount)}
            unit="원"
            delta={s && { value: `${s.receivable.count}건`, direction: "flat" }}
          />
        </Card>
      </div>
      {s && <p className="fin-note">지난 기간({s.previous_range.from} ~ {s.previous_range.to}) 대비. 취소한 거래는 합계에서 빠집니다.</p>}

      <div className="fin-charts">
        <Card>
          <div className="ds-stack ds-stack--item">
            <SectionTitle title="월별 수입・지출" meta="최근 12개월" />
            <BarChart
              label="월별 수입・지출"
              categories={months.map((m) => `${Number(m.month.slice(5))}월`)}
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
          </div>
        </Card>
        <Card>
          <div className="ds-stack ds-stack--item">
            <SectionTitle
              title="카테고리별 비중"
              actions={<Tabs variant="segment" label="구분" items={TX_TYPE_OPTIONS} value={shareType} onChange={setShareType} />}
            />
            {share.length ? (
              <PieChart
                label={`카테고리별 ${TX_TYPES[shareType]} 비중`}
                categories={share.map((c) => c.name)}
                series={[{ name: `총 ${TX_TYPES[shareType]}`, data: share.map((c) => c.amount) }]}
                unit="원"
                legend="bottom"
              />
            ) : (
              <EmptyState title={`이 기간의 ${TX_TYPES[shareType]}이 없습니다`} />
            )}
          </div>
        </Card>
      </div>

      {all && s?.by_branch?.length > 0 && (
        <section className="ds-stack ds-stack--item" aria-label="지점별 비교">
          <SectionTitle title="지점별 비교" />
          <Card>
            <BarChart
              label="지점별 수입・지출"
              categories={s.by_branch.map((b) => b.name)}
              series={[
                { name: "수입", data: s.by_branch.map((b) => b.income), color: "var(--tone-blue-dot)" },
                { name: "지출", data: s.by_branch.map((b) => b.expense), color: "var(--tone-amber-dot)" },
                { name: "순이익", data: s.by_branch.map((b) => b.net), color: "var(--tone-green-dot)" },
              ]}
              multiple
              negative
              unit="원"
            />
          </Card>
        </section>
      )}

      <section className="ds-stack ds-stack--item" aria-label="미수금">
        <SectionTitle
          title="미수금"
          meta={`받아야 하지만 아직 입금되지 않은 금액${rec.data ? ` · ${rec.data.items.length}건 · ${won(rec.data.total)}원` : ""}`}
        />
        <Table label="미수금" columns={recColumns} rows={rec.data?.items ?? []} rowKey={(r) => r.key} empty="미수금이 없습니다." />
      </section>

      <section className="ds-stack ds-stack--item" aria-label="거래 목록">
        <SectionTitle title="거래 목록" meta={list ? `${list.total.toLocaleString()}건` : undefined} />
        <div className="fin-filters">
          <Dropdown aria-label="구분" options={[{ value: ALL, label: "전체 구분" }, ...TX_TYPE_OPTIONS]} value={filters.type} onChange={setFilter("type")} />
          <Dropdown
            aria-label="카테고리"
            searchable
            options={[{ value: ALL, label: "전체 카테고리" }, ...typeCategories.map((c) => ({ value: String(c.id), label: c.name }))]}
            value={filters.category_id}
            onChange={setFilter("category_id")}
          />
          <Dropdown aria-label="결제 수단" options={[{ value: ALL, label: "전체 결제 수단" }, ...METHOD_OPTIONS]} value={filters.method} onChange={setFilter("method")} />
          <Dropdown aria-label="출처" options={[{ value: ALL, label: "전체 출처" }, ...ORIGIN_OPTIONS]} value={filters.origin} onChange={setFilter("origin")} />
        </div>
        <Table
          label="거래 목록"
          columns={columns}
          rows={list?.items ?? []}
          rowKey={(t) => t.id}
          onRowClick={openTx}
          empty={txs.loading ? "불러오는 중…" : "이 기간에 거래가 없습니다."}
        />
        {list && (
          <div className="fin-totals">
            <span>
              수입 합계 <strong className="fin-amount is-income">{won(list.totals.income)}원</strong>
            </span>
            <span>
              지출 합계 <strong className="fin-amount is-expense">{won(list.totals.expense)}원</strong>
            </span>
            <span>
              차액 <strong>{won(list.totals.net)}원</strong>
            </span>
          </div>
        )}
        {list && list.total > PAGE_SIZE && (
          <Pagination page={page} total={list.total} pageSize={PAGE_SIZE} onChange={setPage} showTotal />
        )}
      </section>

      {editing && (
        <TransactionFormModal
          tx={editing.id ? editing : null}
          categories={categories}
          onClose={() => setEditing(null)}
          onCancelTx={cancelTx}
          onSaved={(saved, isNew) => {
            setEditing(null);
            toast({ tone: "success", message: isNew ? "거래를 등록했습니다." : "저장했습니다." });
            reload();
          }}
        />
      )}
      {viewing && <TransactionDetailModal tx={viewing} onClose={() => setViewing(null)} />}
      {catsOpen && (
        <CategoriesModal
          categories={categories}
          canPrivate={o?.can_private}
          onChanged={cats.reload}
          onClose={() => {
            setCatsOpen(false);
            reload();
          }}
        />
      )}
    </div>
  );
}
