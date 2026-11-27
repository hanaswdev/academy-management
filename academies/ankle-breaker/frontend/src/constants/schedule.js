// 학원일정 (29_SCHEDULE.md) 코드 → 이름・색・아이콘
import { LuBan, LuBus, LuCalendarCheck, LuCalendarClock, LuCalendarX, LuGraduationCap, LuCalendarDays, LuTrophy, LuFlag, LuMegaphone, LuNewspaper, LuShieldAlert, LuStickyNote, LuTrash2, LuUser, LuWrench } from "react-icons/lu";

const options = (labels) => Object.entries(labels).map(([value, label]) => ({ value, label }));

// 일정 종류(필터). 서버 /api/schedule의 kinds 순서를 따르고, 색과 아이콘만 여기서 정한다.
export const KIND_META = {
  class: { tone: "blue", icon: LuGraduationCap },
  class_cancelled: { tone: "red", icon: LuBan },
  competition: { tone: "pink", icon: LuTrophy },
  rental: { tone: "purple", icon: LuCalendarCheck },
  banner: { tone: "teal", icon: LuFlag },
  brochure: { tone: "blue", icon: LuNewspaper },
  vehicle_insurance: { tone: "red", icon: LuShieldAlert },
  waste: { tone: "gray", icon: LuTrash2 },
  vehicle_maintenance: { tone: "amber", icon: LuWrench },
  academy: { tone: "green", icon: LuCalendarDays },
  coach_off: { tone: "red", icon: LuCalendarX },
  // 코치 일정(23) 화면에서만 쓰는 종류
  lesson: { tone: "purple", icon: LuUser },
  shuttle: { tone: "green", icon: LuBus },
  street: { tone: "teal", icon: LuMegaphone },
  coach_available: { tone: "gray", icon: LuCalendarClock },
  coach_etc: { tone: "amber", icon: LuStickyNote },
};
export const kindMeta = (kind) => KIND_META[kind] ?? { tone: "gray", icon: LuCalendarDays };

export const EVENT_TYPES = {
  closure: "휴원",
  event: "행사",
  meeting: "회의",
  notice: "공지",
  vehicle_maintenance: "차량 정비",
  etc: "기타",
};
export const EVENT_TYPE_OPTIONS = options(EVENT_TYPES);
// 학원 일정 유형별 색(학원 일정 종류 안에서 구분)
export const EVENT_TYPE_TONES = {
  closure: "pink",
  event: "purple",
  meeting: "green",
  notice: "teal",
  vehicle_maintenance: "amber",
  etc: "blue",
};

export const REPEAT_RULES = { none: "반복 안 함", weekly: "매주", monthly: "매월" };
export const REPEAT_OPTIONS = options(REPEAT_RULES);

export const AUDIENCES = { all: "전 직원", coach: "코치", staff: "특정 스태프" };
export const AUDIENCE_OPTIONS = options(AUDIENCES);

export const SCOPE_OPTIONS = [
  { value: "this", label: "이 일정만" },
  { value: "following", label: "이 일정과 이후 일정" },
  { value: "all", label: "모든 반복 일정" },
];

/** 아이템 색: 학원 일정은 유형별, 나머지는 종류별 */
export const itemTone = (item) =>
  item.kind === "academy" ? (EVENT_TYPE_TONES[item.event_type] ?? "green") : kindMeta(item.kind).tone;
