/**
 * 창 닫기(로그인 없이 여는 링크 화면). 일반 브라우저는 스크립트가 연 창만 닫을 수 있고,
 * 카카오톡 인앱 브라우저는 전용 주소로 닫는다. 그래도 남아 있으면 onStillOpen(true)로 직접 닫으라는 안내를 띄운다.
 */
export function closeWindow(onStillOpen) {
  if (/KAKAOTALK/i.test(navigator.userAgent)) {
    window.location.href = "kakaotalk://inappbrowser/close";
  } else {
    window.close();
  }
  window.setTimeout(() => onStillOpen(true), 400);
}
