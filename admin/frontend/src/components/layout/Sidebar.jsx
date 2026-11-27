import clsx from "clsx";
import { NavLink } from "react-router-dom";
import { HiChevronDoubleLeft, HiChevronDoubleRight } from "react-icons/hi2";
import { NAV_ITEMS } from "./navItems";
import "./Sidebar.css";

export function NavList({ collapsed, onNavigate }) {
  return (
    <nav className="sidebar__nav" aria-label="주 메뉴">
      {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
        <NavLink
          key={to}
          to={to}
          title={collapsed ? label : undefined}
          onClick={onNavigate}
          className={({ isActive }) => clsx("sidebar__nav-item", isActive && "sidebar__nav-item--active")}
        >
          <Icon className="sidebar__nav-icon" aria-hidden />
          {!collapsed && <span>{label}</span>}
        </NavLink>
      ))}
    </nav>
  );
}

export function Brand({ collapsed }) {
  return (
    <div className="sidebar__brand">
      <span className="sidebar__logo" aria-hidden>
        A
      </span>
      {!collapsed && <span className="sidebar__brand-text">Academy Admin</span>}
    </div>
  );
}

export default function Sidebar({ collapsed, onToggle }) {
  return (
    <aside className={clsx("sidebar", collapsed && "sidebar--collapsed")}>
      <Brand collapsed={collapsed} />
      <NavList collapsed={collapsed} />
      <button
        type="button"
        className="sidebar__toggle"
        onClick={onToggle}
        aria-label={collapsed ? "사이드바 펼치기" : "사이드바 접기"}
      >
        {collapsed ? <HiChevronDoubleRight /> : <HiChevronDoubleLeft />}
      </button>
    </aside>
  );
}
