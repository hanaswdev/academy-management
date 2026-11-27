// 홍보: 현수막 (07_BANNERS.md), 전단지 (08_BROCHURES.md) 코드 → 이름・색

const options = (labels) => Object.entries(labels).map(([value, label]) => ({ value, label }));

export const PRODUCTION_STATUSES = { in_progress: "제작중", completed: "완료", cancelled: "취소" };
export const PRODUCTION_STATUS_OPTIONS = options(PRODUCTION_STATUSES);
export const PRODUCTION_STATUS_TONES = { in_progress: "warning", completed: "success", cancelled: "gray" };

// 전단지 제작 상태는 이름만 다르다(명세: 진행 중)
export const BROCHURE_STATUSES = { in_progress: "진행 중", completed: "완료", cancelled: "취소" };
export const BROCHURE_STATUS_OPTIONS = options(BROCHURE_STATUSES);

// 설치 화면 상태(날짜로 계산) — 서버 install_state
export const INSTALL_STATES = {
  scheduled: "설치예정",
  installed: "설치중",
  overdue: "철거 확인 필요",
  removed: "철거・종료",
  cancelled: "취소",
};
export const INSTALL_STATE_OPTIONS = options(INSTALL_STATES);
export const INSTALL_STATE_TONES = { scheduled: "warning", installed: "info", overdue: "error", removed: "gray", cancelled: "gray" };
// 저장 상태(수정 화면)
export const INSTALL_STATUS_OPTIONS = [
  { value: "active", label: "진행 (날짜로 자동)" },
  { value: "removed", label: "철거 완료" },
  { value: "cancelled", label: "취소" },
];
