/** 문자열은 NFC 로 통일 (입력 · 저장 · 비교 전) */
export const nfc = (s) => (typeof s === "string" ? s.normalize("NFC") : s);

/* ── 입력 형식 ─────────────────────────────────────────── */
/** 전화번호 하이픈 — 02 · 01x · 0xx · 15xx */
export function formatTel(v) {
  let d = String(v).replace(/\D/g, "").slice(0, 11);
  if (/^02/.test(d)) {
    if (d.length <= 2) return d;
    if (d.length <= 5) return `${d.slice(0, 2)}-${d.slice(2)}`;
    if (d.length <= 9) return `${d.slice(0, 2)}-${d.slice(2, 5)}-${d.slice(5)}`;
    return `${d.slice(0, 2)}-${d.slice(2, 6)}-${d.slice(6, 10)}`;
  }
  if (/^1[5-9]/.test(d)) {
    d = d.slice(0, 8);
    return d.length <= 4 ? d : `${d.slice(0, 4)}-${d.slice(4)}`;
  }
  if (d.length <= 3) return d;
  if (d.length <= 6) return `${d.slice(0, 3)}-${d.slice(3)}`;
  if (d.length <= 10) return `${d.slice(0, 3)}-${d.slice(3, 6)}-${d.slice(6)}`;
  return `${d.slice(0, 3)}-${d.slice(3, 7)}-${d.slice(7)}`;
}
/** 정수 — 천 단위 쉼표 */
export const formatInt = (v) => {
  const d = String(v)
    .replace(/\D/g, "")
    .replace(/^0+(?=\d)/, "");
  return d ? Number(d).toLocaleString("ko-KR") : "";
};
/** 소수 — 둘째 자리까지 */
export function formatDec(v) {
  const s = String(v).replace(/[^\d.]/g, "");
  const [i, ...r] = s.split(".");
  const ii = i
    ? Number(i.replace(/^0+(?=\d)/, "")).toLocaleString("ko-KR")
    : r.length
      ? "0"
      : "";
  return r.length ? `${ii}.${r.join("").slice(0, 2)}` : ii;
}
/** 날짜 입력 — 숫자 8자리 → YYYY.MM.DD */
export const formatDateInput = (v) => {
  const d = String(v).replace(/\D/g, "").slice(0, 8);
  return d.length > 6
    ? `${d.slice(0, 4)}.${d.slice(4, 6)}.${d.slice(6)}`
    : d.length > 4
      ? `${d.slice(0, 4)}.${d.slice(4)}`
      : d;
};

/** 형식이 바뀌어도 커서를 "앞쪽 숫자 개수" 기준으로 지킴 */
export function caretByDigits(el, formatted, digitsBefore) {
  let i = 0,
    c = 0;
  while (i < formatted.length && c < digitsBefore) {
    if (/\d/.test(formatted[i])) c++;
    i++;
  }
  requestAnimationFrame(() => {
    try {
      el.setSelectionRange(i, i);
    } catch {
      /* type=email 등 */
    }
  });
}
