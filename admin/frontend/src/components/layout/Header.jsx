import { DropdownMenu } from "radix-ui";
import { Link, useLocation } from "react-router-dom";
import {
  HiArrowRightOnRectangle,
  HiBars3,
  HiOutlineComputerDesktop,
  HiOutlineMoon,
  HiOutlineSun,
  HiOutlineUserCircle,
} from "react-icons/hi2";
import useAuth from "../../hooks/useAuth";
import useTheme from "../../hooks/useTheme";
import Avatar from "../common/Avatar";
import { NAV_ITEMS } from "./navItems";
import "./Header.css";

const THEMES = [
  { value: "light", label: "라이트", icon: HiOutlineSun },
  { value: "dark", label: "다크", icon: HiOutlineMoon },
  { value: "system", label: "시스템", icon: HiOutlineComputerDesktop },
];

export default function Header({ onMenu }) {
  const { user, logout } = useAuth();
  const [theme, setTheme] = useTheme();
  const { pathname } = useLocation();
  const section = NAV_ITEMS.find((n) => pathname.startsWith(n.to))?.label ?? (pathname.startsWith("/account") ? "계정" : "");

  return (
    <header className="app-header">
      <button type="button" className="app-header__menu-button" onClick={onMenu} aria-label="메뉴 열기">
        <HiBars3 />
      </button>
      <div className="app-header__breadcrumb">{section}</div>
      <DropdownMenu.Root>
        <DropdownMenu.Trigger className="app-header__user" aria-label="사용자 메뉴">
          <Avatar name={user?.name || user?.email} />
          <span className="app-header__user-email">{user?.email}</span>
        </DropdownMenu.Trigger>
        <DropdownMenu.Portal>
          <DropdownMenu.Content className="menu" align="end" sideOffset={6}>
            <DropdownMenu.Label className="menu__label">{user?.email}</DropdownMenu.Label>
            <DropdownMenu.Item className="menu__item" asChild>
              <Link to="/account">
                <HiOutlineUserCircle /> 계정
              </Link>
            </DropdownMenu.Item>
            <DropdownMenu.Separator className="menu__separator" />
            <DropdownMenu.Label className="menu__label">테마</DropdownMenu.Label>
            <DropdownMenu.RadioGroup value={theme} onValueChange={setTheme}>
              {THEMES.map(({ value, label, icon: Icon }) => (
                <DropdownMenu.RadioItem key={value} value={value} className="menu__item">
                  <Icon /> {label}
                  <DropdownMenu.ItemIndicator className="menu__indicator">●</DropdownMenu.ItemIndicator>
                </DropdownMenu.RadioItem>
              ))}
            </DropdownMenu.RadioGroup>
            <DropdownMenu.Separator className="menu__separator" />
            <DropdownMenu.Item className="menu__item menu__item--danger" onSelect={logout}>
              <HiArrowRightOnRectangle /> 로그아웃
            </DropdownMenu.Item>
          </DropdownMenu.Content>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>
    </header>
  );
}
