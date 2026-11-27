import * as Lu from "react-icons/lu";
import * as Tb from "react-icons/tb";
import { LuCircle } from "react-icons/lu";

// 메뉴 카테고리 아이콘은 이름으로 저장한다 (02_MENUS.md).
//   Lucide: "layout-dashboard"      → LuLayoutDashboard (화면 아이콘의 기본 셋, 디자인 시스템 규칙)
//   Tabler: "tb:ball-basketball"    → TbBallBasketball  (카테고리 아이콘 고르기에서만 쓰는 추가 셋, 선 모양이 Lucide와 같다)
// 접두어가 없으면 Lucide다. 화면 버튼 등의 아이콘은 계속 react-icons/lu만 쓴다.

export const ICON_SETS = [
  { value: "lu", label: "Lucide", prefix: "", module: Lu, comp: "Lu" },
  { value: "tb", label: "Tabler", prefix: "tb:", module: Tb, comp: "Tb" },
];

const pascal = (name) =>
  String(name)
    .split("-")
    .map((p) => p.charAt(0).toUpperCase() + p.slice(1))
    .join("");

const kebab = (componentName) =>
  componentName
    .slice(2)
    .replace(/([a-z0-9])([A-Z])/g, "$1-$2")
    .replace(/([A-Za-z])([0-9])/g, "$1-$2")
    .toLowerCase();

const setOf = (fullName) => ICON_SETS.find((s) => s.prefix && String(fullName).startsWith(s.prefix)) ?? ICON_SETS[0];

/** 저장된 아이콘 이름(접두어 포함) → 아이콘 컴포넌트 (없으면 원) */
export function menuIcon(fullName) {
  const set = setOf(fullName);
  const name = String(fullName ?? "").slice(set.prefix.length);
  return set.module[set.comp + pascal(name)] ?? LuCircle;
}

/** 예전 이름 — Lucide 이름도 menuIcon으로 그대로 그린다 */
export const lucideIcon = menuIcon;

const cache = {};

/** 아이콘 고르기 팝업용 목록: [{ name: "tb:ball-basketball", label: "ball-basketball", Icon }] */
export function iconChoices(setValue) {
  if (cache[setValue]) return cache[setValue];
  const set = ICON_SETS.find((s) => s.value === setValue) ?? ICON_SETS[0];
  cache[setValue] = Object.keys(set.module)
    .filter((k) => k.startsWith(set.comp) && typeof set.module[k] === "function")
    .map((k) => ({ label: kebab(k), Icon: set.module[k] }))
    // 이름 ↔ 컴포넌트가 정확히 왕복하는 것만 (저장한 이름으로 다시 그릴 수 있어야 한다)
    .filter((c) => set.module[set.comp + pascal(c.label)] === c.Icon)
    .map((c) => ({ ...c, name: set.prefix + c.label }));
  return cache[setValue];
}

export const iconSetOf = (fullName) => setOf(fullName).value;
