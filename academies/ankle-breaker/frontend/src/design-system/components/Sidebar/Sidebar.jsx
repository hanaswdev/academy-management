import { useContext, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  LuChevronDown,
  LuChevronsUpDown,
  LuFolder,
  LuHistory,
  LuLogOut,
  LuPanelLeftClose,
  LuPanelLeftOpen,
  LuUserRound,
} from "react-icons/lu";
import {
  ViewportContext,
  ariaShortcut,
  shortcutLabel,
  useEscape,
  useFocusTrap,
  useId,
  useMedia,
  usePresence,
  useScrollEdges,
  useScrollLock,
  useShortcut,
  scrimPress,
} from "../../hooks";
import { closeInApp, cx, inApp, mergeRefs, toneName } from "../../utils";
import { Avatar } from "../Avatar/Avatar";
import { Collapse } from "../Collapse/Collapse";
import { CountBadge } from "../CountBadge/CountBadge";
import { Menu } from "../Menu/Menu";
import { ScrollArea } from "../ScrollArea";
import { useSwipeOpen } from "./useSwipeOpen";

/** Sidebar — PC(1024↑). 펼침 248 ↔ 접힘 68 · 접힘에서 「최근」에 올리면 잠시 펼쳐 보기 · 접힘 상태 기억 — props 는 d.ts */
export function Sidebar({
  brand,
  items = [],
  sections,
  bottomItems,
  current,
  onNavigate,
  recent,
  user,
  search,
  collapsible: collapsibleProp,
  icons = true,
  line = "none",
  storageKey = "ds-sidebar",
  open,
  onClose,
  onOpen,
  swipeOpen = false,
  shortcut = true,
  className,
  style,
  ref: refProp,
  ...rest
}) {
  // 아이콘 줄은 기본 접기 · 글 줄(icons false)은 collapsible 을 줄 때만 — 접으면 헤더 펼치기 버튼만 남은 띠(펼쳐 보기 없음)
  const collapsible = icons
    ? collapsibleProp !== false
    : collapsibleProp === true;
  const vp = useContext(ViewportContext);
  const narrowQ = useMedia("(max-width: 1023px)");
  const drawer = open !== undefined && (vp ? vp === "phone" : narrowQ);
  const shown = drawer && !!open;
  const pres = usePresence(shown, "normal");
  const ref = useRef(null);
  useScrollLock(shown);
  useFocusTrap(ref, shown && pres.mounted);
  useSwipeOpen(() => onOpen?.(), swipeOpen && drawer && !shown && !!onOpen);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  useEscape(shown, () => closeRef.current?.("esc"));
  const [col, setCol] = useState(() => {
    try {
      return collapsible && localStorage.getItem(storageKey) === "1";
    } catch (_) {
      return false;
    }
  });
  const [peek, setPeek] = useState(false);
  const secKey = `${storageKey}:sections`;
  const [shut, setShut] = useState(() => {
    try {
      const v = JSON.parse(localStorage.getItem(secKey) ?? "null");
      return Array.isArray(v) ? v : null;
    } catch (_) {
      return null;
    }
  }); // 접은 묶음 제목 — 저장이 없으면 defaultOpen
  const curSec = (id) =>
    sections?.find((x) => x.collapsible && x.items.some((i) => i.id === id))
      ?.title;
  // 지금 줄이 든 묶음 — 기억한 접힘과 상관없이 편다(사용자가 그 헤더를 누르면 뺀다)
  const [forced, setForced] = useState(() => {
    const t = curSec(current);
    return t ? [t] : [];
  });
  const sid = useId("sb");
  const body = useRef(null);
  const edges = useScrollEdges(body, pres.mounted);
  const boxes = useRef({}); // 펼쳐 보기를 연 묶음 · 최근 칸
  const btns = useRef({}); // 접힘 버튼 — 펼쳐 보기를 Esc 로 닫으면 포커스를 돌려줄 곳
  const peekFrom = useRef(null);
  const peekFocus = useRef(false);
  const backTo = useRef(null);
  const prevCur = useRef(current);
  const c = collapsible && col && !drawer,
    exp = !c || peek;
  const isOpen = (s) =>
    !s.collapsible ||
    forced.includes(s.title) ||
    (shut ? !shut.includes(s.title) : s.defaultOpen !== false);
  const setSec = (title, open) =>
    setShut((prev) => {
      const now = (sections ?? [])
        .filter(
          (s) =>
            s.collapsible &&
            (prev ? prev.includes(s.title) : s.defaultOpen === false),
        )
        .map((s) => s.title);
      if (open) return now.filter((t) => t !== title);
      return now.includes(title) ? now : [...now, title];
    });
  useEffect(() => {
    if (!shut) return;
    try {
      localStorage.setItem(secKey, JSON.stringify(shut));
    } catch (_) {
      /* 저장 불가 */
    }
  }, [shut, secKey]);
  const openPeek = (key, focus) => {
    peekFrom.current = key;
    peekFocus.current = focus;
    setPeek(true);
  };
  // 지금 줄이 바뀌면 그 줄이 든 묶음을 편다
  useEffect(() => {
    if (prevCur.current === current) return;
    prevCur.current = current;
    const t = curSec(current);
    if (t) setForced((f) => (f.includes(t) ? f : [...f, t]));
  }, [current]);
  // 지금 줄이 가운데 영역 밖이면 그 영역 안에서만 넘겨 보이게(scrollIntoView 는 페이지까지 넘긴다) — 펴지는 묶음은 다 펴진 뒤
  useEffect(() => {
    const b = body.current,
      el = b?.querySelector('[aria-current="page"]');
    if (!b || !el) return;
    const reveal = () => {
      if (el.closest("[inert]")) return;
      const cs = getComputedStyle(b),
        br = b.getBoundingClientRect(),
        r = el.getBoundingClientRect();
      const top = br.top + parseFloat(cs.paddingTop),
        bottom = br.bottom - parseFloat(cs.paddingBottom);
      if (r.top < top) b.scrollTop -= top - r.top;
      else if (r.bottom > bottom) b.scrollTop += r.bottom - bottom;
    };
    const fold = el.closest(".ds-collapse"),
      inner = fold?.firstElementChild;
    if (
      fold &&
      (fold.hasAttribute("inert") ||
        (inner != null && inner.scrollHeight > inner.clientHeight))
    ) {
      const done = (e) => {
        if (e.target !== fold || e.propertyName !== "grid-template-rows")
          return;
        fold.removeEventListener("transitionend", done);
        reveal();
      };
      fold.addEventListener("transitionend", done);
      return () => fold.removeEventListener("transitionend", done);
    }
    reveal();
  }, [current, exp, pres.mounted]);
  // 펼쳐 보기 — 버튼으로 열면 그 칸 첫 버튼으로 포커스 · Esc 로 닫으면 연 버튼으로 포커스
  useEffect(() => {
    if (peek && peekFocus.current) {
      peekFocus.current = false;
      const box = peekFrom.current ? boxes.current[peekFrom.current] : null;
      [...(box?.querySelectorAll("button") ?? [])]
        .find((x) => !x.closest("[inert]"))
        ?.focus();
    }
    if (!peek && backTo.current) {
      btns.current[backTo.current]?.focus();
      backTo.current = null;
    }
  }, [peek]);
  const toggle = () => {
    setPeek(false);
    setCol((v) => {
      try {
        localStorage.setItem(storageKey, v ? "0" : "1");
      } catch (_) {
        /* 저장 불가 */
      }
      return !v;
    });
  };
  const leave = () => {
    setPeek(false);
    if (drawer) onClose?.("navigate");
  };
  // 접기 · 펴기 mod+B — 드로어면 열기(onOpen) · 닫기 · contenteditable(굵게) 안에서만 양보
  const canKey = drawer ? (shown ? !!onClose : !!onOpen) : collapsible;
  useShortcut(
    "mod+KeyB",
    () => (drawer ? (shown ? onClose?.("shortcut") : onOpen?.()) : toggle()),
    { enabled: shortcut && canKey, input: "editable" },
  );
  const keyTip = shortcut ? ` (${shortcutLabel("mod+KeyB")})` : "";
  // 메뉴 줄 — 아이콘 줄(items · bottomItems)은 접힘에서 아이콘만 · 묶음 줄은 아이콘이 없거나 접는 묶음(fold)이면 글만(헤더 제목 글자 x 에 맞춤)
  const row = ({ id, label, icon, badge }, inSec = false, fold = false) => {
    const Icon = fold || !icons ? null : icon;
    const tip = !inSec && !exp ? label : undefined;
    return (
      <button
        key={id}
        type="button"
        className={cx(
          "ds-sidebar__item",
          inSec && !Icon && "ds-sidebar__item--text",
          current === id && "is-active",
        )}
        aria-current={current === id ? "page" : undefined}
        aria-label={tip}
        title={tip}
        onClick={() => {
          leave();
          onNavigate?.(id);
        }}
      >
        {Icon && <Icon size={20} aria-hidden="true" />}
        <span className="ds-sidebar__lb" inert={!!tip || undefined}>
          {label}
        </span>
        <CountBadge count={badge} className="ds-sidebar__badge" />
      </button>
    );
  };
  if (drawer && !pres.mounted) return null;
  const motion = drawer && [
    pres.closing && "is-closing",
    pres.entered && "is-in",
  ];
  const aside = (
    <aside
      {...rest}
      ref={mergeRefs(refProp, ref)}
      className={cx(
        "ds-sidebar",
        c && "is-collapsed",
        line !== "none" && `ds-sidebar--line-${line}`,
        !icons && "ds-sidebar--no-icons",
        peek && "is-peek",
        drawer && "is-drawer",
        ...(motion || []),
        className,
      )}
      style={style}
      aria-label="주 메뉴"
      role={drawer ? "dialog" : undefined}
      aria-modal={drawer || undefined}
    >
      <div
        className="ds-sidebar__panel"
        onMouseLeave={() => setPeek(false)}
        onKeyDown={(e) => {
          if (!peek || e.key !== "Escape") return;
          e.stopPropagation();
          backTo.current = peekFrom.current;
          setPeek(false);
        }}
        onBlur={(e) => {
          if (
            peek &&
            e.relatedTarget &&
            !e.currentTarget.contains(e.relatedTarget)
          )
            setPeek(false);
        }}
      >
        <div className="ds-sidebar__brand">
          <BrandHome brand={brand} />
          {collapsible && !drawer && (
            <button
              type="button"
              className="ds-sidebar__toggle"
              onClick={toggle}
              aria-label={c ? "메뉴 펼치기" : "메뉴 접기"}
              aria-keyshortcuts={
                shortcut ? ariaShortcut("mod+KeyB") : undefined
              }
              title={`${c ? "메뉴 펼치기" : "메뉴 접기"}${keyTip}`}
              aria-expanded={!c}
            >
              {c ? (
                <LuPanelLeftOpen size={20} />
              ) : (
                <LuPanelLeftClose size={20} />
              )}
            </button>
          )}
          {drawer && (
            <button
              type="button"
              className="ds-sidebar__toggle"
              onClick={() => onClose?.("button")}
              aria-label="메뉴 닫기"
              aria-keyshortcuts={
                shortcut ? ariaShortcut("mod+KeyB") : undefined
              }
              title={`메뉴 닫기${keyTip}`}
            >
              <LuPanelLeftClose size={20} />
            </button>
          )}
        </div>
        {search != null && exp && (
          <div className="ds-sidebar__search">{search}</div>
        )}
        <ScrollArea
          className="ds-sidebar__scroll"
          viewportRef={body}
          viewportClassName={cx(
            "ds-sidebar__body",
            edges.t && "is-more-t",
            edges.b && "is-more-b",
          )}
        >
          {items.length > 0 && (
            <nav className="ds-sidebar__nav">{items.map((x) => row(x))}</nav>
          )}
          {!!sections?.length && (
            <div className="ds-sidebar__secs">
              {sections.map((s, si) => {
                const SecIcon = icons ? (s.icon ?? LuFolder) : null;
                const key = `sec:${s.title}`,
                  rid = `${sid}-s${si}`,
                  fold = s.collapsible && exp,
                  open = isOpen(s),
                  has = s.items.some((x) => x.id === current);
                const rows = (
                  <div className="ds-sidebar__sl" id={fold ? rid : undefined}>
                    {s.items.map((x) => row(x, true, s.collapsible))}
                  </div>
                );
                return (
                  <div
                    key={s.title ?? si}
                    ref={(el) => {
                      boxes.current[key] = el;
                    }}
                    className={cx(
                      "ds-sidebar__sec",
                      fold && "ds-sidebar__sec--fold",
                    )}
                    role="group"
                    aria-label={s.title}
                  >
                    {c && !peek && (
                      <button
                        ref={(el) => {
                          btns.current[key] = el;
                        }}
                        type="button"
                        className={cx("ds-sidebar__item", has && "is-active")}
                        aria-label={s.title}
                        title={s.title}
                        onMouseEnter={() => openPeek(key, false)}
                        onClick={() => openPeek(key, true)}
                      >
                        {SecIcon && <SecIcon size={20} aria-hidden="true" />}
                      </button>
                    )}
                    {exp &&
                      (fold ? (
                        <>
                          <button
                            type="button"
                            className={cx(
                              "ds-sidebar__item ds-sidebar__sh",
                              !open && has && "is-active",
                            )}
                            aria-expanded={open}
                            aria-controls={rid}
                            onClick={() => {
                              setForced((f) => f.filter((t) => t !== s.title));
                              setSec(s.title, !open);
                            }}
                          >
                            {SecIcon && (
                              <SecIcon size={20} aria-hidden="true" />
                            )}
                            <span className="ds-sidebar__lb">{s.title}</span>
                            <LuChevronDown
                              className="ds-sidebar__chev"
                              size={16}
                              aria-hidden="true"
                            />
                          </button>
                          <Collapse open={open}>{rows}</Collapse>
                        </>
                      ) : (
                        <>
                          {s.title && (
                            <p className="ds-sidebar__rt">{s.title}</p>
                          )}
                          {rows}
                        </>
                      ))}
                  </div>
                );
              })}
            </div>
          )}
          {!drawer && !!recent?.items?.length && (
            <div
              className="ds-sidebar__recent"
              ref={(el) => {
                boxes.current.recent = el;
              }}
            >
              {c && !peek && (
                <button
                  ref={(el) => {
                    btns.current.recent = el;
                  }}
                  type="button"
                  className="ds-sidebar__item"
                  aria-label={recent.title}
                  title={recent.title}
                  onMouseEnter={() => openPeek("recent", false)}
                  onClick={() => openPeek("recent", true)}
                >
                  <LuHistory size={20} aria-hidden="true" />
                </button>
              )}
              {exp && (
                <>
                  <p className="ds-sidebar__rt">{recent.title}</p>
                  <div className="ds-sidebar__rl">
                    {recent.items.map((r, i) => (
                      <button
                        key={i}
                        type="button"
                        className="ds-sidebar__ri"
                        onClick={() => {
                          setPeek(false);
                          r.onClick?.();
                        }}
                      >
                        <span
                          className="ds-sidebar__dot"
                          data-tone={toneName(r.tone, "blue")}
                        />
                        <span>{r.label}</span>
                      </button>
                    ))}
                  </div>
                </>
              )}
            </div>
          )}
        </ScrollArea>
        {!!bottomItems?.length && (
          <nav
            className="ds-sidebar__nav ds-sidebar__bottom"
            aria-label="그 밖의 메뉴"
          >
            {bottomItems.map((x) => row(x))}
          </nav>
        )}
        {user && <div className="ds-sidebar__foot">{userRow(user, exp)}</div>}
      </div>
    </aside>
  );
  if (!drawer) return aside;
  return createPortal(
    <div
      className={cx("ds-scrim", "ds-scrim--drawer", ...(motion || []))}
      {...scrimPress(() => shown && onClose?.("scrim"))}
    >
      {aside}
    </div>,
    document.body,
  );
}

