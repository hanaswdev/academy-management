import { useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { toast } from "sonner";
import { HiArrowLeft, HiOutlineArrowTopRightOnSquare } from "react-icons/hi2";
import Avatar from "../components/common/Avatar";
import EmptyState, { LoadError } from "../components/common/EmptyState";
import Button from "../components/ui/Button";
import Chip from "../components/ui/Chip";
import { ConfirmDialog } from "../components/ui/Dialog";
import Segmented from "../components/ui/Segmented";
import Spinner from "../components/ui/Spinner";
import { TabPanel, Tabs } from "../components/ui/Tabs";
import useApi from "../hooks/useApi";
import { api } from "../services/api";
import { academyUrl, STATUS } from "../utils/constants";
import { formatDate } from "../utils/format";
import BranchesTab from "./academy/BranchesTab";
import InfoTab from "./academy/InfoTab";
import IntegrationTab from "./academy/IntegrationTab";
import AccessLogPanel from "./logs/AccessLogPanel";
import MenuLogPanel from "./logs/MenuLogPanel";
import StatsPanel from "./logs/StatsPanel";
import "./AcademyDetailPage.css";

const TABS = [
  { value: "info", label: "기본 정보" },
  { value: "branches", label: "지점" },
  { value: "integration", label: "연동" },
  { value: "logs", label: "로그" },
];

const LOG_VIEWS = [
  { value: "access", label: "접속" },
  { value: "menu", label: "메뉴" },
  { value: "stats", label: "통계" },
];

function LogsTab({ academyId }) {
  const [view, setView] = useState("access");
  const Panel = { access: AccessLogPanel, menu: MenuLogPanel, stats: StatsPanel }[view];
  return (
    <div className="stack">
      <Segmented label="로그 종류" value={view} onChange={setView} options={LOG_VIEWS} />
      <Panel key={view} academyId={academyId} sync={false} />
    </div>
  );
}

export default function AcademyDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { hash } = useLocation();
  const tab = TABS.some((t) => `#${t.value}` === hash) ? hash.slice(1) : "info";
  const { data: academy, loading, error, reload, setData } = useApi(() => api.get(`/academies/${id}`), [id]);
  const [confirmStatus, setConfirmStatus] = useState(false);
  const [changing, setChanging] = useState(false);

  if (loading && !academy) {
    return (
      <div className="page-spinner">
        <Spinner size={24} label="불러오는 중" />
      </div>
    );
  }
  if (error && error.status !== 404) {
    return <LoadError error={error} onRetry={reload} title="학원 정보를 불러오지 못했습니다" />;
  }
  if (error || !academy) {
    return <EmptyState title="학원을 찾을 수 없습니다" action={<Link to="/academies">학원 목록으로</Link>} />;
  }

  const updated = (data) => setData((prev) => ({ ...prev, ...data }));
  const deactivate = academy.status === "active";

  const changeStatus = async () => {
    setChanging(true);
    try {
      const { data } = await api.patch(`/academies/${academy.id}/status`, { status: deactivate ? "inactive" : "active" });
      updated(data);
      toast.success(deactivate ? "학원을 비활성화했습니다." : "학원을 활성화했습니다.");
      setConfirmStatus(false);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setChanging(false);
    }
  };

  return (
    <div className="page">
      <Link to="/academies" className="detail-back">
        <HiArrowLeft /> 학원 목록
      </Link>
      <div className="detail-header">
        <Avatar badge size="xl" name={academy.name} src={academy.emblem_url} />
        <div className="detail-header__text">
          <div className="row">
            <h1 className="detail-header__title">{academy.name}</h1>
            <Chip tone={STATUS[academy.status].tone} dot>
              {STATUS[academy.status].label}
            </Chip>
          </div>
          <div className="detail-header__meta">
            <a className="mono" href={academyUrl(academy.slug)} target="_blank" rel="noreferrer">
              {academy.slug} <HiOutlineArrowTopRightOnSquare />
            </a>
            <span>지점 {academy.branch_count}개</span>
            <span className="num">등록 {formatDate(academy.created_at)}</span>
          </div>
        </div>
        <div className="detail-header__actions">
          <Button variant={deactivate ? "destructive" : "outline"} onClick={() => setConfirmStatus(true)}>
            {deactivate ? "비활성화" : "활성화"}
          </Button>
        </div>
      </div>

      <Tabs value={tab} onValueChange={(v) => navigate({ hash: v === "info" ? "" : v }, { replace: true })} tabs={TABS}>
        <TabPanel value="info">
          <InfoTab academy={academy} onUpdated={updated} />
        </TabPanel>
        <TabPanel value="branches">
          <BranchesTab academy={academy} onCountChange={(n) => updated({ branch_count: n })} />
        </TabPanel>
        <TabPanel value="integration">
          <IntegrationTab academy={academy} onUpdated={updated} />
        </TabPanel>
        <TabPanel value="logs">
          <LogsTab academyId={String(academy.id)} />
        </TabPanel>
      </Tabs>

      <ConfirmDialog
        open={confirmStatus}
        onOpenChange={setConfirmStatus}
        title={deactivate ? "학원을 비활성화할까요?" : "학원을 활성화할까요?"}
        description={
          deactivate
            ? "비활성 학원은 로그를 수집할 수 없습니다(403). 데이터와 스키마는 그대로 유지됩니다."
            : "학원 서비스가 다시 로그를 보낼 수 있게 됩니다."
        }
        confirmLabel={deactivate ? "비활성화" : "활성화"}
        destructive={deactivate}
        loading={changing}
        onConfirm={changeStatus}
      />
    </div>
  );
}
