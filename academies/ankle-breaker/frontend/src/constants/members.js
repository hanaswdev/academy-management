// 회원관리: 멤버・등록(19_MEMBERS.md), 상담(20_COUNSEL.md) 코드 → 이름・색

import { formatTel } from "../design-system";

const options = (labels) => Object.entries(labels).map(([value, label]) => ({ value, label }));

export const MEMBER_STATUSES = { none: "미등록", trial: "체험중", trial_ended: "체험종료", active: "수업중", ended: "수업종료" };
export const MEMBER_STATUS_TONES = { none: "gray", trial: "purple", trial_ended: "amber", active: "success", ended: "gray" };
export const GENDERS = { male: "남", female: "여" };
export const GENDER_OPTIONS = options(GENDERS);
export const GUARDIAN_RELATIONS = ["부", "모", "조부", "조모", "기타"];
export const AGREE_METHODS = { in_person: "대면", message: "메시지" };

export const ENR_STATUSES = { waiting_payment: "입금대기", paid: "결제완료", completed: "수강완료", refunded: "환불", cancelled: "취소" };
export const ENR_STATUS_TONES = { waiting_payment: "warning", paid: "info", completed: "success", refunded: "gray", cancelled: "gray" };
export const PAYMENT_METHODS = { online: "온라인", transfer: "계좌이체", card: "카드", cash: "현금" };
export const PAYMENT_METHOD_OPTIONS = options(PAYMENT_METHODS);
export const PAID_METHODS = { toss: "토스(온라인)", transfer: "계좌이체", card: "카드", cash: "현금" };
export const PAID_METHOD_OPTIONS = options(PAID_METHODS);
export const STUDENT_OPTIONS = [1, 2, 3, 5, 10].map((n) => ({ value: String(n), label: `${n}:1` }));
export const CLASS_KIND_OPTIONS = [
  { value: "group", label: "group" },
  { value: "private", label: "private" },
];

export const COUNSEL_STATUSES = { consulting: "상담중", trial_scheduled: "체험예약", registered: "등록", not_registered: "미등록" };
export const COUNSEL_STATUS_OPTIONS = options(COUNSEL_STATUSES);
export const COUNSEL_STATUS_TONES = { consulting: "info", trial_scheduled: "purple", registered: "success", not_registered: "gray" };
export const CHANNELS = { phone: "전화", visit: "방문", kakao: "카카오 채널", other: "기타" };
export const CHANNEL_OPTIONS = options(CHANNELS);
export const RELATIONS = { self: "본인", father: "부", mother: "모", grandfather: "조부", grandmother: "조모", other: "기타" };
export const RELATION_OPTIONS = options(RELATIONS);
export const SOURCES = {
  kakao: "카카오 채널",
  youtube: "유튜브",
  instagram: "인스타그램",
  naver: "네이버",
  web: "웹 검색",
  referral: "지인 소개",
  brochure: "전단지",
  banner: "현수막",
  walk_in: "지나가다",
  other: "기타",
};
export const SOURCE_OPTIONS = options(SOURCES);

export const WEEKDAYS = ["일", "월", "화", "수", "목", "금", "토"];
export const won = (n) => (n == null ? "-" : `${Number(n).toLocaleString("ko-KR")}원`);
export const num = (n) => Number(n ?? 0).toLocaleString("ko-KR");
export const tel = (v) => (v ? formatTel(v) : "-");
export const yn = (v) => (v ? "Y" : "N");
export const pct = (v) => (v == null ? "-" : `${v}%`);

const pad = (n) => String(n).padStart(2, "0");
export const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const todayStr = () => ymd(new Date());
/** 지금 시각(로컬) "YYYY-MM-DDTHH:mm" — DatePicker day-time 값 */
export const nowLocal = () => {
  const d = new Date();
  return `${ymd(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};
/** ISO(+09:00 등) → "YYYY-MM-DD HH:mm"(로컬) */
export const dt = (iso) => {
  if (!iso) return "-";
  const d = new Date(iso);
  return `${ymd(d)} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
};
/** ISO → DatePicker day-time 값 */
export const dtValue = (iso) => (iso ? dt(iso).replace(" ", "T") : "");
export const addDays = (s, n) => {
  const d = new Date(`${s}T00:00`);
  d.setDate(d.getDate() + n);
  return ymd(d);
};
export const dayLabel = (s) => (s ? `${s}(${WEEKDAYS[new Date(`${s}T00:00`).getDay()]})` : "-");
export const ageText = (age) => (age == null ? "-" : `${age}`);

/** 생년월일 선택 범위 — 달력 기본값(5년 전부터)으로는 어른 생년을 고를 수 없다 */
export const BIRTH_MIN = "1920-01-01";
export const birthMax = () => new Date().toISOString().slice(0, 10);
