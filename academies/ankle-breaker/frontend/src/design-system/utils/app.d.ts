/**
 * 회사 모바일 앱 웹뷰 안 동작 — 홈 · 뒤로(mobile-platform-manager docs/WEBVIEW.md).
 * 앱은 User-Agent 끝에 `HanaMobile/<판>` 을 붙인다.
 */
export declare const inApp: boolean;

/** 앱 안이면 서비스 화면을 닫고 앱 홈으로 · 앱 밖이면 아무것도 하지 않고 false */
export declare function closeInApp(): boolean;

/** 이 서비스 안에서 지금 몇 번째 화면인가 — React Router 6 이 history.state.idx 에 남긴다(라우터가 없으면 0) */
export declare function historyIdx(): number;

/** 뒤로 — 서비스 안 앞 화면이 있으면 그리로 · 첫 화면이면 앱 안에서는 앱 홈 · 브라우저에서는 fallback 주소 */
export declare function goBack(fallback?: string): void;
