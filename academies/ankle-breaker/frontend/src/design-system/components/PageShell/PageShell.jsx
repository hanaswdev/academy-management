import { useLayoutEffect, useMemo, useRef } from "react";
import { useMedia } from "../../hooks";
import { afterMotion, cx, historyIdx } from "../../utils";
import { ScrollArea } from "../ScrollArea";
import { isIOS, navMotion } from "./navMotion";
import { ShellContext } from "./shellContext";

const ENTER = ["is-enter-push", "is-enter-pop"];
// 지난 화면의 기록 순번 — 화면마다 PageShell 이 새로 그려져도 이어서 견준다
let seenIdx;

/** PageShell — 폰 페이지 틀. 상단 바(header) · 본문(page-margin · 최대 600) · 아래 줄(bottom — BottomBar · TabBar)을 한 틀로 · 화면이 바뀌면 본문이 들어옴(motion). — props 는 d.ts */
export function PageShell({
  header,
  sidebar,
  aside,
  asideWidth = 320,
  asidePosition = "end",
  bottom,
  footer,
  wide = false,
  sticky: _sticky, // 없어진 prop — 받되 쓰지 않음(안의 위 바는 늘 붙음 · d.ts deprecated)
  scrollRef,
  motion = "auto",
  screenKey,
  children,
  className,
  style,
  ref,
  ...rest
}) {
  // 본문 단 상한 — 이름 값(table · dashboard) · true 는 dashboard 로 · 숫자는 그 폭(px)
  const max =
    wide === "table"
      ? "var(--max-width-table)"
      : wide === "dashboard" || wide === true
        ? "var(--max-width-dashboard)"
        : typeof wide === "number"
          ? `${wide}px`
          : undefined;
  const w = max && `calc(${max} + 2 * var(--page-margin))`;
  const ctx = useMemo(() => ({ scrollRef }), [scrollRef]);
  const main = useRef(null);
  const reduce = useMedia("(prefers-reduced-motion: reduce)");
  // 화면 열림 — 기록 순번이 커지면 들어감 · 작아지면 뒤로(iOS 뒤로는 WebKit 몫이라 없음) · 처음 · 같은 층(replace)은 없음
  useLayoutEffect(() => {
    const idx = historyIdx();
    const kind = navMotion(seenIdx, idx, {
      ios: isIOS(navigator.userAgent, navigator.maxTouchPoints),
    });
    seenIdx = idx;
    const el = main.current;
    if (!kind || motion === false || reduce || !el) return;
    el.classList.remove(...ENTER);
    void el.offsetWidth;
    el.classList.add(`is-enter-${kind}`);
    // 움직이는 것은 본문의 자식 — 끝은 자식의 animationend · 놓침 대기는 자식의 계산된 animation 길이
    afterMotion(el, () => el.classList.remove(...ENTER), {
      type: "animation",
      of: el.firstElementChild,
      match: (e) => e.target.parentElement === el,
    });
  }, [screenKey]); // eslint-disable-line react-hooks/exhaustive-deps
  // 옆 칸(aside) — 본문 안 두 칸(1024 이상 본문 옆에 붙음 · 아래는 한 칸 · start 는 위 · end 는 아래) · 안 주면 본문 그대로
  const side = aside != null && aside !== false && (
    <aside className="ds-shell__aside">
      <ScrollArea>{aside}</ScrollArea>
    </aside>
  );
  const start = asidePosition === "start";
  const body = (
    <>
      {header}
      <main ref={main} className="ds-shell__main">
        {side ? (
          <div
            className={cx("ds-shell__cols", start && "ds-shell__cols--start")}
          >
            {start && side}
            <div className="ds-shell__body">{children}</div>
            {!start && side}
          </div>
        ) : (
          children
        )}
      </main>
      {footer && <footer className="ds-shell__foot">{footer}</footer>}
      {bottom && <div className="ds-shell__bottom">{bottom}</div>}
    </>
  );
  return (
    <ShellContext.Provider value={ctx}>
      <div
        ref={ref}
        {...rest}
        className={cx(
          "ds-shell",
          sidebar && "ds-shell--side",
          side && !w && "ds-shell--aside",
          className,
        )}
        style={{
          ...(w ? { "--ds-shell-w": w } : undefined),
          ...(side ? { "--ds-aside-w": `${asideWidth}px` } : undefined),
          ...style,
        }}
      >
        {sidebar ? (
          <>
            <div className="ds-shell__side">{sidebar}</div>
            {/* 오른쪽 칸 — 사이드바 없는 틀과 같은 세로 틀(상단 바 · 본문 · 아래 문구 · 아래 줄) */}
            <div className="ds-shell ds-shell__col">{body}</div>
          </>
        ) : (
          body
        )}
      </div>
    </ShellContext.Provider>
  );
}
