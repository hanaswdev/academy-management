// 차량 관리 (04_VEHICLE.md) 코드 → 이름

export const USAGE_LABELS = { shuttle: "셔틀", business: "업무용", other: "기타" };
export const USAGE_OPTIONS = Object.entries(USAGE_LABELS).map(([value, label]) => ({ value, label }));

export const FUEL_OPTIONS = ["경유", "휘발유", "LPG", "전기", "하이브리드", "수소"].map((v) => ({ value: v, label: v }));

export const FREQUENCY_LABELS = {
  daily: "매일",
  weekly: "매주",
  monthly: "매월",
  yearly: "매년",
  "2y": "2년",
  "3y": "3년",
  "5y": "5년",
  as_needed: "필요시",
};
export const FREQUENCY_OPTIONS = Object.entries(FREQUENCY_LABELS).map(([value, label]) => ({ value, label }));
/** 매일・매주・매월은 셔틀 화면에서 하는 점검, 그 외는 정비소 정비 */
export const isInspection = (frequency) => ["daily", "weekly", "monthly"].includes(frequency);

export const INSURANCE_STATUS = {
  valid: { label: "유효", tone: "success" },
  expiring: { label: "만기 임박", tone: "warning" },
  upcoming: { label: "시작 전", tone: "info" },
  expired: { label: "만료", tone: "gray" },
};

export const won = (n) => (n == null ? "-" : `${Number(n).toLocaleString()}원`);
export const km = (n) => (n == null ? "-" : Number(n).toLocaleString());
/** 숫자 입력 칸: 숫자만 남기고 천 단위 쉼표 */
export const digits = (v) => {
  const d = String(v ?? "").replace(/[^0-9]/g, "");
  return d ? Number(d).toLocaleString() : "";
};
export const toInt = (v) => {
  const d = String(v ?? "").replace(/[^0-9]/g, "");
  return d ? Number(d) : null;
};
