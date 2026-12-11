import { useState } from "react";
import { BrowserRouter, Navigate, Route, Routes, useLocation } from "react-router-dom";
import { LuLock, LuMapPinOff, LuMenu } from "react-icons/lu";
import {
  AppHeader,
  EmptyState,
  FloatButton,
  FloatDock,
  Loading,
  PageHeader,
  PageShell,
  useIsPhone,
  useMedia,
} from "./design-system";
import SessionControls from "./components/SessionControls";
import Sidebar from "./components/Sidebar";
import { AuthProvider } from "./context/AuthContext.jsx";
import { MenuProvider, useMenus } from "./context/MenuContext.jsx";
import { useAuth } from "./hooks/useAuth";
import { useMenuLog } from "./hooks/useMenuLog";
import AgreePage from "./pages/auth/AgreePage";
import RenewPage from "./pages/auth/RenewPage";
import RefundPolicyPage from "./pages/auth/RefundPolicyPage";
import PasswordSetupPage from "./pages/auth/PasswordSetupPage";
import BranchesPage from "./pages/branches/BranchesPage";
import CourtsPage from "./pages/courts/CourtsPage";
import FacilityPage from "./pages/facility/FacilityPage";
import SchedulePage from "./pages/schedule/SchedulePage";
import FinancePage from "./pages/finance/FinancePage";
import BannersPage from "./pages/promotion/BannersPage";
import BrochuresPage from "./pages/promotion/BrochuresPage";
import MessageHistoryPage from "./pages/messages/MessageHistoryPage";
import MessageTemplatesPage from "./pages/messages/MessageTemplatesPage";
import ClassSchedulePage from "./pages/class/ClassSchedulePage";
import CurriculumPage from "./pages/class/CurriculumPage";
import DiscountsPage from "./pages/class/DiscountsPage";
import GroupClassesPage from "./pages/class/GroupClassesPage";
import PricingPage from "./pages/class/PricingPage";
import RentalManagementPage from "./pages/rental/RentalManagementPage";
import RentalReservationsPage from "./pages/rental/RentalReservationsPage";
import MatchesPage from "./pages/competition/MatchesPage";
import CounselPage from "./pages/member/CounselPage";
import MembersPage from "./pages/member/MembersPage";
import RostersPage from "./pages/competition/RostersPage";
import LoginPage from "./pages/LoginPage";
import MenuPlaceholderPage from "./pages/MenuPlaceholderPage";
import MenusPage from "./pages/menus/MenusPage";
import NotFoundPage from "./pages/NotFoundPage";
import StaffPage from "./pages/staff/StaffPage";
import UniformPage from "./pages/uniform/UniformPage";
import OverviewPage from "./pages/dashboard/OverviewPage";
import ShuttlePage from "./pages/coach/ShuttlePage";
import FacilityInspectionPage from "./pages/coach/FacilityInspectionPage";
import CoachSchedulePage from "./pages/coach/CoachSchedulePage";
import CoachStudentsPage from "./pages/coach/CoachStudentsPage";
import EmergencyPage from "./pages/coach/EmergencyPage";
import VehiclePage from "./pages/vehicle/VehiclePage";
import "./App.css";

const basename = import.meta.env.BASE_URL.replace(/\/$/, "");

// 화면을 만들면 여기에 menus.code → 컴포넌트를 더한다. 없는 화면은 준비 중.
// 경로는 서버 메뉴의 path를 쓴다(메뉴 관리에서 바꿀 수 있다).
const SCREENS = {
  settings_branches: BranchesPage,
  settings_menus: MenusPage,
  settings_staff: StaffPage,
  vehicle_management: VehiclePage,
  facility_courts: CourtsPage,
  facility_checklist: FacilityPage,
  dashboard_schedule: SchedulePage,
  dashboard_finance: FinancePage,
  promotion_banners: BannersPage,
  promotion_brochures: BrochuresPage,
  message_templates: MessageTemplatesPage,
  message_history: MessageHistoryPage,
  class_schedule: ClassSchedulePage,
  member_members: MembersPage,
  member_counsel: CounselPage,
  uniform: UniformPage,
  dashboard_overview: OverviewPage,
  coach_shuttle: ShuttlePage,
  coach_facility_inspection: FacilityInspectionPage,
  coach_schedule: CoachSchedulePage,
  coach_students: CoachStudentsPage,
  coach_emergency_contacts: EmergencyPage,
  class_group: GroupClassesPage,
  class_curriculum: CurriculumPage,
  class_discounts: DiscountsPage,
  class_pricing: PricingPage,
  rental_management: RentalManagementPage,
  rental_reservations: RentalReservationsPage,
  competition_rosters: RostersPage,
  competition_matches: MatchesPage,
};

