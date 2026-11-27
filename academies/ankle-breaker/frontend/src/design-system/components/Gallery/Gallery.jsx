import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { LuChevronLeft, LuChevronRight, LuImageOff } from "react-icons/lu";
import { useMedia } from "../../hooks";
import { cx } from "../../utils";
import { IconButton } from "../Button/Button";

// 스크롤이 멈췄다고 보는 때 — scrollend 가 없는 브라우저는 마지막 스크롤 뒤 이만큼 조용하면
const SETTLE_MS = 100;

/** Gallery — 그림 넘겨 보기(한 장씩 · 좌우 화살표 · 아래 점 · ← → 키). 그림은 가로 스크롤 칸에 놓이고 한 장씩 멈춤(scroll-snap) —
 *  쓸기 · 관성 · 멈춤은 브라우저, 화살표 · 점 · 키는 스크롤 자리를 옮기고 지금 장은 멈춘 스크롤 자리에서 읽는다 — props 는 d.ts */
export function Gallery({
  images,
  index,
  onIndexChange,
  onOpen,
  ratio = "1:1",
  className,
  style,
  ref,
  ...rest
}) {
  const n = images.length;
  const [inner, setInner] = useState(0);
  const i = Math.min(Math.max(index ?? inner, 0), Math.max(n - 1, 0));
  const [state, setState] = useState({}); // 그림마다 "ok" · "fail"
  const [settled, setSettled] = useState(0); // 스크롤이 멈출 때마다 늘림 — 바깥이 index 를 받지 않았으면 지금 장으로 되돌림
  const reduce = useMedia("(prefers-reduced-motion: reduce)");
  const track = useRef(null);
  const placed = useRef(false); // 처음 자리는 움직임 없이
  const go = (k) => {
    if (k < 0 || k >= n || k === i) return;
    if (index === undefined) setInner(k);
    onIndexChange?.(k);
  };
  // 지금 장 → 스크롤 자리(처음 · 바깥 index · 화살표 · 점 · 키 · 멈춘 뒤 되돌림) — 이미 그 자리면 그대로(쓸어서 멈춘 자리)
  useLayoutEffect(() => {
    const t = track.current;
    if (!t) return;
    const left = i * t.clientWidth;
    if (Math.abs(t.scrollLeft - left) >= 1)
      t.scrollTo({
        left,
        behavior: !placed.current || reduce ? "instant" : "smooth",
      });
    placed.current = true;
  }, [i, settled, reduce]);
  // 스크롤이 멈추면 그 자리의 장이 지금 장 · 칸 폭이 바뀌면(숨은 칸에서 보이게 됨 · 화면 폭) 지금 장 자리로 바로
  const live = useRef(null);
  live.current = { i, go };
  useEffect(() => {
    const t = track.current;
    if (!t) return undefined;
    const type = "onscrollend" in window ? "scrollend" : "scroll";
    let timer;
    let w = t.clientWidth;
    const ro =
      typeof ResizeObserver === "undefined"
        ? null
        : new ResizeObserver(() => {
            if (t.clientWidth === w) return;
            w = t.clientWidth;
            t.scrollTo({ left: live.current.i * w, behavior: "instant" });
          });
    ro?.observe(t);
    const settle = () => {
      const k = Math.round(t.scrollLeft / (t.clientWidth || 1));
      if (k !== live.current.i) live.current.go(k);
      setSettled((x) => x + 1);
    };
    const onEvent =
      type === "scrollend"
        ? settle
        : () => {
            clearTimeout(timer);
            timer = setTimeout(settle, SETTLE_MS);
          };
    t.addEventListener(type, onEvent, { passive: true });
    return () => {
      t.removeEventListener(type, onEvent);
      clearTimeout(timer);
      ro?.disconnect();
    };
  }, []);
  const key = (e) => {
    if (e.key === "ArrowLeft") go(i - 1);
    else if (e.key === "ArrowRight") go(i + 1);
    // Enter 는 묶음 · 스크롤 칸(그림을 눌러 포커스가 간 곳)에서만 — 화살표 · 점 버튼의 Enter 는 그 버튼 몫
    else if (
      e.key === "Enter" &&
      onOpen &&
      (e.target === e.currentTarget || e.target === track.current)
    )
      onOpen(i);
    else return;
    e.preventDefault();
  };
  return (
    <div
      role="group"
      aria-label="그림"
      tabIndex={n > 1 || onOpen ? 0 : undefined}
      ref={ref}
      {...rest}
      className={cx(
        "ds-gallery",
        ratio !== "1:1" && `ds-gallery--${ratio.replace(":", "x")}`,
        onOpen && "is-openable",
        className,
      )}
      style={style}
      onKeyDown={key}
      onClick={onOpen ? () => onOpen(i) : undefined}
    >
      {/* 스크롤 칸은 Tab 차례에 넣지 않는다 — 키는 바깥 묶음이 받음 */}
      <div ref={track} className="ds-gallery__track" tabIndex={-1}>
        {images.map((im, k) => (
          <div
            key={k}
            className={cx("ds-gallery__slide", state[k] && `is-${state[k]}`)}
            aria-hidden={k !== i || undefined}
          >
            {state[k] === "fail" ? (
              <LuImageOff size={32} aria-hidden="true" />
            ) : (
              <img
                src={im.src}
                alt={im.alt}
                draggable={false}
                loading={Math.abs(k - i) > 1 ? "lazy" : undefined}
                onLoad={() => setState((x) => ({ ...x, [k]: "ok" }))}
                onError={() => setState((x) => ({ ...x, [k]: "fail" }))}
              />
            )}
          </div>
        ))}
      </div>
      {n > 1 && (
        <>
          <IconButton
            className="ds-gallery__nav ds-gallery__nav--prev"
            icon={LuChevronLeft}
            label="이전 그림"
            shape="round"
            size="sm"
            disabled={i === 0}
            onClick={(e) => {
              e.stopPropagation();
              go(i - 1);
            }}
          />
          <IconButton
            className="ds-gallery__nav ds-gallery__nav--next"
            icon={LuChevronRight}
            label="다음 그림"
            shape="round"
            size="sm"
            disabled={i === n - 1}
            onClick={(e) => {
              e.stopPropagation();
              go(i + 1);
            }}
          />
          {n > 6 ? (
            <span className="ds-gallery__count" aria-live="polite">
              {i + 1} / {n}
            </span>
          ) : (
            <span className="ds-gallery__dots">
              {images.map((_, k) => (
                <button
                  key={k}
                  type="button"
                  aria-label={`${k + 1}번째 그림`}
                  aria-current={k === i || undefined}
                  onClick={(e) => {
                    e.stopPropagation();
                    go(k);
                  }}
                />
              ))}
            </span>
          )}
        </>
      )}
    </div>
  );
}
