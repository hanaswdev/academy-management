// 수업관리: 커리큘럼(13)・할인(14)・가격(15) 코드 → 이름・색

const options = (labels) => Object.entries(labels).map(([value, label]) => ({ value, label }));

export const LEVELS = { beginner: "초급", intermediate: "중급", advanced: "상급" };
export const LEVEL_OPTIONS = options(LEVELS);

export const CLASS_TYPES = { hobby: "hobby", advanced: "advanced(team)" };
export const CLASS_TYPE_OPTIONS = options(CLASS_TYPES);
export const CLASS_TYPE_TONES = { hobby: "blue", advanced: "purple" };

export const DISCOUNT_TYPES = { family: "가족 할인", manual: "추가 할인" };
export const DISCOUNT_TYPE_OPTIONS = options(DISCOUNT_TYPES);
export const DISCOUNT_TYPE_TONES = { family: "purple", manual: "blue" };

export const won = (n) => (n == null ? "-" : `${Number(n).toLocaleString("ko-KR")}원`);
export const rateText = (r) => (r == null ? "-" : `${Number.isInteger(Number(r)) ? Number(r) : Number(r).toFixed(2).replace(/0+$/, "")}%`);
export const rangeText = (min, max) => (max == null ? `${min}회 이상` : min === max ? `${min}회` : `${min}~${max}회`);
export const lines = (text) => (text ?? "").split("\n").filter((x) => x.trim());
export const today = () => new Date().toLocaleDateString("sv-SE");
export const ratio = (n) => `${n}:1`;

// 그룹 수업(16) level, 수업시간표(17)
export const GROUP_LEVELS = { lower: "저학년", upper: "고학년", beginner: "초급", intermediate: "중급", advanced: "상급" };
export const GROUP_LEVEL_OPTIONS = options(GROUP_LEVELS);
export const KIND_FILTERS = [
  { value: "", label: "전체" },
  { value: "private", label: "private" },
  { value: "hobby", label: "hobby" },
  { value: "advanced", label: "advanced" },
];
export const WEEKDAY_NAMES = ["월", "화", "수", "목", "금", "토", "일"]; // 1 월 ~ 7 일 (서버 weekday - 1)
export const CANCEL_REASONS = ["공휴일", "휴원", "코치 사정", "시설 문제", "기타"];
export const ageText = (min, max) => (max == null ? `${min}세 이상` : `${min}-${max}세`);