/* 사용자 줄 — wrap 은 칸을 통째로(줄을 감싸 Popover 등 · 제 요소를 돌려줘도 됨) · 메뉴 줄(menu · 없으면 onProfile 「사용자 정보」 · onLogout 「로그아웃」)이 있으면 Menu 를 여는 버튼 ·
   onClick 은 창을 띄울 때 · 아무 동작도 없으면 셰브런 없는 글 줄(셰브런은 누를 수 있는 줄에만) */
function userRow(user, exp) {
  const items =
    user.menu ??
    [
      user.onProfile && {
        label: "사용자 정보",
        icon: LuUserRound,
        onClick: user.onProfile,
      },
      user.onLogout && {
        label: "로그아웃",
        icon: LuLogOut,
        onClick: user.onLogout,
      },
    ].filter(Boolean);
  const menu = !user.wrap && items.length > 0;
  const press = menu || !!(user.onClick || user.wrap);
  const El = press ? "button" : "div";
  const row = (
    <El
      {...(press && {
        type: "button",
        "aria-label": "계정 메뉴",
      })}
      {...(press &&
        !menu && {
          "aria-haspopup": user["aria-haspopup"],
          "aria-expanded": user["aria-expanded"],
          onClick: user.onClick,
        })}
      className="ds-sidebar__acc"
    >
      <Avatar name={user.name} src={user.src} size="sm" />
      <span className="ds-sidebar__at ds-sidebar__lb" inert={!exp || undefined}>
        <b>{user.name}</b>
        <small>{user.workspace}</small>
      </span>
      {press && (
        <LuChevronsUpDown
          className="ds-sidebar__lb"
          size={16}
          aria-hidden="true"
        />
      )}
    </El>
  );
  if (user.wrap) return user.wrap(row);
  return menu ? <Menu trigger={row} items={items} /> : row;
}

