// 프론트엔드에 있는 화면 목록 (menus.code → 기본 이름). 화면은 code로 찾는다.
// 서비스 경로(path)・이름・카테고리・아이콘・순서・설명은 서버 메뉴(/api/menus/me)가 정한다 — 메뉴 관리에서 경로를 바꿔도 화면은 그대로 붙는다.
export const PAGE_LABELS = {
  dashboard_overview: "운영현황",
  dashboard_schedule: "학원일정",
  dashboard_finance: "수입・지출",
  message_templates: "메시지 관리",
  message_history: "발송현황",
  coach_emergency_contacts: "긴급연락처",
  coach_students: "수강생",
  coach_schedule: "일정",
  coach_facility_inspection: "시설 점검",
  coach_shuttle: "셔틀",
  member_counsel: "상담",
  member_members: "멤버・등록",
  uniform: "유니폼・백넘버 관리",
  class_schedule: "수업시간표",
  class_group: "그룹 수업",
  class_pricing: "가격",
  class_discounts: "할인",
  class_curriculum: "커리큘럼",
  competition_matches: "대회・시합",
  competition_rosters: "선수관리",
  rental_reservations: "예약현황",
  rental_management: "가격표・이용수칙",
  promotion_brochures: "전단지",
  promotion_banners: "현수막",
  facility_checklist: "시설관리",
  facility_courts: "코트",
  vehicle_management: "차량관리",
  settings_staff: "스태프 관리",
  settings_menus: "메뉴 관리",
  settings_branches: "지점 관리",
};

export const ROLE_LABELS = {
  owner: "원장",
  developer: "개발자",
  branch_manager: "지점장",
  manager: "매니저",
  coach: "코치",
  staff: "스태프",
};

/** 원장(학원 관리 시스템이 정한 한 명)과 개발자는 모든 지점・모든 메뉴에 접근한다 */
export const isSuperRole = (role) => role === "owner" || role === "developer";

/** /api/menus/me 결과를 카테고리 묶음으로: [{ category, items: [menu] }] (서버 정렬 그대로) */
export function groupMenus(menus) {
  const groups = [];
  for (const m of menus) {
    let g = groups[groups.length - 1];
    if (!g || g.category !== m.category) {
      g = { category: m.category, items: [] };
      groups.push(g);
    }
    g.items.push(m);
  }
  return groups;
}
