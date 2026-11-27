// 홍보 화면 도우미 (컴포넌트 아님)
import { formatTel } from "../../design-system";

export const won = (n) => (n == null ? "-" : Number(n).toLocaleString("ko-KR"));
export const tel = (v) => (v ? formatTel(v) : "");
export const num = (v) => {
  const s = String(v ?? "").replace(/,/g, "").trim();
  return s === "" ? null : Number(s);
};
export const today = () => new Date().toLocaleDateString("sv-SE");

/** 선금・잔금 폼 값 ↔ 저장 값 */
export const moneyInit = (r) => ({
  deposit_amount: r?.deposit_amount ? String(r.deposit_amount) : "",
  deposit_paid_on: r?.deposit_paid_on ?? "",
  balance_amount: r?.balance_amount ? String(r.balance_amount) : "",
  balance_paid_on: r?.balance_paid_on ?? "",
});
export const moneyBody = (v) => ({
  deposit_amount: num(v.deposit_amount) ?? 0,
  deposit_paid_on: num(v.deposit_amount) ? v.deposit_paid_on || null : null,
  balance_amount: num(v.balance_amount) ?? 0,
  balance_paid_on: num(v.balance_amount) ? v.balance_paid_on || null : null,
});
export function moneyErrors(v) {
  const e = {};
  for (const k of ["deposit_amount", "balance_amount"]) {
    const n = num(v[k]);
    if (n != null && !(n >= 0)) e[k] = "0 이상의 숫자로 입력하세요.";
  }
  return e;
}
