/** 단축키 글 — "mod+KeyB" · "Slash" · "mod+Enter" · "Escape"(event.code · mod = Mac ⌘ · 그 밖 Ctrl) */
export type ShortcutSpec = string;

/**
 * 단축키 — 문서에서 받는다. 조합 중(한글 IME)이면 받지 않고, 다른 컴포넌트가 이미 막은 키(defaultPrevented)는 넘긴다
 * @param input  yield = 입력 필드 안이면 양보(기본 · / · mod+K) · editable = contenteditable 에서만 양보(mod+B) · accept = 입력 필드 안에서도 받음(mod+Enter)
 * @param when  누른 순간 받을지 — 거짓이면 막지 않고 넘김
 */
export declare function useShortcut(
  spec: ShortcutSpec | ShortcutSpec[],
  handler: (e: KeyboardEvent) => void,
  options?: {
    enabled?: boolean;
    input?: "yield" | "editable" | "accept";
    when?: (e: KeyboardEvent) => boolean;
  },
): void;

/** 단축키 표기 — Mac 「⌘B」 · 그 밖 「Ctrl+B」(mac 을 주지 않으면 지금 기기) */
export declare function shortcutLabel(
  spec: ShortcutSpec,
  mac?: boolean,
): string;
