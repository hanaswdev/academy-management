import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useCover } from "../../hooks";
import { cx, mergeRefs } from "../../utils";
import { CountBadge } from "../CountBadge/CountBadge";
import { useShell } from "../PageShell/shellContext";

/** TabBar — 폰 아래 메뉴(3~5개) — props 는 d.ts */
export function TabBar({
  items,
  current,
  onNavigate,
  variant = "capsule",
  fill = "glass",
  hideOnScroll = true,
  scrollRef: refProp,
  className,
  style,
  ref,
  ...rest
}) {
  const shell = useShell();
  const scrollRef = refProp ?? shell.scrollRef;
  const [hide, setHide] = useState(false);
  const ly = useRef(0);
  const nav = useRef(null),
    [thumb, setThumb] = useState(null),
    // pill(1.1.0) = 흰 면 캡슐 — capsule + fill="solid" 로 그린다
    pill = variant === "pill",
    capsule = pill || variant === "capsule";
  useCover(
    nav,
    "bar",
    (el) => {
      const cs = getComputedStyle(el);
      return !hide && cs.position === "fixed" && cs.display !== "none"
        ? el.offsetHeight + (parseFloat(cs.bottom) || 0)
        : 0;
    },
    [hide],
  );
  useEffect(() => {
    if (!hideOnScroll) {
      setHide(false);
      return;
    }
    const el = scrollRef?.current ?? window;
    const f = () => {
      const y = el === window ? window.scrollY : el.scrollTop;
      if (Math.abs(y - ly.current) < 6) return;
      setHide(y > ly.current && y > 30);
      ly.current = y;
    };
    el.addEventListener("scroll", f, { passive: true });
    return () => el.removeEventListener("scroll", f);
  }, [hideOnScroll, scrollRef]);
  useLayoutEffect(() => {
    // capsule — 고른 칸 뒤 알약 자리
    const el = nav.current;
    if (!capsule || !el) return undefined;
    const f = () => {
      const b = el.querySelector("button.is-on");
      setThumb(b ? { x: b.offsetLeft, w: b.offsetWidth } : null);
    };
    f();
    const ro = new ResizeObserver(f);
    ro.observe(el);
    return () => ro.disconnect();
  }, [capsule, current, items.length]);
  return (
    <nav
      {...rest}
      ref={mergeRefs(ref, nav)}
      className={cx(
        "ds-tabbar",
        `ds-tabbar--${capsule ? "capsule" : variant}`,
        capsule && (pill || fill === "solid" ? "ds-tabbar--solid" : "is-glass"),
        hide && "is-hidden",
        className,
      )}
      aria-label="아래 메뉴"
      style={{ "--n": items.length, ...style }}
    >
      {capsule && thumb && (
        <span
          className="ds-tabbar__thumb"
          style={{ "--x": `${thumb.x}px`, "--w": `${thumb.w}px` }}
          aria-hidden="true"
        />
      )}
      {items.map(({ id, label, icon: Icon, badge }) => (
        <button
          key={id}
          type="button"
          className={current === id ? "is-on" : ""}
          aria-current={current === id ? "page" : undefined}
          aria-label={badge ? `${label} ${badge}건` : undefined}
          onClick={() => onNavigate?.(id)}
        >
          <span className="ds-tabbar__icon">
            <Icon size={22} aria-hidden="true" />
            <CountBadge count={badge} className="ds-count--on-icon" />
          </span>
          <span>{label}</span>
        </button>
      ))}
    </nav>
  );
}