/** 헤더(서비스 표 · 이름) — 첫 화면이 아니면 누름 = 서비스 첫 화면(onHome) · 첫 화면(atHome)이면 앱 안은 앱 홈(헤더 바 홈 버튼과 같음) · 앱 밖은 homeHref.
 *  갈 곳이 없으면(값 없음 · 앱 밖 첫 화면에 homeHref 없음) 누를 수 없는 헤더 그대로 */
function BrandHome({ brand }) {
  const mark = (
    <span
      className={cx(
        "ds-sidebar__mark",
        brand?.mark != null && "ds-sidebar__mark--own",
      )}
    >
      {brand?.mark ??
        (brand?.icon && <brand.icon size={18} aria-hidden="true" />)}
    </span>
  );
  const onHome = brand?.onHome,
    atHome = !!brand?.atHome,
    href = brand?.homeHref;
  const go = atHome
    ? inApp
      ? "app"
      : href
        ? "href"
        : null
    : onHome
      ? "home"
      : null;
  if (!go)
    return (
      <>
        {mark}
        <p className="ds-sidebar__product ds-sidebar__lb">{brand?.name}</p>
      </>
    );
  const name = (
    <span className="ds-sidebar__product ds-sidebar__lb">{brand?.name}</span>
  );
  const label = `${brand?.name ? `${brand.name} · ` : ""}${go === "app" ? "앱 홈으로" : "홈으로"}`;
  if (go === "href")
    return (
      <a className="ds-sidebar__home" href={href} aria-label={label}>
        {mark}
        {name}
      </a>
    );
  return (
    <button
      type="button"
      className="ds-sidebar__home"
      aria-label={label}
      onClick={() => {
        if (go === "home") onHome();
        else if (!closeInApp() && href) window.location.href = href;
      }}
    >
      {mark}
      {name}
    </button>
  );
}
