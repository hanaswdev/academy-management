/** 글 복사 — clipboard API(보안 맥락에서만) → 안 되면 숨은 textarea + execCommand("copy") → 둘 다 안 되면 false */
export async function copyText(text) {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // 거부되면 아래 길로
  }
  const ta = document.createElement("textarea");
  ta.value = text;
  ta.setAttribute("readonly", "");
  ta.style.cssText =
    "position:fixed;top:0;left:0;opacity:0;pointer-events:none";
  document.body.appendChild(ta);
  ta.select();
  let ok = false;
  try {
    ok = document.execCommand("copy");
  } catch {
    ok = false;
  }
  ta.remove();
  return ok;
}

/** 요소 안 글을 선택해 둔다 — 복사에 실패했을 때 사용자가 직접 복사하도록 */
export function selectIn(el) {
  if (!el) return;
  if (el.select) {
    el.focus({ preventScroll: true });
    el.select();
    return;
  }
  const r = document.createRange();
  r.selectNodeContents(el);
  const s = window.getSelection();
  s.removeAllRanges();
  s.addRange(r);
}
