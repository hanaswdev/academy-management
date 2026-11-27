import { useState } from "react";
import { Tabs } from "../../design-system";
import { useAuth } from "../../hooks/useAuth";
import MaintenanceItemsTab from "./MaintenanceItemsTab";
import MaintenanceRecordsTab from "./MaintenanceRecordsTab";
import SafetyRulesTab from "./SafetyRulesTab";
import ShopsTab from "./ShopsTab";
import VehiclesTab from "./VehiclesTab";
import "./VehiclePage.css";

const TABS = [
  { value: "rules", label: "안전수칙" },
  { value: "vehicles", label: "차량정보・보험" },
  { value: "items", label: "정비 체크리스트" },
  { value: "records", label: "정비 이력" },
  { value: "shops", label: "정비업체" },
];

/** 차량 > 차량관리 (docs/specs/04_VEHICLE.md). 안전수칙・정비 항목은 학원 공통, 나머지는 현재 지점 */
export default function VehiclePage() {
  const { session } = useAuth();
  const [tab, setTab] = useState("vehicles");
  const branchId = session.currentBranchId;
  const branchName = session.branches?.find((b) => b.id === branchId)?.name;
  const props = { branchId, branchName };

  return (
    <div className="ds-stack ds-stack--card">
      <Tabs variant="underline" label="차량관리 탭" items={TABS} value={tab} onChange={setTab} />
      {tab === "rules" && <SafetyRulesTab />}
      {tab === "vehicles" && <VehiclesTab key={branchId} {...props} />}
      {tab === "items" && <MaintenanceItemsTab />}
      {tab === "records" && <MaintenanceRecordsTab key={branchId} {...props} />}
      {tab === "shops" && <ShopsTab key={branchId} {...props} />}
    </div>
  );
}
