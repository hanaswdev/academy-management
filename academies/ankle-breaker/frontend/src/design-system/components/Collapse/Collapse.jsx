import { useLayoutEffect, useRef, useState } from "react";
import { useMedia } from "../../hooks";
import { cx, foldMs, MOTION_GRACE, motionWait, tokenMs } from "../../utils";
import { foldStep } from "./foldStep";

/** Collapse — 칸이 생기고 없어질 때 높이를 부드럽게(접힌 동안은 inert · 내용은 제자리). 펼침 · 접힘 움직임의 한 곳(Accordion 패널도 이것) · 걸리는 시간은 여닫을 때의 내용 높이로 — props 는 d.ts */
export function Collapse({
  open = false,
  unmount = false,
  instant = false,
  className,
  style,
  children,
  ref,
  ...rest
}) {
  const reduce = useMedia("(prefers-reduced-motion: reduce)");
  const still = instant || reduce;
  // mounted 내용을 그림 · shown 펼친 꼴(is-open) · settled 펼침 움직임이 끝남(is-settled)
  const [mounted, setMounted] = useState(open || !unmount);
  const [shown, setShown] = useState(open);
  const [settled, setSettled] = useState(open);
  const [ms, setMs] = useState(null); // 여닫는 시간 — 묶음 높이(안 칸은 제자리)
  const box = useRef(null),
    inner = useRef(null);
  const setRef = (el) => {
    box.current = el;
    if (typeof ref === "function") ref(el);
    else if (ref) ref.current = el;
  };

  useLayoutEffect(() => {
    const n = foldStep({ mounted, shown, settled }, { open, still, unmount });
    // 여닫기 시작 — 시간을 지금 내용 높이로 정해 펼친 꼴과 같은 그리기에 넣는다(움직임이 그 시간으로 시작)
    const t0 =
      n.shown !== shown && !still
        ? foldMs(inner.current?.offsetHeight ?? 0, tokenMs("fold"))
        : 0;
    if (t0) setMs(t0);
    // 접힌 꼴(0fr)을 먼저 계산시킨 뒤 펼친 꼴로 — 새로 그린 내용도 높이 움직임이 돈다
    if (n.reflow) void box.current?.offsetHeight;
    setMounted(n.mounted);
    setShown(n.shown);
    setSettled(n.settled);
    if (!n.wait) return;
    // transitionend 를 놓쳤을 때 — 여닫는 시간 + 여유 뒤에(동작 줄이기 · 움직임 없음은 바로)
    const t = setTimeout(
      () => (n.wait === "settle" ? setSettled(true) : setMounted(false)),
      t0 ? t0 + MOTION_GRACE : motionWait(box.current),
    );
    return () => clearTimeout(t);
  }, [open, mounted, shown, settled, still, unmount]);

  const onEnd = (e) => {
    if (e.target !== box.current || e.propertyName !== "grid-template-rows")
      return;
    if (open) setSettled(true);
    else if (unmount) setMounted(false);
  };

  const dur = ms ? { transitionDuration: `${ms}ms` } : undefined;
  return (
    <div
      ref={setRef}
      {...rest}
      className={cx(
        "ds-collapse",
        shown && "is-open",
        settled && "is-settled",
        instant && "is-instant",
        className,
      )}
      style={dur ? { ...style, ...dur } : style}
      inert={!open || undefined}
      onTransitionEnd={onEnd}
    >
      <div ref={inner}>
        {mounted && (typeof children === "function" ? children() : children)}
      </div>
    </div>
  );
}
