import { boxSize, cx } from "../../utils";

/** ButtonGroup — 붙은 버튼 묶음. 붙이기 · 사이 선 · 양 끝 모서리만 맡고, 아이콘 · 크기는 안쪽 Button 마다 정한다 — props 는 d.ts */
export function ButtonGroup({
  shape = "corner",
  orientation = "horizontal",
  fullWidth = false,
  width,
  className,
  style,
  children,
  ...rest
}) {
  const box = boxSize({ width });
  return (
    <div
      role="group"
      data-shape={shape}
      className={cx(
        "ds-btn-group",
        orientation === "vertical" && "ds-btn-group--vertical",
        fullWidth && "ds-btn-group--full",
        box.className,
        className,
      )}
      style={{ ...box.style, ...style }}
      {...rest}
    >
      {children}
    </div>
  );
}
