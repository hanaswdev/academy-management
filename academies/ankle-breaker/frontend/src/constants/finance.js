// 수입・지출 (28_FINANCE.md) 코드 → 이름・색

const options = (labels) => Object.entries(labels).map(([value, label]) => ({ value, label }));

export const TX_TYPES = { income: "수입", expense: "지출" };
export const TX_TYPE_OPTIONS = options(TX_TYPES);
export const TX_TYPE_TONES = { income: "blue", expense: "amber" };

export const METHODS = { toss: "토스(온라인)", transfer: "계좌이체", card: "카드", cash: "현금" };
export const METHOD_OPTIONS = options(METHODS);

export const ORIGINS = { manual: "수동", auto: "자동" };
export const ORIGIN_OPTIONS = options(ORIGINS);

export const TX_STATUSES = { completed: "완료", cancelled: "취소" };
export const TX_STATUS_TONES = { completed: "success", cancelled: "gray" };

/** 1234567 → "1,234,567" */
export const won = (n) => (n == null ? "-" : Number(n).toLocaleString("ko-KR"));
