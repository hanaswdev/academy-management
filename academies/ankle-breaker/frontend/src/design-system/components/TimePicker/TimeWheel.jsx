import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { isComposing, useMedia } from "../../hooks";
import { cx, pad2 } from "../../utils";
import { typedFull, typedNote, typedPart } from "./timeText";

/** 휠 한 칸 높이 — 가운데 칸이 고른 값(보이는 줄 수 --_rows · PC 팝업 · 달력 안 휠 3 · TimePicker 폰 창 5) · 칸 높이는 CSS(--_wh · PC 40 · 폰 창 44)가 정하고 그린 칸에서 읽는다 */
const rowOf = (el) => el?.firstElementChild?.offsetHeight || 40;
/** 'HH:MM' → 분 · 형식이 아니면 null */
export const timeToMin = (t) => {
  const m = /^(\d{1,2}):(\d{2})$/.exec(t ?? "");
  return m ? +m[1] * 60 + +m[2] : null;
};
/** 분 → 'HH:MM' */
export const minToTime = (n) => `${pad2(Math.floor(n / 60))}:${pad2(n % 60)}`;

/** 휠 한 줄 — 칸에 맞춰 멈춤(scroll-snap) · 가운데 칸 표시는 스크롤하는 동안 바로 따라감 · 멈추면 바로 값
 *  마우스 휠 한 칸 = 한 칸 · 트랙패드는 칸 높이만큼 모일 때마다 한 칸(브라우저가 휠 끝을 기다렸다 맞추는 지연 없이) · ↑↓ 한 칸 · PageUp/Down 다섯 칸
 *  숫자를 치면 가운데 칸에 친 숫자를 보이다가 다 차면(typedFull) · Enter · 칸을 벗어나면 onType · Backspace 한 자 지움 · Esc 친 것만 버림(창은 그대로) */
function Column({ items, index, disabled, onPick, onType, top, label }) {
  const ref = useRef(null),
    timer = useRef(undefined),
    frame = useRef(0),
    target = useRef(index),
    acc = useRef(0);
  const [hot, setHot] = useState(index);
  const [buf, drawBuf] = useState(null); // 친 숫자 · null = 치는 중 아님
  // 같은 값 — 다 차서 분 칸으로 옮기는 포커스(blur)처럼 다시 그리기 전에 이어지는 이벤트도 최신 값을 보게
  const bufNow = useRef(null);
  const setBuf = (b) => {
    bufNow.current = b;
    drawBuf(b);
  };
  const typed = (b, full) => {
    setBuf(null);
    onType(b, full);
  };
  const reduce = useMedia("(prefers-reduced-motion: reduce)");
  const clamp = (i) => Math.max(0, Math.min(items.length - 1, i));
  useLayoutEffect(() => {
    const el = ref.current;
    target.current = index;
    setHot(index);
    setBuf(null); // 다른 길(굴림 · 누름)로 값이 바뀌면 친 것을 버림
    if (el && Math.round(el.scrollTop / rowOf(el)) !== index)
      el.scrollTop = index * rowOf(el);
  }, [index]);
  const go = (i) => {
    target.current = clamp(i);
    ref.current?.scrollTo({
      top: target.current * rowOf(ref.current),
      behavior: reduce ? "auto" : "smooth",
    });
  };
  const settle = () => {
    const el = ref.current;
    if (!el) return;
    const i = clamp(Math.round(el.scrollTop / rowOf(el)));
    if (disabled(items[i])) {
      const j = items.findIndex((v) => !disabled(v));
      if (j > i) {
        go(j);
        return;
      }
    }
    target.current = i;
    setHot(i);
    if (i !== index) onPick(items[i]);
  };
  const live = useRef({ settle, go });
  live.current = { settle, go };
  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const hasEnd = "onscrollend" in window;
    const onScroll = () => {
      cancelAnimationFrame(frame.current);
      frame.current = requestAnimationFrame(() =>
        setHot(clamp(Math.round(el.scrollTop / rowOf(el)))),
      );
      if (!hasEnd) {
        clearTimeout(timer.current);
        timer.current = setTimeout(() => live.current.settle(), 60);
      }
    };
    const onEnd = () => live.current.settle();
    const onWheel = (e) => {
      if (e.ctrlKey || !e.deltaY) return;
      e.preventDefault();
      if (e.deltaMode !== 0 || Math.abs(e.deltaY) >= 50) {
        acc.current = 0;
        live.current.go(target.current + Math.sign(e.deltaY));
        return;
      }
      acc.current += e.deltaY;
      const row = rowOf(el);
      while (Math.abs(acc.current) >= row) {
        const sg = Math.sign(acc.current);
        acc.current -= sg * row;
        live.current.go(target.current + sg);
      }
    };
    el.addEventListener("scroll", onScroll, { passive: true });
    if (hasEnd) el.addEventListener("scrollend", onEnd);
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => {
      el.removeEventListener("scroll", onScroll);
      el.removeEventListener("scrollend", onEnd);
      el.removeEventListener("wheel", onWheel);
      clearTimeout(timer.current);
      cancelAnimationFrame(frame.current);
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps -- 최신 값은 live 로
  const step = (d) => go(target.current + d);
  return (
    <div
      ref={ref}
      className="ds-wheel__col"
      role="spinbutton"
      tabIndex={0}
      aria-label={label}
      aria-valuenow={items[hot]}
      aria-valuetext={buf ?? pad2(items[hot])}
      onBlur={(e) =>
        bufNow.current != null &&
        !e.currentTarget.contains(e.relatedTarget) &&
        typed(bufNow.current, false)
      }
      onKeyDown={(e) => {
        if (isComposing(e)) return;
        const b0 = bufNow.current;
        if (/^\d$/.test(e.key) && !e.metaKey && !e.ctrlKey && !e.altKey) {
          e.preventDefault();
          const b = (b0 ?? "") + e.key;
          if (typedFull(b, top)) typed(b, true);
          else setBuf(b);
          return;
        }
        if (
          b0 != null &&
          (e.key === "Enter" || e.key === "Backspace" || e.key === "Escape")
        ) {
          // ⌘Enter(확인)는 친 것을 넣고 문서로 넘김 — 확인이 같은 처리 안에서 넣은 값을 읽는다(한 번에 넣고 확인)
          if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
            typed(b0, false);
            return;
          }
          e.preventDefault();
          e.stopPropagation();
          if (e.key === "Enter") typed(b0, false);
          else setBuf(e.key === "Backspace" ? b0.slice(0, -1) || null : null);
          return;
        }
        const d = { ArrowDown: 1, ArrowUp: -1, PageDown: 5, PageUp: -5 }[e.key];
        // 옮기는 키는 친 것을 버리고 제 일 · Tab 은 칸을 벗어나며 넣음(onBlur)
        if (d) {
          e.preventDefault();
          setBuf(null);
          step(d);
        } else if (e.key === "Home" || e.key === "End") {
          // 처음 · 끝 고를 수 있는 값(spinbutton 의 최소 · 최대)
          e.preventDefault();
          setBuf(null);
          const ok = items
            .map((v, i) => (disabled(v) ? -1 : i))
            .filter((i) => i >= 0);
          if (ok.length) go(e.key === "Home" ? ok[0] : ok[ok.length - 1]);
        }
      }}
    >
      {items.map((v, i) => (
        <button
          key={v}
          type="button"
          tabIndex={-1}
          disabled={disabled(v)}
          className={cx(
            "ds-wheel__item",
            i === hot && "is-on",
            i === hot && buf != null && "is-typing",
          )}
          onClick={() => {
            // 누른 칸에 포커스(Safari 는 버튼을 눌러도 주지 않음) — 이어서 숫자를 치면 이 칸에 들어감 · 누름이라 링 없이
            ref.current?.focus({ preventScroll: true, focusVisible: false });
            setBuf(null);
            if (i === hot) onPick(v);
            else go(i);
          }}
        >
          {i === hot && buf != null ? buf : pad2(v)}
        </button>
      ))}
    </div>
  );
}

