import { useState } from "react";
import { Tabs } from "../../design-system";
import { HoursTab, NoticesTab, PricesTab, SettingsTab } from "./ManagementTabs";
import "./RentalPage.css";

const TABS = [
  { value: "prices", label: "가격표" },
  { value: "hours", label: "대관 가능 시간" },
  { value: "notices", label: "이용 규칙・대관 절차" },
  { value: "settings", label: "대관 설정" },
];

/** 렌탈 > 가격표・이용수칙 (docs/specs/09_RENTAL_MANAGEMENT.md). 현재 지점 */
export default function RentalManagementPage() {
  const [tab, setTab] = useState("prices");
  return (
    <div className="ds-stack ds-stack--card">
      <Tabs variant="underline" label="가격표・이용수칙 탭" items={TABS} value={tab} onChange={setTab} />
      {tab === "prices" && <PricesTab />}
      {tab === "hours" && <HoursTab />}
      {tab === "notices" && <NoticesTab />}
      {tab === "settings" && <SettingsTab />}
    </div>
  );
}
