import { useCallback, useEffect, useState } from "react";
import { Link, Outlet } from "react-router-dom";
import { api } from "../../services/api";
import { SETTINGS_CHANGED } from "../../utils/constants";
import AttentionBanner from "../common/AttentionBanner";
import Header from "./Header";
import MobileNav from "./MobileNav";
import Sidebar from "./Sidebar";
import "./AppLayout.css";

export default function AppLayout() {
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem("sidebar") === "collapsed");
  const [mobileOpen, setMobileOpen] = useState(false);
  const [maintenance, setMaintenance] = useState(null);

  const loadMaintenance = useCallback(() => {
    api
      .get("/settings")
      .then(({ data }) => setMaintenance(data.maintenance))
      .catch(() => {});
  }, []);

  useEffect(() => {
    loadMaintenance();
    window.addEventListener(SETTINGS_CHANGED, loadMaintenance);
    return () => window.removeEventListener(SETTINGS_CHANGED, loadMaintenance);
  }, [loadMaintenance]);

  const toggle = () => {
    setCollapsed((c) => {
      localStorage.setItem("sidebar", c ? "expanded" : "collapsed");
      return !c;
    });
  };

  return (
    <div className="app__layout">
      <Sidebar collapsed={collapsed} onToggle={toggle} />
      <MobileNav open={mobileOpen} onOpenChange={setMobileOpen} />
      <div className="app__main">
        <Header onMenu={() => setMobileOpen(true)} />
        {maintenance?.enabled && (
          <AttentionBanner tone="warning" className="app__banner">
            점검 모드가 켜져 있습니다{maintenance.message ? ` — ${maintenance.message}` : ""}.{" "}
            <Link to="/settings">설정에서 변경</Link>
          </AttentionBanner>
        )}
        <main className="app__content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
