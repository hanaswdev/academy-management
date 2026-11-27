/* PageShell 화면 열림 판정 — 다른 모듈을 import 하지 않는다(check:logic 이 바로 읽음) */

/** iOS(아이폰 · 아이패드 — 아이패드 사파리는 Mac 으로 보이므로 터치 점 수로) */
export const isIOS = (ua = "", touchPoints = 0) =>
  /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && touchPoints > 1);

/**
 * 화면이 바뀔 때 움직임 — 기록 순번(React Router history.state.idx)을 지난 값과 견줌
 * 처음 열 때(prev 모름) · 같은 층(replace — 순번 같음)은 null · 들어감 "push" · 뒤로 "pop"
 * iOS 뒤로는 null — 뒤로 쓸기에서 WebKit 이 앞 화면을 이미 밀어 보인다(앱 웹뷰 · 사파리 모두)
 */
export function navMotion(prev, idx, { ios = false } = {}) {
  if (prev == null || idx == null || prev === idx) return null;
  if (idx > prev) return "push";
  return ios ? null : "pop";
}
