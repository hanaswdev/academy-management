// 메시지 (26_MESSAGE_HISTORY.md, 27_MESSAGE_TEMPLATES.md) 코드 → 이름・색

const options = (labels) => Object.entries(labels).map(([value, label]) => ({ value, label }));

export const CHANNELS = { ata: "알림톡", bms: "브랜드 메시지", sms: "문자(SMS・LMS)" };
export const CHANNEL_OPTIONS = options(CHANNELS);
export const LOG_CHANNELS = { ata: "알림톡", bms: "브랜드 메시지", sms: "SMS", lms: "LMS" };
export const LOG_CHANNEL_OPTIONS = options(LOG_CHANNELS);
export const CHANNEL_TONES = { ata: "amber", bms: "purple", sms: "blue", lms: "blue" };

export const REVIEW = { none: "미등록", pending: "검수중", approved: "승인", rejected: "반려" };
export const REVIEW_TONES = { none: "gray", pending: "warning", approved: "success", rejected: "error" };

export const LOG_STATUSES = {
  queued: "접수",
  sent: "성공",
  failed: "실패",
  fallback_sent: "대체발송 성공",
  scheduled: "예약",
  cancelled: "예약취소",
};
export const LOG_STATUS_OPTIONS = options(LOG_STATUSES);
export const LOG_STATUS_TONES = {
  queued: "info",
  sent: "success",
  failed: "error",
  fallback_sent: "success",
  scheduled: "warning",
  cancelled: "gray",
};

export const TARGETING = { M: "M · 마케팅 수신 동의자", N: "N · 채널 친구 + 마케팅 수신 동의자", I: "I · 채널 친구" };
export const TARGETING_OPTIONS = options(TARGETING);

export const VAR_RE = /#\{([^{}]+)\}/g;
/** 본문・버튼에서 #{변수} 이름 */
export function variablesIn(content, buttons = []) {
  const names = [...(content ?? "").matchAll(VAR_RE)].map((m) => m[1].trim());
  for (const b of buttons) for (const u of [b.url_mobile, b.url_pc]) names.push(...[...(u ?? "").matchAll(VAR_RE)].map((m) => m[1].trim()));
  return [...new Set(names)];
}
