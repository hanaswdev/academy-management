/* 문서 스크롤 핸들 — 문서 스크롤은 그대로(앞뒤 이동 스크롤 복원 · 찾기 · #주소 · 당겨서 새로 고침) 두고, 마우스 기기에서만
 * 문서 바를 숨기고(html.ds-osb) 핸들을 화면 오른쪽에 겹쳐 그린다 — 붙은 상단 바가 있으면 그 아래에서 시작(base.css --ds-docbar-top).
 * 핸들은 굴릴 때 · 화면 오른쪽 끝(16)에 포인터를 댔을 때 · 끄는 동안 보인다. 스크롤 잠금(모달 · 시트) 동안은 숨는다.
 * 터치 기기는 기기 표시기 그대로 · DS 진입 파일이 불러온다(이 파일이 없으면 문서 바는 네이티브 그대로) */
import { FINE, attachBars } from "./overlayScroll.js";

const NEAR = 16; // 화면 오른쪽 끝에서 핸들을 보이는 거리(px)

function startDoc() {
  const html = document.documentElement;
  const bar = document.createElement("div");
  bar.className = "ds-sa__bar ds-sa__bar--y ds-docbar";
  bar.setAttribute("aria-hidden", "true");
  const thumb = document.createElement("div");
  thumb.className = "ds-sa__thumb";
  bar.appendChild(thumb);
  document.body.appendChild(bar);
  html.classList.add("ds-osb");
  const off = attachBars(html, document.scrollingElement, { bars: { y: bar } });
  const near = (e) =>
    bar.classList.toggle(
      "is-near",
      e.clientX >= html.clientWidth - NEAR && e.clientY >= bar.offsetTop,
    );
  const leave = () => bar.classList.remove("is-near");
  window.addEventListener("pointermove", near, { passive: true });
  document.addEventListener("pointerleave", leave);
  return () => {
    off();
    window.removeEventListener("pointermove", near);
    document.removeEventListener("pointerleave", leave);
    bar.remove();
    html.classList.remove("ds-osb");
  };
}

if (typeof window !== "undefined" && typeof document !== "undefined") {
  const mq = matchMedia(FINE);
  let stop = null;
  const sync = () => {
    if (mq.matches && !stop) stop = startDoc();
    else if (!mq.matches && stop) {
      stop();
      stop = null;
    }
  };
  if (document.body) sync();
  else document.addEventListener("DOMContentLoaded", sync, { once: true });
  mq.addEventListener("change", sync);
}
