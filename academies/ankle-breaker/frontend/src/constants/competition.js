// 대회・시합 (11_ROSTERS.md, 12_COMPETITION_MATCHES.md) 코드 → 이름・색

const options = (labels) => Object.entries(labels).map(([value, label]) => ({ value, label }));

export const GENDERS = { male: "남", female: "여" };
export const GENDER_OPTIONS = options(GENDERS);
export const ROSTER_GENDERS = { male: "남", female: "여", any: "혼성" };
export const ROSTER_GENDER_OPTIONS = options(ROSTER_GENDERS);
export const AGE_BASIS = { korean_year_age: "연 나이 (대회 연도 − 출생 연도)", international_age: "만 나이" };
export const AGE_BASIS_OPTIONS = options(AGE_BASIS);
export const POSITIONS = ["PG", "SG", "SF", "PF", "C"];
export const POSITION_OPTIONS = POSITIONS.map((p) => ({ value: p, label: p }));

export const TYPES = { tournament: "대회", match: "시합" };
export const TYPE_OPTIONS = options(TYPES);
export const STATES = { preparing: "준비중", ongoing: "진행중", finished: "종료", cancelled: "취소" };
export const STATE_OPTIONS = options(STATES);
export const STATE_TONES = { preparing: "warning", ongoing: "info", finished: "success", cancelled: "gray" };
export const STATUS_OPTIONS = [
  { value: "preparing", label: "진행 (날짜로 자동)" },
  { value: "finished", label: "종료" },
  { value: "cancelled", label: "취소" },
];

export const FEE_STATUSES = { waiting: "납부 전", completed: "납부 완료", exempt: "면제" };
export const FEE_TONES = { waiting: "warning", completed: "success", exempt: "gray" };
export const KINDS = { gather: "이동/집결", warmup: "웜업", game: "경기", rest: "휴식", etc: "기타" };
export const KIND_OPTIONS = options(KINDS);
export const KIND_TONES = { gather: "blue", warmup: "teal", game: "red", rest: "green", etc: "gray" };
export const PHASES = { departure: "출발", before_game: "경기 전", after_game: "경기 후" };
export const PHASE_OPTIONS = options(PHASES);
export const PAY_METHOD_OPTIONS = [
  { value: "transfer", label: "계좌이체" },
  { value: "card", label: "카드" },
  { value: "cash", label: "현금" },
];

// 기록지 항목 (득점은 계산: 3점×3 + 2점×2 + 자유투)
export const STAT_FIELDS = [
  ["oreb", "공격리바운드", "공리"],
  ["dreb", "수비리바운드", "수리"],
  ["blk", "블록", "블록"],
  ["stl", "스틸", "스틸"],
  ["tov", "턴오버", "턴오버"],
  ["pf", "파울", "파울"],
  ["fg3a", "3점시도", "3시도"],
  ["fg3m", "3점", "3점"],
  ["fg2a", "2점시도", "2시도"],
  ["fg2m", "2점", "2점"],
  ["fta", "자유투시도", "자유투시도"],
  ["ftm", "자유투", "자유투"],
  ["ast", "어시스트", "어시"],
];
export const pointsOf = (s) => (s.fg3m ?? 0) * 3 + (s.fg2m ?? 0) * 2 + (s.ftm ?? 0);
export const periodLabel = (p) => (p.startsWith("OT") ? p : `${p}Q`);

export const won = (n) => `${Number(n ?? 0).toLocaleString("ko-KR")}원`;
/** 'YYYY-MM-DD' 기준 나이(로스터 조건 표시용) */
export function ageOf(birth, ref, basis) {
  if (!birth) return null;
  const b = new Date(`${birth}T00:00`);
  const r = new Date(`${ref}T00:00`);
  if (basis === "korean_year_age") return r.getFullYear() - b.getFullYear();
  return r.getFullYear() - b.getFullYear() - (r.getMonth() < b.getMonth() || (r.getMonth() === b.getMonth() && r.getDate() < b.getDate()) ? 1 : 0);
}