/** TimeWheel — 시 · 분 휠(24시간). 돌려 멈추면 값이 바로 바뀜 · 가운데 칸에 숫자로도 친다(시 두 자리를 다 치면 분 칸으로 · 맞춘 까닭은 onNote) — TimePicker · DatePicker range-time 안에서 씀 */
export function TimeWheel({ value, onChange, onNote, minuteStep = 10, min }) {
  const wheel = useRef(null);
  const lo = timeToMin(min) ?? 0;
  const hours = Array.from({ length: 24 }, (_, i) => i);
  const mins = Array.from(
    { length: Math.ceil(60 / minuteStep) },
    (_, i) => i * minuteStep,
  );
  const last = mins[mins.length - 1];
  const v = Math.max(timeToMin(value) ?? 9 * 60, lo);
  const h = Math.floor(v / 60),
    mi = Math.min(mins.length - 1, Math.round((v % 60) / minuteStep));
  const set = (hh, mm) => {
    let n = hh * 60 + mm;
    if (n < lo)
      n = Math.min(Math.ceil(lo / minuteStep) * minuteStep, 23 * 60 + last);
    onChange?.(minToTime(n));
  };
  const type = (part) => (d, full) => {
    const r = typedPart(part, d, minToTime(h * 60 + mins[mi]), {
      minuteStep,
      min,
    });
    if (r.time !== value) onChange?.(r.time);
    onNote?.(typedNote(r.notes, { from: r.from, to: r.time, minuteStep }));
    // 시 두 자리를 다 치면 분 칸으로(0930 을 이어 쳐도 09:30)
    if (full && part === "h")
      wheel.current?.lastElementChild.focus({ preventScroll: true });
  };
  return (
    <div className="ds-wheel" ref={wheel}>
      <Column
        label="시"
        items={hours}
        index={h}
        disabled={(x) => x * 60 + last < lo}
        onPick={(x) => set(x, mins[mi])}
        onType={type("h")}
        top={23}
      />
      <span className="ds-wheel__sep" aria-hidden="true">
        :
      </span>
      <Column
        label="분"
        items={mins}
        index={mi}
        disabled={(x) => h * 60 + x < lo}
        onPick={(x) => set(h, x)}
        onType={type("m")}
        top={59}
      />
    </div>
  );
}
