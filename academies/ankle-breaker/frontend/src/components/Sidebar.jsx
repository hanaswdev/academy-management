import { useLocation, useNavigate } from "react-router-dom";
import { Sidebar as DsSidebar } from "../design-system";
import emblem from "../assets/images/icon_ankle-breaker_mark.png";
import { groupMenus } from "../constants/menus";
import { menuIcon } from "../utils/icons";

/**
 * 왼쪽 메뉴 (02_MENUS.md): 서버가 준 메뉴를 카테고리마다 접히는 묶음으로 그린다.
 * 지금 화면이 든 묶음은 늘 펴서 그린다(접은 묶음은 storageKey로 기억). 묶음 아이콘은 카테고리 아이콘(메뉴 관리에서 정함).
 * 메뉴 줄은 DS 접는 묶음 규칙대로 글만 그린다.
 */
export default function Sidebar({ academyName, menus, open, onOpen, onClose }) {
  const location = useLocation();
  const navigate = useNavigate();
  const home = menus[0]?.path;

  const sections = groupMenus(menus).map((g) => ({
    title: g.category,
    icon: menuIcon(g.items[0].category_icon),
    collapsible: true,
    defaultOpen: false,
    items: g.items.map((m) => ({ id: m.path, label: m.name })),
  }));

  return (
    <DsSidebar
      brand={{
        name: academyName,
        mark: <img src={emblem} alt="" />,
        onHome: home ? () => navigate(home) : undefined,
        atHome: location.pathname === home,
      }}
      sections={sections}
      current={location.pathname}
      onNavigate={(path) => navigate(path)}
      storageKey="ankle-breaker.sidebar"
      open={open}
      onOpen={onOpen}
      onClose={onClose}
    />
  );
}