const centered = (node) => <div className="app-loading">{node}</div>;

function ProtectedLayout() {
  const { status, session } = useAuth();
  if (status === "loading") return centered(<Loading loading type="spinner" />);
  if (status !== "authenticated") return <Navigate to="/login" replace />;
  return (
    <MenuProvider branchId={session.currentBranchId}>
      <Shell />
    </MenuProvider>
  );
}

/**
 * 화면 틀 (ANKLE-BREAKER.md §4)
 * - 1024 이상: 왼쪽 메뉴 + 상단 바(경로 · 지점 선택 · 사용자 · 로그아웃) + 본문 제목・설명
 * - 1024 미만: 떠 있는 메뉴 버튼으로 슬라이드 메뉴(드로어)를 연다
 * - 메뉴・제목・설명은 서버 메뉴(/api/menus/me). 권한 없는 화면은 막는다.
 */
function Shell() {
  const { session } = useAuth();
  const { status: menuStatus, menus, error: menuError, reloadMenus } = useMenus();
  const location = useLocation();
  const phone = useIsPhone();
  const wide = useMedia("(min-width: 1024px)");
  const [menuOpen, setMenuOpen] = useState(false);
  useMenuLog(location.pathname);

  const menu = menus.find((m) => m.path === location.pathname);
  const title = menu?.name ?? "";
  const breadcrumb = menu ? [{ label: menu.category }, { label: menu.name }] : undefined;

  // 접근할 수 있는 메뉴만 경로가 생긴다. 권한이 없거나 없는 경로는 "페이지 없음".
  // 상단에서 지점을 바꾸면 화면을 새로 그려(key) 그 지점의 데이터를 다시 불러온다.
  let body = (
    <Routes key={session.currentBranchId}>
      <Route index element={<HomeRedirect />} />
      {menus.map((m) => {
        const Screen = SCREENS[m.code] ?? MenuPlaceholderPage;
        return <Route key={m.id} path={m.path} element={<Screen />} />;
      })}
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
  if (session.currentBranchId == null) {
    body = (
      <EmptyState icon={LuMapPinOff} title="접근 가능한 지점이 없습니다" description="원장에게 지점 소속을 요청하세요." />
    );
  } else if (menuStatus === "loading") {
    body = centered(<Loading loading type="spinner" />);
  } else if (menuStatus === "error") {
    body = (
      <EmptyState
        kind="error"
        title="메뉴를 불러오지 못했습니다"
        description={menuError}
        action={{ label: "다시 시도", onClick: reloadMenus }}
      />
    );
  }

  return (
    <PageShell
      wide="table"
      screenKey={location.key}
      header={
        phone ? (
          <PageHeader title={title} trail={<SessionControls compact />} />
        ) : (
          <AppHeader breadcrumb={breadcrumb} trail={<SessionControls />} />
        )
      }
      sidebar={
        <Sidebar
          academyName={session.academy.name}
          menus={menus}
          open={menuOpen}
          onOpen={() => setMenuOpen(true)}
          onClose={() => setMenuOpen(false)}
        />
      }
    >
      {!phone && title && <PageHeader title={title} description={menu?.description} />}
      {phone && menu?.description && <p className="page-description">{menu.description}</p>}
      {body}
      {!wide && (
        <FloatDock>
          <FloatButton primary icon={LuMenu} label="메뉴" onClick={() => setMenuOpen(true)} />
        </FloatDock>
      )}
    </PageShell>
  );
}

/** 첫 화면: 접근할 수 있는 메뉴 중 맨 위 (02_MENUS.md) */
function HomeRedirect() {
  const { status, menus } = useMenus();
  if (status !== "ready") return null;
  if (!menus.length)
    return <EmptyState icon={LuLock} title="접근 가능한 메뉴가 없습니다" description="원장에게 메뉴 권한을 요청하세요." />;
  return <Navigate to={menus[0].path} replace />;
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter basename={basename}>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/reset-password" element={<PasswordSetupPage />} />
          <Route path="/agree/:code" element={<AgreePage />} />
          <Route path="/renew/:code" element={<RenewPage />} />
          <Route path="/refund-policy" element={<RefundPolicyPage />} />
          <Route path="/*" element={<ProtectedLayout />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
