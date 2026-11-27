// Client-side mirrors of backend rules (ADMIN.md §3.2, §4.2). The server remains authoritative.

export const SLUG_RE = /^[a-z][a-z-]{0,61}[a-z]$/;
export const RESERVED_SLUGS = ["admin", "public", "api", "app", "www", "mail", "static", "assets", "uploads"];

export function slugProblem(slug) {
  if (!slug) return "slug를 입력하세요.";
  if (!SLUG_RE.test(slug) || slug.includes("--"))
    return "영문 소문자와 하이픈만 사용해 2~63자로 입력하세요. (하이픈으로 시작·끝나거나 연속 사용 불가)";
  if (RESERVED_SLUGS.includes(slug)) return "예약어라 사용할 수 없습니다.";
  return null;
}

export const PASSWORD_RULE = "8자 이상, 영문·숫자·특수문자를 각각 1자 이상 포함해야 합니다.";

export function validPassword(pw) {
  return pw.length >= 8 && /[A-Za-z]/.test(pw) && /\d/.test(pw) && /[^A-Za-z0-9]/.test(pw);
}

export function validBusinessNo(value) {
  const d = (value || "").replace(/\D/g, "");
  if (d.length !== 10) return false;
  const n = [...d].map(Number);
  const w = [1, 3, 7, 1, 3, 7, 1, 3, 5];
  const total = w.reduce((acc, x, i) => acc + x * n[i], 0) + Math.floor((n[8] * 5) / 10);
  return (10 - (total % 10)) % 10 === n[9];
}
