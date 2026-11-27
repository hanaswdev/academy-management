import { useState } from "react";
import { LuLayoutList, LuShieldCheck } from "react-icons/lu";
import { Banner, Tabs } from "../../design-system";
import { useAuth } from "../../hooks/useAuth";
import MenuLayoutTab from "./MenuLayoutTab";
import MenuPermissionsTab from "./MenuPermissionsTab";
import "./MenusPage.css";

const TABS = [
  { value: "layout", label: "메뉴 구성", icon: LuLayoutList },
  { value: "permissions", label: "권한", icon: LuShieldCheck },
];

/** 설정 > 메뉴 관리 (docs/specs/02_MENUS.md). 원장과 원장이 권한을 준 매니저・지점장. 지점은 상단 지점 선택을 따른다. */
export default function MenusPage() {
  const { session } = useAuth();
  const [tab, setTab] = useState("layout");
  const branchId = session.currentBranchId;
  const branchName = session.branches?.find((b) => b.id === branchId)?.name;

  return (
    <div className="ds-stack ds-stack--card">
      <Tabs label="메뉴 관리" items={TABS} value={tab} onChange={setTab} variant="underline" />
      <Banner
        tone="info"
        title={`${branchName ?? "현재 지점"}의 ${tab === "layout" ? "메뉴 구성" : "메뉴 권한"}`}
        description="원장은 모든 지점의 모든 메뉴에 항상 접근합니다. 원장이 메뉴 관리 권한을 준 매니저・지점장도 이 화면에서 다른 스태프에게 권한을 줄 수 있습니다(자기 권한과 메뉴 관리 권한은 원장만 바꿉니다)."
      />
      {tab === "layout" ? (
        <MenuLayoutTab key={`layout-${branchId}`} branchId={branchId} />
      ) : (
        <MenuPermissionsTab key={`perm-${branchId}`} branchId={branchId} />
      )}
    </div>
  );
}
