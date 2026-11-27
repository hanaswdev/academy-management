import { useState } from "react";
import { Banner, Tabs } from "../../design-system";
import { useApiData } from "../../hooks/useApiData";
import NumbersTab from "./NumbersTab";
import OrdersTab from "./OrdersTab";
import RequestsTab from "./RequestsTab";
import SettingsTab from "./SettingsTab";
import "../member/MemberPage.css";
import "./UniformPage.css";

const TABS = [
  { value: "requests", label: "유니폼 주문" },
  { value: "orders", label: "업체 주문" },
  { value: "numbers", label: "등번호 조회" },
  { value: "settings", label: "유니폼 설정" },
];

/** 유니폼 > 유니폼・백넘버 관리 (docs/specs/18_UNIFORM.md). 현재 지점 */
export default function UniformPage() {
  const [tab, setTab] = useState("requests");
  const [orderVersion, setOrderVersion] = useState(0);
  const settings = useApiData("/api/uniform/settings");
  return (
    <div className="ds-stack ds-stack--card">
      <Tabs variant="underline" label="유니폼 탭" items={TABS} value={tab} onChange={setTab} />
      {settings.error && <Banner tone="error" title={settings.error} action={{ label: "다시 시도", onClick: settings.reload }} />}
      {settings.data && (
        <>
          {tab === "requests" && <RequestsTab settings={settings.data} onOrdered={() => setOrderVersion((n) => n + 1)} />}
          {tab === "orders" && <OrdersTab version={orderVersion} />}
          {tab === "numbers" && <NumbersTab />}
          {tab === "settings" && <SettingsTab key={settings.data.pickup_note ?? ""} settings={settings.data} onChanged={() => settings.reload()} />}
        </>
      )}
    </div>
  );
}
