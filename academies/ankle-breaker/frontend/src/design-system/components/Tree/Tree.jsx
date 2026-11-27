import { Fragment, useEffect, useLayoutEffect, useRef, useState } from "react";
import { LuCheck, LuChevronRight, LuEllipsis, LuMinus } from "react-icons/lu";
import { useMedia } from "../../hooks";
import { cx, mergeRefs, scrollerOf } from "../../utils";
import { Collapse } from "../Collapse";
import { Tag } from "../Tag/Tag";
import { Truncate } from "../Truncate";

/** 끝 마디(잎) — 하위가 없는 마디들 */
const leavesOf = (n) =>
  n.children?.length ? n.children.flatMap(leavesOf) : [n];
/** 하위 어딘가에 아이콘을 준 마디가 있는지 */
const hasIcon = (list) =>
  list.some((n) => n.icon != null || (n.children && hasIcon(n.children)));

/** 이름 — 한 줄 「…」 · 실제로 잘렸을 때만 팝오버(title) — 팝오버는 올렸을 때만 보이므로 올릴 때 한 번 잰다 */
function Name({ children }) {
  return (
    <Truncate
      className="ds-tree__name"
      onPointerEnter={(e) => {
        const el = e.currentTarget;
        el.title =
          typeof children === "string" && el.scrollWidth > el.clientWidth + 1
            ? children
            : "";
      }}
    >
      {children}
    </Truncate>
  );
}

/** Tree — 나무(부서 · 폴더 · 묶음). 줄 면 하나 = 동작 하나(셰브런까지 — 누르면 고르기 + 펼치기 · 고른 줄을 다시 누르면 접기 · 끝 마디는 고르기만).
 * multiple 에 지금 줄(active)을 쓰면 줄 = 지금 줄 · 셰브런 = 펼침 · 박스 = 체크로 저마다 동작한다.
 * 줄 32 · 한 단 24(셰브런 칸) · 깊이 한도 없음(넘치면 가로 스크롤) · 선 line(none · vertical · elbow · horizontal) · 하위 줄 묶음은 높이만 열림(줄은 제자리) — props 는 d.ts */
