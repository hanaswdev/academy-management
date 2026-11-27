import { Children, Fragment, cloneElement, isValidElement } from "react";
import { FieldVariantContext } from "../../hooks";
import { cx } from "../../utils";

/** FilterBar — 표 · 목록 위 [찾기 | 조건 | 오른쪽 행동] 한 줄(자리만 · 칸은 넘겨받음) — props 는 d.ts */
export function FilterBar({
  size = "sm",
  search,
  actions,
  children,
  className,
  style,
  ref,
  ...rest
}) {
  // 안의 입력 필드는 회색 면(soft)이 기본 — 칸이 variant 를 직접 받으면 그것이 이김
  // 크기는 FilterBar 의 size 하나 — 자리(search · children · actions)에 바로 놓인 칸 · 버튼에 넣는다(제 size 를 줘도 이 값 · 그 칸이 여는 팝업 안은 그대로)
  const sized = (node) =>
    Children.map(node, (c) =>
      !isValidElement(c) || typeof c.type === "string"
        ? c
        : c.type === Fragment
          ? sized(c.props.children)
          : cloneElement(c, { size }),
    );
  return (
    <FieldVariantContext.Provider value="soft">
      <div
        role="group"
        aria-label="찾기 · 조건"
        ref={ref}
        {...rest}
        className={cx("ds-filterbar", className)}
        style={style}
      >
        {search && <div className="ds-filterbar__search">{sized(search)}</div>}
        {children && (
          <div className="ds-filterbar__filters">{sized(children)}</div>
        )}
        {actions && (
          <div className="ds-filterbar__actions">{sized(actions)}</div>
        )}
      </div>
    </FieldVariantContext.Provider>
  );
}
