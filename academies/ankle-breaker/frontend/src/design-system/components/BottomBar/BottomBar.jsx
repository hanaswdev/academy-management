import { useRef } from "react";
import { LuCircleAlert } from "react-icons/lu";
import { useCover, useIsPhone, useKeyboard } from "../../hooks";
import { cx, mergeRefs } from "../../utils";

/** BottomBar — 아래 행동 줄. 폰: 화면 바탕 띠 + 꽉 찬 알약 버튼(52) · 기기 안전 영역 위 · 화면 키보드가 올라오면 그 위로 · 내용이 밑에 깔리면 띠 위 가는 선 — props 는 d.ts */
export function BottomBar({
  note,
  tone = "neutral",
  icon = true,
  children,
  className,
  style,
  ref: refProp,
  ...rest
}) {
  const ref = useRef(null),
    kb = useKeyboard(),
    phone = useIsPhone();
  // 화면 아래에 붙어 있을 때만 — 틀 · 스크롤 박스 안은 0
  // shortcut: 크기 · 키보드가 바뀔 때만 다시 잼 — PageShell 밖에서 스크롤로 붙었다 떨어지는 BottomBar 를 쓰게 되면 scroll 에서도 잰다
  useCover(
    ref,
    "bar",
    (el) => {
      if (!phone) return 0;
      const r = el.getBoundingClientRect(),
        b = parseFloat(getComputedStyle(el).bottom) || 0;
      return Math.abs(r.bottom + kb + b - window.innerHeight) < 2
        ? window.innerHeight - r.top
        : 0;
    },
    [kb, phone],
  );
  return (
    <div
      {...rest}
      ref={mergeRefs(refProp, ref)}
      className={cx(
        "ds-bottombar",
        !phone && "is-inline",
        kb > 0 && "is-kb",
        className,
      )}
      style={{ ...(kb ? { "--kb": `${kb}px` } : undefined), ...style }}
      role="region"
      aria-label="행동"
    >
      {note != null && note !== false && (
        <span
          className={cx(
            "ds-bottombar__note",
            tone === "warning" && "ds-bottombar__note--warning",
          )}
        >
          {tone === "warning" && icon && (
            <LuCircleAlert size={14} aria-hidden="true" />
          )}
          {note}
        </span>
      )}
      <div className="ds-bottombar__acts">{children}</div>
    </div>
  );
}
