/** 회사 모바일 앱 웹뷰 안 동작(홈 · 뒤로 — hana-mobile docs/specs/webview.md) · 앱은 User-Agent 끝에 HanaMobile/<판> 을 붙인다 */
export const inApp =
  typeof navigator !== "undefined" &&
  navigator.userAgent.includes("HanaMobile/");

const appWindow = () => window;

function callApp(name, msg) {
  const ios = appWindow().webkit?.messageHandlers?.[name];
  if (typeof ios?.postMessage === "function") {
    ios.postMessage(msg);
    return true;
  }
  const hana = appWindow().Hana;
  if (typeof hana?.[name] === "function") {
    hana[name](msg);
    return true;
  }
  return false;
}

/** 앱 안이면 서비스 화면을 닫고 앱 홈으로 · 앱 밖이면 아무것도 하지 않고 false */
export function closeInApp() {
  if (callApp("goHome", "Home")) return true;
  const call = appWindow().flutter_inappwebview?.callHandler;
  if (!inApp || typeof call !== "function") return false;
  void call("close");
  return true;
}

/** 이 서비스 안에서 지금 몇 번째 화면인가 — React Router 6 이 history.state.idx 에 남긴다(라우터가 없으면 0) */
export function historyIdx() {
  return window.history.state?.idx ?? 0;
}

/** 뒤로 — 서비스 안 앞 화면이 있으면 그리로 · 첫 화면이면 앱 안에서는 앱 홈 · 브라우저에서는 fallback 주소 */
export function goBack(fallback) {
  if (inApp) {
    if (historyIdx() > 0) window.history.back();
    else if (!closeInApp() && fallback) window.location.href = fallback;
    return;
  }
  if (window.history.length > 1) window.history.back();
  else if (fallback) window.location.href = fallback;
}
