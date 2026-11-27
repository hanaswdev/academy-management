const TZ = "Asia/Seoul";

const dateTimeFmt = new Intl.DateTimeFormat("sv-SE", {
  timeZone: TZ,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hour12: false,
});

const dateFmt = new Intl.DateTimeFormat("sv-SE", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" });

/** "YYYY-MM-DD HH:mm:ss" in KST */
export function formatDateTime(iso) {
  return iso ? dateTimeFmt.format(new Date(iso)) : "—";
}

/** "YYYY-MM-DD" in KST */
export function formatDate(iso) {
  return iso ? dateFmt.format(new Date(iso)) : "—";
}

/** Today's date in KST as YYYY-MM-DD, optionally shifted by days. */
export function kstToday(offsetDays = 0) {
  return dateFmt.format(new Date(Date.now() + offsetDays * 86400000));
}

/** "000-00-00000" */
export function formatBusinessNo(value) {
  const d = (value || "").replace(/\D/g, "").slice(0, 10);
  if (d.length <= 3) return d;
  if (d.length <= 5) return `${d.slice(0, 3)}-${d.slice(3)}`;
  return `${d.slice(0, 3)}-${d.slice(3, 5)}-${d.slice(5)}`;
}

/** 83 → "1분 23초" */
export function formatDuration(sec) {
  if (sec === null || sec === undefined) return "—";
  const m = Math.floor(sec / 60);
  const s = Math.round(sec % 60);
  if (m >= 60) return `${Math.floor(m / 60)}시간 ${m % 60}분`;
  return m ? `${m}분 ${s}초` : `${s}초`;
}

export function formatNumber(n) {
  return (n ?? 0).toLocaleString("ko-KR");
}
