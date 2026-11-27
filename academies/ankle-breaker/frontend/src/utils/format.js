const KST_DATE = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Seoul", year: "numeric", month: "2-digit", day: "2-digit" });

/** ISO 일시 → YYYY-MM-DD (Asia/Seoul, 00_COMMON.md §4) */
export const formatDate = (iso) => (iso ? KST_DATE.format(new Date(iso)) : "-");

/** 주소 + 세부 주소를 한 줄로 (표・목록) */
export const fullAddress = (address, detail) => [address, detail].filter(Boolean).join(" ");
