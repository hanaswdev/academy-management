import {
  cloneElement,
  isValidElement,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { useEscape, useId, usePresence } from "../../hooks";
import { cx, mergeRefs } from "../../utils";

const FLIP = { top: "bottom", bottom: "top", left: "right", right: "left" };

/** 팝오버가 보이는 범위 — 창과 가장 가까운 자르는 조상(overflow 가 visible 이 아닌 칸 · 스크롤 칸 · 모달 몸통)이 겹치는 사각형 */
function clipOf(el) {
  let top = 0,
    left = 0,
    bottom = window.innerHeight,
    right = window.innerWidth;
  for (
    let n = el?.parentElement;
    n && n !== document.body;
    n = n.parentElement
  ) {
    const cs = getComputedStyle(n);
    if (cs.overflowX === "visible" && cs.overflowY === "visible") continue;
    const c = n.getBoundingClientRect();
    top = Math.max(top, c.top);
    left = Math.max(left, c.left);
    bottom = Math.min(bottom, c.bottom);
    right = Math.min(right, c.right);
    break;
  }
  return { top, left, bottom, right };
}

/** Tooltip — 풍선 도움말. 올림 · 포커스에 뜨고 Esc · 벗어나면 옅게 사라진다(팝업과 같은 fast). 안에 둔 컴포넌트(아이콘 버튼 등)은 그대로 — props 는 d.ts */
export function Tooltip({
  content,
  placement = "top",
  children,
  className,
  style,
  ref,
  ...rest
}) {
  const id = useId("tt");
  const [open, setOpen] = useState(false);
  const [side, setSide] = useState(placement);
  const bubble = useRef(null);
  // 닫을 때 150 동안 그려 둔 채 옅게 — Dropdown · Popover 목록과 같은 길이
  const pres = usePresence(open, "fast");
  useEscape(open, () => setOpen(false));
  // 보이는 범위(화면 · 자르는 조상) 밖으로 나가면 반대쪽 — 열 때마다 원래 자리부터 잰다
  useLayoutEffect(() => {
    if (!pres.mounted) return setSide(placement);
    if (!open) return;
    const r = bubble.current?.getBoundingClientRect();
    if (!r) return;
    const c = clipOf(bubble.current.parentElement);
    const out = {
      top: r.top < c.top,
      bottom: r.bottom > c.bottom,
      left: r.left < c.left,
      right: r.right > c.right,
    };
    if (side === placement && out[side]) setSide(FLIP[side]);
  }, [open, pres.mounted, placement, side]);
  // 팝오버 왼쪽 위를 창의 정수 px 에 — 기준이 소수 자리여도 글이 반 픽셀에 걸려 흐려지지 않게(Safari · 열림 움직임 층)
  const box = useRef(null);
  useLayoutEffect(() => {
    const b = bubble.current,
      t = box.current;
    if (!open || !b || !t) return;
    b.style.left = b.style.top = b.style.right = b.style.bottom = "";
    b.style.margin = "";
    const tr = t.getBoundingClientRect(),
      br = b.getBoundingClientRect();
    const gap = br.top >= tr.bottom ? br.top - tr.bottom : tr.top - br.bottom;
    const x =
      side === "left"
        ? tr.left - Math.abs(tr.left - br.right) - br.width
        : side === "right"
          ? br.left
          : tr.left + (tr.width - br.width) / 2;
    const y =
      side === "top"
        ? tr.top - Math.abs(gap) - br.height
        : side === "bottom"
          ? br.top
          : tr.top + (tr.height - br.height) / 2;
    Object.assign(b.style, {
      left: `${Math.round(x) - tr.left}px`,
      top: `${Math.round(y) - tr.top}px`,
      right: "auto",
      bottom: "auto",
      margin: "0",
    });
  }, [open, side, content]);
  return (
    <span
      ref={mergeRefs(ref, box)}
      {...rest}
      className={cx("ds-tooltip", className)}
      style={style}
      aria-describedby={open ? id : undefined}
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
      onFocus={() => setOpen(true)}
      onBlur={() => setOpen(false)}
    >
      {/* 안쪽 버튼의 title(브라우저 기본 풍선)은 겹치므로 뺀다 */}
      {isValidElement(children)
        ? cloneElement(children, { title: undefined })
        : children}
      {pres.mounted && (
        <span
          ref={bubble}
          id={id}
          role="tooltip"
          className={cx(
            "ds-tooltip__bubble",
            `ds-tooltip__bubble--${side}`,
            pres.closing && "is-closing",
          )}
        >
          {content}
        </span>
      )}
    </span>
  );
}
