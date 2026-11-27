// 스태프 표시 색상 (03_STAFF.md 입력 항목 "표시 색상") — 수업시간표・일정 캘린더(17, 23)에서 쓰는 색.
// DB에는 #RRGGBB로 저장한다. 값은 디자인 시스템 팔레트의 점 색(--tone-<이름>-dot, 라이트 단계)과 같다.
export const STAFF_COLORS = [
  { name: "blue", label: "파랑", hex: "#2384f5" },
  { name: "green", label: "초록", hex: "#12b76a" },
  { name: "teal", label: "청록", hex: "#14b8a6" },
  { name: "amber", label: "노랑", hex: "#f59e0b" },
  { name: "red", label: "빨강", hex: "#f04438" },
  { name: "purple", label: "보라", hex: "#7f56d9" },
  { name: "pink", label: "분홍", hex: "#c11574" },
  { name: "gray", label: "회색", hex: "#98a2b3" },
];

export const colorLabel = (hex) => STAFF_COLORS.find((c) => c.hex === hex?.toLowerCase())?.label ?? hex;