export function Tree({
  items,
  value,
  onChange,
  active,
  onActiveChange,
  expanded,
  defaultExpanded = [],
  onExpandedChange,
  line = "none",
  multiple = false,
  icon,
  stickyPath = false,
  label,
  className,
  style,
  ref,
  ...rest
}) {
  const [own, setOwn] = useState(() => new Set(defaultExpanded));
  const open = expanded ? new Set(expanded) : own;
  const setOpen = (id, on) => {
    const next = new Set(open);
    if (on) next.add(id);
    else next.delete(id);
    if (!expanded) setOwn(next);
    onExpandedChange?.([...next]);
  };
  // 보이는 줄 차례(↑↓) · 위 마디(←) · 바로 위에 보이는 줄의 단계(가로선 시작 — 맨 위 줄은 제 단계)
  const order = [];
  const parent = new Map();
  const byId = new Map();
  const upOf = new Map();
  let last = 0;
  (function walk(list, p, d) {
    for (const n of list) {
      upOf.set(n.id, order.length ? last : d);
      last = d;
      order.push(n.id);
      parent.set(n.id, p);
      byId.set(n.id, n);
      if (n.children?.length && open.has(n.id)) walk(n.children, n.id, d + 1);
    }
  })(items, null, 0);
  const box = useRef(null);
  /** id 의 마디(li) — 줄은 그 첫 자식 */
  const nodeOf = (id) =>
    box.current?.querySelector(`[data-tree-id="${CSS.escape(String(id))}"]`);
  const focusRow = (id) => nodeOf(id)?.focus();
  // 지금 줄(multiple + active · onActiveChange) — 줄 누름 · Enter 는 하나 고르기처럼 지금 줄 · 셰브런은 펼침 · 박스 · Space 는 체크
  const act = multiple && (active !== undefined || !!onActiveChange);
  // 한 줄 값 — 하나 고르기는 value · multiple 은 지금 줄(쓰지 않으면 없음)
  const one = multiple ? active : value;
  // 체크(multiple) — 값은 고른 끝 마디 id · 위 마디는 아래 끝 마디 전부(꺼진 마디 뺌) · 일부면 일부
  const picked = new Set(multiple && Array.isArray(value) ? value : []);
  const checkOf = (n) => {
    const L = leavesOf(n).filter((l) => !l.disabled);
    const k = L.filter((l) => picked.has(l.id)).length;
    return {
      on: L.length > 0 && k === L.length,
      mixed: k > 0 && k < L.length,
      off: L.length === 0,
    };
  };
  const toggleCheck = (n) => {
    if (n.disabled) return;
    const L = leavesOf(n).filter((l) => !l.disabled);
    if (!L.length) return;
    const all = L.every((l) => picked.has(l.id));
    const next = new Set(picked);
    for (const l of L) {
      if (all) next.delete(l.id);
      else next.add(l.id);
    }
    onChange?.([...next], n);
  };
  // 누름 — 하나 고르기 · 지금 줄: 고르기 + 펼치기 · 이미 고른 줄은 펼침 · 접힘만 / 체크만(multiple): 하위가 있으면 펼침 · 접힘 · 끝 마디는 체크
  const press = (n) => {
    if (n.disabled) return;
    const kids = !!n.children?.length;
    if (multiple && !act) {
      if (kids) setOpen(n.id, !open.has(n.id));
      else toggleCheck(n);
      return;
    }
    if (one !== n.id) {
      (multiple ? onActiveChange : onChange)?.(n.id, n);
      if (kids && !open.has(n.id)) setOpen(n.id, true);
    } else if (kids) setOpen(n.id, !open.has(n.id));
  };
  const onKey = (e, n) => {
    if (e.target !== e.currentTarget) return;
    const kids = !!n.children?.length;
    const i = order.indexOf(n.id);
    const k = e.key;
    if (k === "ArrowDown" || k === "ArrowUp") {
      const to = order[i + (k === "ArrowDown" ? 1 : -1)];
      if (to != null) focusRow(to);
    } else if (k === "Home") focusRow(order[0]);
    else if (k === "End") focusRow(order[order.length - 1]);
    else if (k === "ArrowRight" && kids) {
      if (!open.has(n.id)) setOpen(n.id, true);
      else focusRow(n.children[0].id);
    } else if (k === "ArrowLeft") {
      if (kids && open.has(n.id)) setOpen(n.id, false);
      else if (parent.get(n.id) != null) focusRow(parent.get(n.id));
    } else if (k === " " && multiple) toggleCheck(n);
    else if (k === "Enter" || k === " ") press(n);
    else return;
    e.preventDefault();
  };
  // Tab 이 멈추는 줄 — 고른 줄 · 지금 줄(보일 때) · 없으면 첫 줄
  const tab = one != null && order.includes(one) ? one : order[0];
  const iconCol = !!icon || hasIcon(items);
  const node = (n, depth) => {
    const kids = !!n.children?.length;
    const on = kids && open.has(n.id);
    const sel = one === n.id;
    const ck = multiple ? checkOf(n) : null;
    const Ic = n.icon === undefined ? icon : n.icon;
    return (
      <li
        key={n.id}
        role="treeitem"
        data-tree-id={n.id}
        aria-level={depth + 1}
        aria-expanded={kids ? on : undefined}
        aria-selected={multiple ? undefined : sel}
        aria-current={act && sel ? "true" : undefined}
        aria-checked={ck ? (ck.mixed ? "mixed" : ck.on) : undefined}
        aria-disabled={n.disabled || undefined}
        tabIndex={n.id === tab ? 0 : -1}
        className={cx("ds-tree__node", kids && "has-kids")}
        style={{ "--_d": depth, "--_up": upOf.get(n.id) ?? depth }}
        onKeyDown={(e) => onKey(e, n)}
      >
        <div
          className={cx(
            "ds-tree__row",
            sel && "is-selected",
            n.disabled && "is-disabled",
          )}
          onClick={() => press(n)}
        >
          {/* 셰브런 — 지금 줄을 쓰면 하위가 있는 줄의 셰브런은 펼침 · 접힘만(지금 줄은 그대로) */}
          <span
            className={cx(
              "ds-tree__chev",
              on && "is-open",
              act && kids && !n.disabled && "is-own",
            )}
            aria-hidden="true"
            onClick={
              act && kids && !n.disabled
                ? (e) => {
                    e.stopPropagation();
                    setOpen(n.id, !on);
                  }
                : undefined
            }
          >
            {kids && <LuChevronRight size={16} />}
          </span>
          {ck && (
            <span
              className={cx(
                "ds-tree__check",
                (kids || (act && !n.disabled)) && "is-own",
              )}
              aria-hidden="true"
              onClick={(e) => {
                e.stopPropagation();
                toggleCheck(n);
              }}
            >
              <span className={cx("ds-check", (ck.on || ck.mixed) && "is-on")}>
                {ck.mixed ? <LuMinus size={14} /> : <LuCheck size={14} />}
              </span>
            </span>
          )}
          {iconCol && (
            <span className="ds-tree__icon" aria-hidden="true">
              {Ic && <Ic size={16} />}
            </span>
          )}
          <Name>{n.label}</Name>
          {n.meta != null && n.meta !== false && (
            <span className="ds-tree__meta">
              {typeof n.meta === "string" || typeof n.meta === "number" ? (
                <Tag size="sm">{n.meta}</Tag>
              ) : (
                n.meta
              )}
            </span>
          )}
        </div>
        {kids && (
          <Collapse open={on} unmount>
            {() => (
              <ul role="group" className="ds-tree__kids">
                {n.children.map((c) => node(c, depth + 1))}
              </ul>
            )}
          </Collapse>
        )}
      </li>
    );
  };
  // 경로 한 줄 — 놓인 스크롤 칸을 내리면 맨 위에 보이는 줄의 지나온 위 단(위 단이 넷을 넘으면 처음 · ⋯ · 끝 둘) · 칸을 누르면 그 줄이 경로 줄 바로 아래로
  const [path, setPath] = useState([]);
  const idOf = new Map(order.map((id) => [String(id), id]));
  const reduce = useMedia("(prefers-reduced-motion: reduce)");
  const pathKey = path.join("\u0000");
  useEffect(() => {
    if (!stickyPath) return undefined;
    const sc = scrollerOf(box.current);
    if (!sc) return undefined;
    let raf = 0;
    const calc = () => {
      raf = 0;
      const el = box.current;
      if (!el) return;
      const rows = [...el.querySelectorAll(".ds-tree__row")];
      const h = rows[0]?.offsetHeight ?? 0;
      const top = sc.getBoundingClientRect().top;
      let chain = [];
      for (let g = 0; g < 16; g++) {
        const at = top + (chain.length ? h : 0);
        const row = rows.find(
          (r) => r.getBoundingClientRect().bottom > at + 0.5,
        );
        if (!row) break;
        const id = idOf.get(row.parentElement.dataset.treeId);
        if (id === undefined) break;
        const up = [];
        for (let p = parent.get(id); p != null; p = parent.get(p))
          up.unshift(p);
        const n = byId.get(id);
        if (
          n?.children?.length &&
          open.has(id) &&
          row.getBoundingClientRect().top < at - 0.5
        )
          up.push(id);
        if (up.length > chain.length) chain = up.slice(0, chain.length + 1);
        else break;
      }
      const key = chain.join("\u0000");
      setPath((prev) => (prev.join("\u0000") === key ? prev : chain));
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(calc);
    };
    calc();
    sc.addEventListener("scroll", onScroll, { passive: true });
    const ro = new ResizeObserver(onScroll);
    ro.observe(box.current);
    return () => {
      sc.removeEventListener("scroll", onScroll);
      ro.disconnect();
      cancelAnimationFrame(raf);
    };
  });
  const goRow = (id) => {
    const sc = scrollerOf(box.current);
    const row = nodeOf(id)?.firstElementChild;
    if (!sc || !row) return;
    const y =
      sc.scrollTop +
      row.getBoundingClientRect().top -
      sc.getBoundingClientRect().top -
      row.offsetHeight;
    sc.scrollTo({ top: Math.max(0, y), behavior: reduce ? "auto" : "smooth" });
  };
  // 고른 줄 · 지금 줄이 칸 밖이면 그 칸 안에서만 넘겨 보이게(scrollIntoView 는 페이지까지 넘긴다)
  useLayoutEffect(() => {
    if (one == null || !byId.has(one)) return;
    const row = nodeOf(one)?.firstElementChild;
    const sc = row?.closest(".ds-sa__vp");
    if (!row || !sc) return;
    const r = row.getBoundingClientRect(),
      c = sc.getBoundingClientRect();
    if (r.top < c.top) sc.scrollTop -= c.top - r.top;
    else if (r.bottom > c.bottom) sc.scrollTop += r.bottom - c.bottom;
  }, [one]);
  const parts =
    path.length > 4
      ? [path[0], null, path[path.length - 2], path[path.length - 1]]
      : path;
  const list = (
    <ul
      {...rest}
      ref={mergeRefs(ref, box)}
      role="tree"
      aria-label={label}
      aria-multiselectable={multiple || undefined}
      className={cx("ds-tree", className)}
      style={style}
      data-line={line}
    >
      {items.map((n) => node(n, 0))}
    </ul>
  );
  if (!stickyPath) return list;
  return (
    <>
      {/* 경로 한 줄 — 스크롤 칸 위에 겹쳐 붙음(자리를 차지하지 않음) · 화면 읽기에는 나무가 이미 단을 알려 빼 둠 */}
      <div
        className={cx("ds-tree__path", path.length > 0 && "is-on")}
        aria-hidden="true"
        data-path={pathKey || undefined}
      >
        {parts.map((id, k) => (
          <Fragment key={id ?? "more"}>
            {k > 0 && (
              <LuChevronRight className="ds-tree__path-sep" size={12} />
            )}
            {id == null ? (
              <LuEllipsis className="ds-tree__path-more" size={14} />
            ) : (
              <button
                type="button"
                tabIndex={-1}
                className={cx(
                  "ds-tree__path-item",
                  k === parts.length - 1 && "is-last",
                )}
                onClick={() => goRow(id)}
              >
                {byId.get(id)?.label}
              </button>
            )}
          </Fragment>
        ))}
      </div>
      {list}
    </>
  );
}
