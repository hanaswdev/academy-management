import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { LuChevronDown } from "react-icons/lu";
import {
  openerElement,
  useEscape,
  useId,
  usePresence,
  useScrollLock,
} from "../../hooks";
import { cx } from "../../utils";
import { ScrollArea } from "../ScrollArea";

/* 상단 바 펼침 패널 — AppHeader · PageHeader 가 같이 쓴다(WAI-ARIA APG Disclosure Navigation)
 *   패널은 헤더 안 맨 끝(바 바로 뒤 DOM) · 본문을 밀지 않고 덮음 · 열려 있는 동안 바도 패널과 같은 불투명 면
 *   닫기: Esc · 바깥 누름 · 포커스가 헤더 · 패널 밖으로 · 패널 안 링크 — Esc · 바깥 누름이면 연 요소로 포커스 */

const HeaderPanelContext = createContext(null);
const NONE = {
  open: false,
  panelId: undefined,
  toggle() {},
  close() {},
  toggleProps: {},
};

/** 헤더 안 요소를 여는 쪽으로 — toggleProps(aria-expanded · aria-controls · onClick) · open · close() */
export function useHeaderPanel() {
  return useContext(HeaderPanelContext) ?? NONE;
}

const INTERACTIVE =
  "button, a[href], input, select, textarea, label, summary, [role='button'], [tabindex]:not([tabindex='-1'])";

/** 패널 상태 · 닫기 규칙 — 헤더가 부른다. 돌려주는 headerProps 는 바깥 header 요소에, panelEl 은 그 안 맨 끝에 */
export function useHeaderPanelState({
  panel,
  open: openProp,
  defaultOpen = false,
  onOpenChange,
  panelLabel,
  panelTrigger = "none",
  closeOnNavigate = true,
  id,
  title,
  phone,
  headerRef,
}) {
  const has = panel != null && panel !== false;
  const gen = useId("hpanel");
  const panelId = `${id ?? gen}-panel`;
  const [inner, setInner] = useState(defaultOpen);
  const open = has && (openProp ?? inner);
  const opener = useRef(null);
  const pres = usePresence(open, "normal");

  const set = useCallback(
    (next, reason) => {
      if (openProp === undefined) setInner(next);
      onOpenChange?.(next, reason);
      // Esc · 바깥 누름으로 닫으면 연 요소로 — 포커스가 밖으로 나가 닫힐 때 · 링크로 닫힐 때는 옮기지 않음
      if (!next && (reason === "esc" || reason === "outside")) {
        const el = opener.current;
        if (el?.isConnected) el.focus({ preventScroll: true });
      }
    },
    [openProp, onOpenChange],
  );
  const toggle = useCallback(
    (e) => {
      if (!open) opener.current = e?.currentTarget ?? openerElement();
      set(!open, "toggle");
    },
    [open, set],
  );
  const close = useCallback(() => set(false, "toggle"), [set]);

  // Esc — 맨 위에 뜬 것 하나 · 글자 조합 중 양보
  useEscape(open, () => set(false, "esc"));
  // 바깥 누름 — 헤더(패널 · 스크림 포함) 밖 · 헤더 밖 여는 요소(aria-controls 가 이 패널)는 제 onClick 이 맡음
  useEffect(() => {
    if (!open) return;
    const down = (e) => {
      const h = headerRef.current;
      if (!h || h.contains(e.target)) return;
      if (e.target.closest?.(`[aria-controls="${panelId}"]`)) return;
      set(false, "outside");
    };
    document.addEventListener("pointerdown", down, true);
    return () => document.removeEventListener("pointerdown", down, true);
  }, [open, set, headerRef, panelId]);
  // 포커스가 헤더 · 패널 밖으로 나가면 닫음(focusin 으로 봄 — Safari 는 blur 의 relatedTarget 이 비는 때가 있음)
  useEffect(() => {
    if (!open) return;
    const on = (e) => {
      const h = headerRef.current;
      if (h && !h.contains(e.target)) set(false, "focus");
    };
    document.addEventListener("focusin", on);
    return () => document.removeEventListener("focusin", on);
  }, [open, set, headerRef]);
  // 폰 — 스크림 아래 본문 스크롤 잠금
  useScrollLock(open && phone);
  // 패널 최대 높이 = 창 아래까지 — 바 아래 자리를 잼
  const [top, setTop] = useState(0);
  useLayoutEffect(() => {
    if (!pres.mounted || !headerRef.current) return;
    const f = () =>
      setTop(Math.round(headerRef.current.getBoundingClientRect().bottom));
    f();
    window.addEventListener("resize", f);
    window.addEventListener("scroll", f, { passive: true });
    return () => {
      window.removeEventListener("resize", f);
      window.removeEventListener("scroll", f);
    };
  }, [pres.mounted, headerRef]);

  const toggleProps = has
    ? { "aria-expanded": open, "aria-controls": panelId, onClick: toggle }
    : {};
  const ctx = { open, panelId, toggle, close, toggleProps };
  const titleTrigger =
    has && (panelTrigger === "title" || panelTrigger === "header");
  // 바 빈 곳 누름 — 바 안 버튼 · 링크 · 패널 안은 제 일
  const onHeaderClick =
    has && panelTrigger === "header"
      ? (e) => {
          if (e.target.closest(INTERACTIVE)) return;
          if (e.target.closest(".ds-hpanel, .ds-hpanel__scrim")) return;
          const t = headerRef.current?.querySelector(".ds-header__toggle");
          if (!open) opener.current = t ?? null;
          set(!open, "toggle");
        }
      : undefined;
  const label =
    panelLabel ?? (typeof title === "string" ? `${title} 메뉴` : "메뉴");
  const panelEl = has && pres.mounted && (
    <>
      {phone && (
        <div
          className={cx("ds-hpanel__scrim", pres.closing && "is-closing")}
          aria-hidden="true"
          style={{ "--ds-hpanel-top": `${top}px` }}
          onClick={() => set(false, "outside")}
        />
      )}
      <div
        id={panelId}
        role="region"
        aria-label={label}
        className={cx("ds-hpanel", pres.closing && "is-closing")}
        style={{ "--ds-hpanel-top": `${top}px` }}
        inert={!open || undefined}
        onClick={
          closeOnNavigate
            ? (e) => {
                if (e.target.closest("a[href], [data-close]"))
                  set(false, "navigate");
              }
            : undefined
        }
      >
        <ScrollArea
          className="ds-hpanel__scroll"
          viewportClassName="ds-hpanel__body"
        >
          {panel}
        </ScrollArea>
      </div>
    </>
  );
  return {
    has,
    open,
    ctx,
    titleTrigger,
    panelEl,
    headerClass: cx(
      has && "has-panel",
      open && "is-panel-open",
      panelTrigger === "header" && has && "is-panel-press",
    ),
    onHeaderClick,
    Provider: HeaderPanelContext.Provider,
  };
}

/** 제목을 여는 버튼으로 — 제목 글 + ⌄ */
export function TitleToggle({ ctx, children, className, style }) {
  return (
    <button
      type="button"
      className={cx("ds-header__toggle", className)}
      style={style}
      {...ctx.toggleProps}
    >
      <span>{children}</span>
      <LuChevronDown size={16} aria-hidden="true" />
    </button>
  );
}
