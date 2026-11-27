import { useLayoutEffect } from "react";

// 높은 줄 — 글 묶음이 세 줄 이상(제목 줄 높이의 2.5 배 이상 — 두 줄은 제목 + 부제 = 2 배 남짓)이면 앞 칸 · 끝 칸을 글 위 끝에 맞춘다(ListItem.css is-tall)
const TALL_LINES = 2.5;

/** 앞 칸 그림 높이 — 그림(체크박스 밖) 바깥 크기 + 앞 칸 위아래 여백 · 그림이 없으면 0.
 * 배치 크기(offsetHeight)로 잰다 — 열리는 모달 · 시트의 축소 움직임(scale) 동안 재도 줄 높이가 작게 굳지 않는다 */
function leadHeight(lead) {
  const cs = getComputedStyle(lead);
  let m = 0;
  for (const c of lead.children) {
    if (c.classList.contains("ds-choice")) continue;
    const s = getComputedStyle(c);
    const h =
      c instanceof HTMLElement
        ? c.offsetHeight
        : c.getBoundingClientRect().height;
    m = Math.max(m, h + parseFloat(s.marginTop) + parseFloat(s.marginBottom));
  }
  return m ? m + parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom) : 0;
}

/** 값이 바뀔 때만 쓴다(같은 값을 다시 쓰면 관찰자가 또 부름) */
function setVar(el, name, v) {
  if (el.style.getPropertyValue(name) === v) return;
  if (v) el.style.setProperty(name, v);
  else el.style.removeProperty(name);
}

/** 목록 묶음의 줄 최소 높이 — 앞 칸 그림(체크박스 밖)이 있는 줄이 하나라도 있으면 앞 칸 줄 높이(그림 + 위아래)를 --ds-li-min 으로(그림이 있는 줄 · 없는 줄이 섞여도 한 줄 줄의 높이가 같다 · 글이 여러 줄인 줄만 더 큼) · 그림이 없으면 정하지 않음(한 줄 줄은 제 높이)
 * 섞인 줄 — 바로 아래 줄 가운데 앞 칸이 있는 줄이 하나라도 있으면 가장 넓은 앞 칸 폭(+ 글까지)을 --ds-li-lead 로 — 앞 칸이 없는 줄이 그만큼 비워 글 시작선 · 줄 사이 선이 한 선(ListItem.css)
 * 높은 줄(글 세 줄 이상)에는 is-tall — 묶음마다 관찰자 하나로 줄마다 잼(묶음 없이 혼자 쓴 ListItem 은 가운데 그대로) */
export function useRowMin(ref) {
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    // 묶음 폭 · 앞 칸 크기(폰 · PC 앞 칸 폭이 바뀜)가 바뀌면 다시 잰다
    const ro = new ResizeObserver(() => measure());
    const leads = new Set(); // 관찰 중인 앞 칸 — 줄이 바뀌어 나간 것은 놓는다(붙들면 지운 줄이 남음)
    const measure = () => {
      for (const li of el.querySelectorAll(".ds-li")) {
        const text = li.querySelector(":scope > .ds-li__main > .ds-li__text");
        const title = text?.querySelector(".ds-li__title");
        li.classList.toggle(
          "is-tall",
          !!title && text.offsetHeight >= title.offsetHeight * TALL_LINES,
        );
      }
      let m = 0;
      for (const lead of el.querySelectorAll(".ds-li__lead"))
        m = Math.max(m, leadHeight(lead));
      for (const lead of leads)
        if (!lead.isConnected) {
          ro.unobserve(lead);
          leads.delete(lead);
        }
      let w = 0;
      for (const lead of el.querySelectorAll(
        ":scope > .ds-li > .ds-li__lead",
      )) {
        leads.add(lead);
        ro.observe(lead);
        w = Math.max(
          w,
          lead.offsetWidth + parseFloat(getComputedStyle(lead).marginRight),
        );
      }
      setVar(el, "--ds-li-min", m > 0 ? `${Math.ceil(m)}px` : "");
      setVar(el, "--ds-li-lead", w > 0 ? `${Math.ceil(w)}px` : "");
    };
    measure();
    ro.observe(el);
    const mo = new MutationObserver(measure);
    mo.observe(el, { childList: true, subtree: true });
    return () => {
      ro.disconnect();
      mo.disconnect();
    };
  }, [ref]);
}
