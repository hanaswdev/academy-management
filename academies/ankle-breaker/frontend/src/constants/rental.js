// 렌탈 (09_RENTAL_MANAGEMENT.md, 10_RENTAL_RESERVATIONS.md) 코드 → 이름・색

const options = (labels) => Object.entries(labels).map(([value, label]) => ({ value, label }));

export const PURPOSES = { game: "게임", filming: "촬영" };
export const PURPOSE_OPTIONS = options(PURPOSES);
export const UNITS = { court: "코트", person: "1인" };
export const UNIT_OPTIONS = options(UNITS);
export const PRICE_STATES = { current: "적용 중", scheduled: "적용 예정", past: "지난 가격" };
export const PRICE_STATE_TONES = { current: "success", scheduled: "info", past: "gray" };

export const RES_STATUSES = { pending: "예약대기", confirmed: "예약완료", completed: "이용완료", cancelled: "취소" };
export const RES_STATUS_OPTIONS = options(RES_STATUSES);
export const RES_STATUS_TONES = { pending: "warning", confirmed: "info", completed: "success", cancelled: "gray" };

export const PAY_METHODS = { transfer: "계좌이체", card: "카드", cash: "현금" };
export const PAY_METHOD_OPTIONS = options(PAY_METHODS);
export const CANCEL_BY = { customer: "예약자 사정", academy: "학원 사정" };

export const won = (n) => `${Number(n ?? 0).toLocaleString("ko-KR")}원`;
export const hoursText = (h) => `${Number.isInteger(h) ? h : h.toFixed(1)}시간`;
