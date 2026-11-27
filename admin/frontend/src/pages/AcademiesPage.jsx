import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { HiOutlineBuildingOffice2, HiPlus } from "react-icons/hi2";
import Card from "../components/common/Card";
import Avatar from "../components/common/Avatar";
import EmptyState, { LoadError } from "../components/common/EmptyState";
import FilterBar from "../components/common/FilterBar";
import Pagination from "../components/common/Pagination";
import PageLayout from "../components/layout/PageLayout";
import Button from "../components/ui/Button";
import Chip from "../components/ui/Chip";
import Segmented from "../components/ui/Segmented";
import Table from "../components/ui/Table";
import useApi from "../hooks/useApi";
import useDebounce from "../hooks/useDebounce";
import { api } from "../services/api";
import { STATUS, STATUS_FILTER_OPTIONS } from "../utils/constants";
import { formatBusinessNo, formatDate } from "../utils/format";
import "./AcademiesPage.css";

const COLUMNS = [
  {
    key: "name",
    header: "학원",
    render: (a) => (
      <div className="academy-cell">
        <Avatar badge name={a.name} src={a.emblem_url} />
        <div className="academy-cell__text">
          <span className="academy-cell__name">{a.name}</span>
          <span className="academy-cell__slug mono">{a.slug}</span>
        </div>
      </div>
    ),
  },
  { key: "business_no", header: "사업자 등록번호", mono: true, render: (a) => formatBusinessNo(a.business_no) },
  { key: "representative", header: "대표자" },
  { key: "sport", header: "종목" },
  { key: "branch_count", header: "지점", num: true },
  {
    key: "status",
    header: "상태",
    render: (a) => (
      <Chip tone={STATUS[a.status].tone} dot>
        {STATUS[a.status].label}
      </Chip>
    ),
  },
  { key: "created_at", header: "등록일", className: "num", render: (a) => formatDate(a.created_at) },
];

export default function AcademiesPage() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const status = params.get("status") || "";
  const page = Number(params.get("page") || 1);
  const [search, setSearch] = useState(params.get("q") || "");
  const q = useDebounce(search.trim(), 300);

  const update = (patch) =>
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        Object.entries(patch).forEach(([k, v]) => (v ? next.set(k, v) : next.delete(k)));
        return next;
      },
      { replace: true },
    );

  useEffect(() => {
    if ((params.get("q") || "") !== q) update({ q, page: "" });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);

  const { data, meta, loading, error, reload } = useApi(() => api.get("/academies", { q, status, page, size: 20 }), [q, status, page]);
  const filtered = !!(q || status);

  return (
    <PageLayout
      title="학원"
      description="등록된 학원을 조회하고 관리합니다."
      actions={
        <Button variant="default" onClick={() => navigate("/academies/new")}>
          <HiPlus /> 학원 등록
        </Button>
      }
    >
      <FilterBar
        search={search}
        onSearch={setSearch}
        placeholder="학원명, slug, 사업자번호 검색"
        onReset={filtered ? () => (setSearch(""), setParams({}, { replace: true })) : undefined}
      >
        <Segmented
          label="상태"
          value={status}
          onChange={(v) => update({ status: v, page: "" })}
          options={STATUS_FILTER_OPTIONS}
        />
      </FilterBar>

      {error && !loading ? (
        <LoadError error={error} onRetry={reload} />
      ) : !loading && !filtered && meta?.total === 0 ? (
        <EmptyState
          icon={HiOutlineBuildingOffice2}
          title="등록된 학원이 없습니다"
          description="첫 학원을 등록해 보세요."
          action={<Link to="/academies/new">학원 등록</Link>}
        />
      ) : (
        <Card clip>
          <Table
            columns={COLUMNS}
            rows={data}
            loading={loading}
            tall
            empty="검색 결과가 없습니다."
            onRowClick={(a) => navigate(`/academies/${a.id}`)}
          />
          <Pagination meta={meta} onPage={(p) => update({ page: String(p) })} />
        </Card>
      )}
    </PageLayout>
  );
}
