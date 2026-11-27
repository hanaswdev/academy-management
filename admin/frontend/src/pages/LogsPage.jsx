import { useSearchParams } from "react-router-dom";
import PageLayout from "../components/layout/PageLayout";
import { TabPanel, Tabs } from "../components/ui/Tabs";
import useApi from "../hooks/useApi";
import { api } from "../services/api";
import AccessLogPanel from "./logs/AccessLogPanel";
import MenuLogPanel from "./logs/MenuLogPanel";
import StatsPanel from "./logs/StatsPanel";

const TABS = [
  { value: "access", label: "접속 로그" },
  { value: "menu", label: "메뉴 로그" },
  { value: "stats", label: "통계" },
];

export default function LogsPage() {
  const [params, setParams] = useSearchParams();
  const tab = TABS.some((t) => t.value === params.get("tab")) ? params.get("tab") : "access";
  // All academies for the filter dropdown (no 100-row page limit).
  const { data: academies } = useApi(() => api.get("/academies/options"), []);

  return (
    <PageLayout title="로그" description="학원 서비스에서 수집한 접속·메뉴 로그를 조회합니다.">
      <Tabs value={tab} onValueChange={(v) => setParams({ tab: v }, { replace: true })} tabs={TABS}>
        <TabPanel value="access">
          <AccessLogPanel academies={academies || []} />
        </TabPanel>
        <TabPanel value="menu">
          <MenuLogPanel academies={academies || []} />
        </TabPanel>
        <TabPanel value="stats">
          <StatsPanel academies={academies || []} />
        </TabPanel>
      </Tabs>
    </PageLayout>
  );
}
