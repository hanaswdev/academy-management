import { useLayoutEffect, useRef } from "react";
import { useScrollEdges } from "../../hooks/useScrollEdges";
import { cx } from "../../utils/cx";
import { overlayScroll, stickToEnd } from "../../utils/overlayScroll";
import { mergeRefs } from "../../utils/refs";

/** 스크롤 칸 — 감싸개(root · 크기 · 배치) 안에 보는 칸(viewport · 네이티브 스크롤)과 겹쳐 뜨는 핸들 길.
 * 마우스 기기에서는 네이티브 바를 숨기고 핸들을 내용 위에 그린다(자리를 차지하지 않음 · 배치를 밀지 않음) · 터치는 기기 표시기.
 * bar={false} 는 핸들 없이 바만 숨긴 칸(가로 한 줄 띠 · 경로 칸) — 넘친 쪽은 fade 로 알린다 */
export function ScrollArea({
  ref,
  axis = "y",
  bar = true,
  fade = false,
  align = "start",
  top,
  viewportRef,
  viewportClassName,
  viewportProps,
  className,
  style,
  children,
  ...rest
}) {
  const root = useRef(null);
  const vp = useRef(null);
  const edges = useScrollEdges(vp, fade);
  useLayoutEffect(() => {
    if (!bar || !root.current || !vp.current) return undefined;
    return overlayScroll(root.current, vp.current, { top });
  }, [bar, top]);
  useLayoutEffect(() => {
    if (align !== "end" || !vp.current) return undefined;
    return stickToEnd(vp.current, axis === "y" ? "y" : "x");
  }, [align, axis]);
  const y = axis !== "x",
    x = axis !== "y";
  return (
    <div
      {...rest}
      ref={mergeRefs(ref, root)}
      className={cx(
        "ds-sa",
        `ds-sa--${axis}`,
        !bar && "ds-sa--nobar",
        className,
      )}
      style={style}
    >
      <div
        {...viewportProps}
        ref={mergeRefs(viewportRef, vp)}
        className={cx(
          "ds-sa__vp",
          // 흐림은 스크롤하는 축 쪽만 — 가로 칸 내용이 칸 높이보다 조금 커도 아래 흐림이 걸리지 않게(경로 칸)
          fade && x && edges.l && "is-more-l",
          fade && x && edges.r && "is-more-r",
          fade && y && edges.t && "is-more-t",
          fade && y && edges.b && "is-more-b",
          viewportClassName,
          viewportProps?.className,
        )}
      >
        {children}
      </div>
      {bar && y && (
        <div className="ds-sa__bar ds-sa__bar--y" aria-hidden="true">
          <div className="ds-sa__thumb" />
        </div>
      )}
      {bar && x && (
        <div className="ds-sa__bar ds-sa__bar--x" aria-hidden="true">
          <div className="ds-sa__thumb" />
        </div>
      )}
    </div>
  );
}
