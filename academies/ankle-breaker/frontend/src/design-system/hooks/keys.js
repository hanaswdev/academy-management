// 키보드 판단 — 순수 함수(다른 모듈을 import 하지 않는다 · check:logic 이 바로 읽는다)

/** 글자 조합 중(한글 · 일본어 IME) — Safari 는 조합을 끝내는 Enter 의 keydown 이 compositionend 뒤에 와서 isComposing 이 false 이므로 keyCode 229 를 함께 본다 */
export function isComposing(e) {
  const n = e?.nativeEvent ?? e;
  return !!(n?.isComposing || n?.keyCode === 229 || e?.keyCode === 229);
}

/** Apple 기기인지 — userAgentData.platform → 없으면 platform */
export function isMacPlatform(nav = globalThis.navigator) {
  const p = nav?.userAgentData?.platform || nav?.platform || "";
  return /mac|iphone|ipad|ipod/i.test(p);
}

/** 보조키 mod — Mac ⌘(metaKey) · 그 밖 Ctrl(ctrlKey) */
export function hasMod(e, mac = isMacPlatform()) {
  return mac ? !!e.metaKey : !!e.ctrlKey;
}

/** 입력 필드 안인지 — input(글 입력 꼴) · textarea · select · contenteditable */
const NOT_TEXT =
  /^(button|checkbox|radio|range|color|file|submit|reset|image|hidden)$/;
function isTypingTarget(el) {
  if (!el || el.nodeType !== 1) return false;
  if (el.isContentEditable) return true;
  const t = el.tagName;
  if (t === "TEXTAREA" || t === "SELECT") return true;
  return t === "INPUT" && !NOT_TEXT.test((el.type || "text").toLowerCase());
}

/** 단축키 글 → { mod, code } — "mod+KeyB" · "Slash" · "mod+Enter" · "Escape" */
function parseShortcut(spec) {
  const parts = spec.split("+");
  return { mod: parts.includes("mod"), code: parts[parts.length - 1] };
}

/** 키가 단축키와 같은지 — event.code 로 견주고 보조키는 mod 하나만(Shift · Alt · 다른 쪽 보조키가 눌리면 아님) */
export function matchShortcut(e, spec, mac = isMacPlatform()) {
  const s = parseShortcut(spec);
  if (e.code !== s.code) return false;
  if (e.shiftKey || e.altKey) return false;
  const other = mac ? e.ctrlKey : e.metaKey;
  if (other) return false;
  return s.mod ? hasMod(e, mac) : !e.metaKey && !e.ctrlKey;
}

/**
 * 단축키를 받을지 — 조합 중이면 받지 않고, 입력 필드 안에서는 input 규칙대로 양보한다
 * input: "accept"(입력 필드 안에서도 받음 · mod+Enter) · "editable"(contenteditable 에서만 양보 · mod+B) · "yield"(입력 필드면 양보 · / · mod+K)
 */
export function shouldHandle(e, spec, { input = "yield", mac } = {}) {
  if (isComposing(e)) return false;
  if (!matchShortcut(e, spec, mac ?? isMacPlatform())) return false;
  const t = e.target;
  if (input === "yield" && isTypingTarget(t)) return false;
  if (input === "editable" && t?.isContentEditable) return false;
  return true;
}

const KEY_NAME = {
  mac: { Enter: "↵", Escape: "esc", Slash: "/", Space: "Space" },
  pc: { Enter: "Enter", Escape: "Esc", Slash: "/", Space: "Space" },
};
/** 단축키 표기 — Mac 「⌘B」 · 그 밖 「Ctrl+B」 */
export function shortcutLabel(spec, mac = isMacPlatform()) {
  const { mod, code } = parseShortcut(spec);
  const names = mac ? KEY_NAME.mac : KEY_NAME.pc;
  const key =
    names[code] ??
    (/^Key[A-Z]$/.test(code) ? code.slice(3) : code.replace(/^Digit/, ""));
  if (!mod) return key;
  return mac ? `⌘${key}` : `Ctrl+${key}`;
}

