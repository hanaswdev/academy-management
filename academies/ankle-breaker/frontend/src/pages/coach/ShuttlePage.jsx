import { useState } from "react";
import { Banner, Tabs } from "../../design-system";
import { useApiData } from "../../hooks/useApiData";
import ShuttleChecksTab from "./ShuttleChecksTab";
import { SafetyRulesTab, ShopsTab } from "./ShuttleInfoTabs";
import ShuttleMaintenanceTab from "./ShuttleMaintenanceTab";
import ShuttleRunsTab from "./ShuttleRunsTab";
import "../member/MemberPage.css";
import "./shuttle.css";

const TABS = [
  { value: "runs", label: "운행" },
  { value: "safety", label: "안전수칙" },
  { value: "checks", label: "차량 점검" },
  { value: "maintenance", label: "정비 일정" },
  { value: "shops", label: "정비업체" },
];

/** 코칭스태프 > 셔틀 (docs/specs/21_SHUTTLE.md). 현재 지점, 모바일 우선 */
export default function ShuttlePage() {
  const [tab, setTab] = useState("runs");
  const opts = useApiData("/api/coach/shuttle/options");
  return (
    <div className="ds-stack ds-stack--card shu-page">
      <div className="shu-tabs">
        <Tabs variant="underline" label="셔틀 탭" items={TABS} value={tab} onChange={setTab} />
      </div>
      {opts.error && <Banner tone="error" title={opts.error} action={{ label: "다시 시도", onClick: opts.reload }} />}
      {opts.data && (
        <>
          {tab === "runs" && <ShuttleRunsTab options={opts.data} />}
          {tab === "safety" && <SafetyRulesTab />}
          {tab === "checks" && <ShuttleChecksTab options={opts.data} onChanged={opts.reload} />}
          {tab === "maintenance" && <ShuttleMaintenanceTab />}
          {tab === "shops" && <ShopsTab />}
        </>
      )}
    </div>
  );
}
