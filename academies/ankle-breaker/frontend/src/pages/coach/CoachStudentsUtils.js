/** 코칭스태프 > 수강생 (24_COACH_STUDENTS.md) 공용 값 */

const WEEKDAYS = "일월화수목금토";

export const kstToday = () => new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Seoul" });

/** YYYY-MM-DD → 11.27(금) */
export const dayLabel = (ymd) => {
  const d = new Date(`${ymd}T00:00:00`);
  return `${d.getMonth() + 1}.${d.getDate()}(${WEEKDAYS[d.getDay()]})`;
};

export const sessionTitle = (s) => (s.class_kind === "private" ? `개인-${s.coach_name}${s.capacity ? ` ${s.capacity}:1` : ""}` : s.short_name);

export const subjectsText = (subjects) =>
  subjects?.length ? subjects.map((x) => (x.step_name ? `${x.name} ${x.step_name}` : x.name)).join(", ") : null;

export const ATTENDANCE_ITEMS = [
  { value: "present", label: "출석" },
  { value: "late", label: "지각" },
  { value: "absent", label: "결석" },
  { value: "none", label: "미체크" },
];

export const ATTENDANCE_LABELS = { present: "출석", late: "지각", absent: "결석" };
export const ATTENDANCE_TONES = { present: "green", late: "amber", absent: "red" };

/** 수업 카드의 출석 체크 진행 표시 { tone, text } */
export const progressTag = (s) => {
  if (s.status === "cancelled") return { tone: "gray", text: "휴강" };
  if (!s.active) return null;
  if (s.unchecked_alert) return { tone: "red", text: `미체크 ${s.active - s.checked}` };
  const tone = s.checked === s.active ? "green" : s.checked ? "amber" : "gray";
  return { tone, text: `체크 ${s.checked}/${s.active}` };
};
