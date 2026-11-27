// 비밀번호 설정 링크 메일 결과 안내 (03_STAFF.md 로그인 계정 발급). mail_sent: true 보냄 · false 못 보냄 · null 보내지 않음
export const NO_MAIL = "메일 설정이 없어 링크를 보내지 못했습니다. 관리자에게 메일 설정을 요청하세요.";

export function mailToast(toast, mailSent) {
  if (mailSent === true) toast({ tone: "success", message: "비밀번호 설정 링크를 메일로 보냈습니다." });
  else if (mailSent === false) toast({ tone: "warning", message: NO_MAIL });
}