/** 단축키 aria-keyshortcuts 값 — "Meta+B" · "Control+B" */
export function ariaShortcut(spec, mac = isMacPlatform()) {
  const { mod, code } = parseShortcut(spec);
  const key = /^Key[A-Z]$/.test(code)
    ? code.slice(3)
    : code === "Slash"
      ? "/"
      : code;
  return mod ? `${mac ? "Meta" : "Control"}+${key}` : key;
}

// 한글 첫소리 — 「ㄱ」 하나로 「검토 중」을 찾는다
const CHO = "ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ";
const choOf = (ch) => {
  const c = ch.charCodeAt(0) - 0xac00;
  return c >= 0 && c < 11172 ? CHO[Math.floor(c / 588)] : ch;
};
const startsWith = (label, q) => {
  const l = label.normalize("NFC").toLowerCase();
  const k = q.normalize("NFC").toLowerCase();
  if (l.startsWith(k)) return true;
  // 첫소리만 적은 만큼(ㄱ · ㄱㅌ)은 글자마다 첫소리로 견줌
  if (![...k].every((c) => CHO.includes(c))) return false;
  return [...k].every((c, i) => l[i] && choOf(l[i]) === c);
};
/**
 * 글자 찾기(type-ahead) — 지금 다음 줄부터 돌아가며 q 로 시작하는 첫 줄. 같은 글자를 거듭 누르면 그 글자로 시작하는 줄을 차례로
 * items: [{ label, disabled? }] · 없으면 -1
 */
export function typeAhead(items, from, q) {
  if (!q || !items.length) return -1;
  const same = [...q].every((c) => c === q[0]);
  const key = same ? q[0] : q;
  const start = same || q.length === 1 ? from + 1 : Math.max(from, 0);
  for (let k = 0; k < items.length; k++) {
    const i = (((start + k) % items.length) + items.length) % items.length;
    const it = items[i];
    if (!it.disabled && startsWith(String(it.label ?? ""), key)) return i;
  }
  return -1;
}

/** 글자 찾기에 쓰는 키인지 — 글자 하나 · 보조키 없음 · 조합 중 아님 */
export function isTypeAheadKey(e) {
  return (
    e.key?.length === 1 &&
    e.key !== " " &&
    !e.metaKey &&
    !e.ctrlKey &&
    !e.altKey &&
    !isComposing(e)
  );
}

const pad = (n) => String(n).padStart(2, "0");
const iso = (d) =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
/**
 * 달력 날 칸 키 — ← → 하루 · ↑ ↓ 한 주 · Home End 주 처음 · 끝 · PageUp/Down 한 달 · Shift+PageUp/Down 한 해(APG 날짜 격자)
 * 반환: 옮긴 날 'YYYY-MM-DD' · 그 키가 아니면 null. 달 · 해 넘김은 그 달 끝 날을 넘지 않는다(1월 31일 → 2월 28일)
 */
export function moveDay(day, code, { shift = false, weekStart = 0 } = {}) {
  const [y, m, d] = day.split("-").map(Number);
  const t = new Date(y, m - 1, d);
  const add = (n) => t.setDate(t.getDate() + n);
  const addMonth = (n) => {
    const last = new Date(y, m - 1 + n + 1, 0).getDate();
    t.setFullYear(y, m - 1 + n, Math.min(d, last));
  };
  const dow = (t.getDay() - weekStart + 7) % 7;
  switch (code) {
    case "ArrowLeft":
      add(-1);
      break;
    case "ArrowRight":
      add(1);
      break;
    case "ArrowUp":
      add(-7);
      break;
    case "ArrowDown":
      add(7);
      break;
    case "Home":
      add(-dow);
      break;
    case "End":
      add(6 - dow);
      break;
    case "PageUp":
      addMonth(shift ? -12 : -1);
      break;
    case "PageDown":
      addMonth(shift ? 12 : 1);
      break;
    default:
      return null;
  }
  return iso(t);
}
