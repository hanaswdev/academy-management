import { useRef, useState } from "react";

const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));
const round = (n) => Math.round(n * 1000) / 1000;

/**
 * 마스터 도면 위에 코트 위치(비율 %)를 그린다 (05_COURTS.md 도면 위치 표시).
 * - courts: [{ id, name, map: {x,y,w,h}, is_active }]  highlightId: 강조할 코트
 * - draw: 그리기 모드. value(현재 사각형)와 onChange(map | null). 드래그(마우스・터치)로 사각형을 그린다.
 */
export default function FloorPlan({ plan, courts = [], highlightId = null, draw = false, value = null, onChange }) {
  const box = useRef(null);
  const start = useRef(null);
  const [preview, setPreview] = useState(null);

  const point = (e) => {
    const r = box.current.getBoundingClientRect();
    return { x: clamp(((e.clientX - r.left) / r.width) * 100, 0, 100), y: clamp(((e.clientY - r.top) / r.height) * 100, 0, 100) };
  };
  const rectOf = (a, b) => ({
    x: round(Math.min(a.x, b.x)),
    y: round(Math.min(a.y, b.y)),
    w: round(Math.abs(a.x - b.x)),
    h: round(Math.abs(a.y - b.y)),
  });

  const handlers = draw
    ? {
        onPointerDown: (e) => {
          if (e.button !== 0) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          start.current = point(e);
          setPreview({ ...start.current, w: 0, h: 0 });
        },
        onPointerMove: (e) => start.current && setPreview(rectOf(start.current, point(e))),
        onPointerUp: (e) => {
          if (!start.current) return;
          const r = rectOf(start.current, point(e));
          start.current = null;
          setPreview(null);
          // 너무 작은 사각형(클릭)은 무시
          if (r.w >= 0.5 && r.h >= 0.5) onChange?.(r);
        },
        onPointerCancel: () => {
          start.current = null;
          setPreview(null);
        },
      }
    : {};

  const shown = preview ?? value;
  const style = (m) => ({ left: `${m.x}%`, top: `${m.y}%`, width: `${m.w}%`, height: `${m.h}%` });

  return (
    <div
      ref={box}
      className={draw ? "floor-plan is-drawing" : "floor-plan"}
      style={{ aspectRatio: `${plan.image_width} / ${plan.image_height}` }}
      {...handlers}
    >
      <img src={plan.image_url} alt="마스터 도면" draggable={false} />
      {courts
        .filter((c) => c.map)
        .map((c) => (
          <span
            key={c.id}
            className={[
              "floor-plan__area",
              c.id === highlightId && "is-highlight",
              !c.is_active && "is-off",
              c.parent_id && "is-child",
            ]
              .filter(Boolean)
              .join(" ")}
            style={style(c.map)}
          >
            <span className="floor-plan__label">{c.name}</span>
          </span>
        ))}
      {draw && shown && <span className="floor-plan__area is-drawing" style={style(shown)} />}
    </div>
  );
}
