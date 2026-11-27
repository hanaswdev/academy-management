import { useContext } from "react";
import { LuChevronRight } from "react-icons/lu";
import { cx, fromRow } from "../../utils";
import { ListContext } from "../List/ListContext";

/** ListItem — 리스트 줄(줄 하나 + 슬롯을 쌓는 규칙). 앞 칸(icon 아이콘 원 · leading 사진 · 체크) · 제목(<small> 은 작은 보조 글) · 오른쪽 위 meta · 부제(두 줄까지 「…」 · subMeta 가 있으면 한 줄) · 부제 줄 오른쪽 끝 subMeta(태그 · 배지) · 아래 칸(children — 태그 줄) · 뒤 칸 · 셰브런. — props 는 d.ts */
export function ListItem({
  icon: Icon,
  leading,
  title,
  meta,
  subtitle,
  subMeta,
  trailing,
  chevron = false,
  expanded,
  depth = 0,
  selected,
  size, // 받되 쓰지 않음 — 줄 모습은 하나(d.ts @deprecated)
  action,
  onClick,
  children,
  className,
  style,
  ref,
  ...rest
}) {
  const list = useContext(ListContext);
  // 선 — 묶음(List)이 정하고 하위 줄도 따른다 · 묶음 값이 없으면 놓인 꼴의 기본(CSS)
  const line = list?.line;
  const tap = !!onClick;
  return (
    <div
      ref={ref}
      {...rest}
      className={cx(
        "ds-li",
        action && `ds-li--action-${action}`,
        tap && "is-tap",
        selected && "is-selected",
        line && `ds-li--line-${line}`,
        className,
      )}
      style={{ ...(depth ? { "--ds-li-depth": depth } : undefined), ...style }}
      role={tap ? "button" : undefined}
      tabIndex={tap ? 0 : undefined}
      aria-expanded={expanded}
      aria-pressed={
        rest["aria-pressed"] ??
        (tap && selected !== undefined ? !!selected : undefined)
      }
      onClick={
        onClick
          ? (e) => {
              if (fromRow(e)) onClick(e);
            }
          : undefined
      }
      onKeyDown={
        onClick
          ? (e) => {
              if (
                e.target === e.currentTarget &&
                (e.key === "Enter" || e.key === " ")
              ) {
                e.preventDefault();
                onClick(e);
              }
            }
          : undefined
      }
    >
      {(Icon || leading) && (
        <div className="ds-li__lead">
          {Icon && (
            <span className="ds-li__icon">
              <Icon size={20} aria-hidden="true" />
            </span>
          )}
          {leading}
        </div>
      )}
      <div className="ds-li__main">
        {expanded !== undefined && (
          <LuChevronRight
            className={cx("ds-li__fold", expanded && "is-open")}
            size={18}
            aria-hidden="true"
          />
        )}
        <div className="ds-li__text">
          <div className="ds-li__top">
            <b className="ds-li__title">{title}</b>
            {meta && <span className="ds-li__meta">{meta}</span>}
          </div>
          {subMeta ? (
            <div className="ds-li__subrow">
              <p className="ds-li__sub">{subtitle}</p>
              <span className="ds-li__submeta">{subMeta}</span>
            </div>
          ) : (
            subtitle && <p className="ds-li__sub">{subtitle}</p>
          )}
          {children}
        </div>
        {trailing && <div className="ds-li__trail">{trailing}</div>}
        {chevron && (
          <LuChevronRight
            className="ds-li__chev"
            size={18}
            aria-hidden="true"
          />
        )}
      </div>
    </div>
  );
}
