import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { LuChevronLeft } from "react-icons/lu";
import { useId, useIsPhone } from "../../hooks";
import { cx, mergeRefs } from "../../utils";
import { Avatar } from "../Avatar/Avatar";
import { Button } from "../Button/Button";
import { Collapse } from "../Collapse/Collapse";
import { EmptyState } from "../EmptyState/EmptyState";
import { List } from "../List/List";
import { ScrollArea } from "../ScrollArea";
import { TextField } from "../TextField/TextField";
import { Tree } from "../Tree/Tree";
import { ViewSwitch } from "../ViewSwitch/ViewSwitch";
import { Chosen } from "./OrgChosen";
import { CardBand, DeptRow, PersonRow, PickStrip, SumButton } from "./OrgRows";
import { findIn, indexOf, layoutOf, pathOf, summarize } from "./orgIndex";

// 고른 것 띠에 하나씩 보이는 칸 수 — 넘으면 요약 줄(겹친 아바타 + n명) 하나
const STRIP_MAX = 5;
// 찾기 결과 줄 상한 — 큰 조직도에서 짧은 글로 찾을 때 그리는 양을 묶음
const FIND_MAX = 200;
// 화면에 바로 둔 fill 의 가장 낮은 카드 높이 — 아주 낮은 화면에서도 줄 몇 개는 보이게(그때는 문서가 조금 스크롤)
const FILL_MIN = 240;
const TOP = "@top",
  FIND = "@find",
  CHOSEN = "@chosen",
  DETAIL = "@detail";

/** 카드 한 장 — 헤더 띠(제자리) + 몸(줄 · 트리). DS 리스트 카드(List card)의 면 · 줄 값을 그대로 쓰고, fill 이면 몸만 스크롤(ScrollArea · 넘친 쪽 흐림) */
function Pane({ band, fill, vpRef, onScroll, className, children }) {
  return (
    <List variant="card" className={cx("ds-orgpick__card", className)}>
      <div className="ds-orgpick__band">{band}</div>
      {fill ? (
        <ScrollArea
          className="ds-orgpick__body"
          fade
          viewportRef={vpRef}
          viewportProps={onScroll ? { onScroll } : undefined}
        >
          {children}
        </ScrollArea>
      ) : (
        <div className="ds-orgpick__body">{children}</div>
      )}
    </List>
  );
}

/** OrgPicker — 조직도에서 고르기. 지금 부서 카드 하나 — 헤더 띠(경로 · 사람 수 · 전체 선택) + 사람 줄(끝 체크) · 아래 부서 줄(끝 셰브런 — 누르면 들어감 · 계층 이동).
 * 좁은 꼴은 위에 찾기 · 고른 것 띠 · 오른쪽으로 쓸면 한 단 위(ViewSwitch 손짓), 넓은 꼴(layout)은 세 칸 — 조직도(Tree) · 지금 부서 카드 · 고른 사람. fill 이면 놓인 곳 높이를 채우고 카드 몸만 스크롤.
 * 맨 위 부서가 하나면 그 부서가 시작 부서. 값은 끝 줄 id(사람 · 사람이 없는 끝 부서) · 부서 통째 고르기 = 들어가서 헤더 「전체 선택」(고를 수 없는 사람 빼고) — props 는 d.ts */
export function OrgPicker({
  nodes,
  multiple = true,
  value,
  onChange,
  searchable = true,
  searchProps,
  layout = "wide",
  fill = false,
  size, // 받되 쓰지 않음 — 검색 필드는 기본 높이(d.ts @deprecated)
  disabled = false,
  summary = true,
  detail,
  label,
  className,
  style,
  ref,
  // 없어진 prop — 받되 쓰지 않음(넘겨도 화면 · 경고 없음 · d.ts deprecated)
  line: _line,
  defaultExpanded: _defaultExpanded,
  sticky: _sticky,
  ...rest
}) {
  const ix = useMemo(() => indexOf(nodes), [nodes]);
  const id = useId("op");
  const one = !multiple;
  // 한 사람의 상세(detail) — 한 사람 고르기에서만 · 넓은 꼴은 셋째 칸 · 좁은 꼴은 사람을 누르면 밀어 넣는 보기
  const hasDetail = one && typeof detail === "function";
  const box = useRef(null);
  // 꼴은 화면 폭이 아니라 놓인 칸 폭으로(layoutOf) — 넓은 화면의 좁은 모달 · 시트 · 옆 패널 안에서는 좁은 꼴 · 폰은 늘 좁은 꼴(그리기 전에 재서 바뀜이 보이지 않음)
  // 배치 폭(offsetWidth)으로 잰다 — 열리는 모달 · 시트의 축소 움직임(scale) 동안 재도 작게 굳지 않는다
  const phone = useIsPhone();
  const [roomy, setRoomy] = useState(false);
  useLayoutEffect(() => {
    const el = box.current;
    if (layout === "narrow" || !el) return undefined;
    const read = () =>
      setRoomy(layoutOf(layout, phone, el.offsetWidth) === "wide");
    read();
    const ro = new ResizeObserver(read);
    ro.observe(el);
    return () => ro.disconnect();
  }, [layout, phone]);
  const wide = layout !== "narrow" && roomy;
  const start = nodes.length === 1 ? nodes[0].id : null;
  const kidsOf = (r) => (r == null ? nodes : (ix.depts.get(r)?.children ?? []));
  const [root, setRoot] = useState(start);
  const [q, setQ] = useState("");
  const [view, setView] = useState("tree"); // tree · chosen(좁은 꼴 고른 목록) · detail(좁은 꼴 한 사람 상세)
  const [hold, setHold] = useState(null);
  // 포커스 요청 — to: 줄(부서 id · @first 새 카드 첫 줄) · visible: 키보드로 옮겼을 때만 링
  const [focus, setFocus] = useState(null);
  const rowsRef = useRef(null);
  const vp = useRef(null);

  // 자료가 바뀌어 지금 부서가 없어지면 시작 부서로
  useEffect(() => {
    if (root != null && !ix.depts.has(root)) setRoot(start);
  }, [ix, root, start]);

  // ── 고름 — 값은 끝 줄 id · 부서 고르기는 그 아래 끝 줄 전부
  const picked = useMemo(
    () => new Set(one ? (value == null ? [] : [value]) : (value ?? [])),
    [value, one],
  );
  const unitsOf = (d) =>
    d == null
      ? nodes.flatMap((n) => ix.units.get(n.id) ?? [])
      : (ix.units.get(d) ?? []);
  const stateOf = (d) => {
    const u = unitsOf(d);
    const n = u.filter((x) => picked.has(x)).length;
    return { n, all: u.length > 0 && n === u.length, total: u.length };
  };
  // 바꾼 값을 넘김 · 고른 것이 없어진 부서는 묶음 붙잡기에서 놓음(다시 일부만 고르면 사람 줄로)
  const commit = (next) => {
    setHold(
      (h) =>
        h && new Set([...h].filter((d) => unitsOf(d).some((u) => next.has(u)))),
    );
    onChange?.([...next]);
  };
  const toggleDept = (d) => {
    const next = new Set(picked);
    const u = unitsOf(d);
    const all = u.length > 0 && u.every((x) => next.has(x));
    u.forEach((x) => (all ? next.delete(x) : next.add(x)));
    commit(next);
  };
  const removeDept = (d) => {
    const next = new Set(picked);
    unitsOf(d).forEach((x) => next.delete(x));
    commit(next);
  };
  const toggleUnit = (u) => {
    if (one) return onChange?.(u);
    const next = new Set(picked);
    if (next.has(u)) next.delete(u);
    else next.add(u);
    commit(next);
  };
  const removeUnit = (u) => {
    if (one) return onChange?.(null);
    const next = new Set(picked);
    next.delete(u);
    commit(next);
  };
  const ctx = {
    ix,
    one,
    wide,
    disabled,
    picked,
    stateOf,
    toggleDept,
    toggleUnit,
    removeDept,
    removeUnit,
    keepGroup: (d) => setHold((h) => new Set(h).add(d)),
    // 좁은 꼴 상세 — 사람 줄은 끝 셰브런 · 누르면 고르고 상세로 들어감
    openPerson:
      hasDetail && !wide
        ? (u) => {
            onChange?.(u);
            setView("detail");
          }
        : undefined,
  };

  // ── 부서 옮기기 — 보기마다 카드 몸 스크롤 자리를 기억(fill) · 새 부서는 맨 위 · 돌아온 부서는 그때 자리
  const t = q.trim().toLowerCase();
  // 찾기 범위 — 넓은 꼴은 지금 부서 아래(조직도 칸에서 고른 부서 · 찾는 동안 유지) · 좁은 꼴은 전체 조직
  const scope = wide && root !== start ? root : null;
  const key =
    view === "chosen"
      ? CHOSEN
      : view === "detail"
        ? DETAIL
        : t
          ? `${FIND}:${scope ?? ""}`
          : (root ?? TOP);
  const memo = useRef(new Map());
  const keyNow = useRef(key);
  keyNow.current = key;
  const onScroll = (e) => memo.current.set(keyNow.current, e.target.scrollTop);
  useLayoutEffect(() => {
    if (vp.current)
      vp.current.scrollTop = key.startsWith(FIND)
        ? 0
        : (memo.current.get(key) ?? 0);
  }, [key]);
  const goTo = (r) => {
    memo.current.delete(r);
    setRoot(r);
    setView("tree");
  };
  // 들어가기 — 새 카드 첫 줄에 포커스(키보드로 들어갔을 때만 포커스 링)
  const enter = (d, byKey) => {
    goTo(d);
    setFocus({ to: "@first", visible: byKey });
  };
  // 한 단 위 — 방금 있던 부서 줄에 포커스(키보드로 올라갔을 때만 포커스 링)
  const up = (byKey = true) => {
    if (root == null || root === start) return;
    const from = root;
    setRoot(ix.parent.get(root) ?? null);
    setView("tree");
    setFocus({ to: from, visible: byKey });
  };
  useEffect(() => {
    if (!focus) return;
    const layer = rowsRef.current?.querySelector(
      ".ds-views__in:not(.ds-views__ghost)",
    );
    const el =
      focus.to === "@first"
        ? layer?.querySelector(".ds-li[tabindex]")
        : layer?.querySelector(`[data-dept="${CSS.escape(focus.to)}"]`);
    el?.focus({ preventScroll: true, focusVisible: focus.visible });
    setFocus(null);
  });
  // 키보드 — ↑↓ 줄 옮기기 · → 부서 줄이면 들어가기 · ← 한 단 위
  const onKey = (e) => {
    const el = e.target;
    if (!el.classList?.contains("ds-li")) return;
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      const rows = [
        ...(rowsRef.current?.querySelectorAll(
          ".ds-views__in:not(.ds-views__ghost) .ds-li[tabindex]",
        ) ?? []),
      ];
      const n = rows[rows.indexOf(el) + (e.key === "ArrowDown" ? 1 : -1)];
      if (n) {
        e.preventDefault();
        n.focus();
      }
    } else if (e.key === "ArrowRight" && el.dataset.dept) {
      e.preventDefault();
      setQ("");
      enter(el.dataset.dept, true);
    } else if (
      e.key === "ArrowLeft" &&
      !t &&
      view === "tree" &&
      root !== start
    ) {
      e.preventDefault();
      up();
    } else if (e.key === "ArrowLeft" && view === "detail") {
      e.preventDefault();
      setView("tree");
    }
  };

  // ── 찾기 — 범위 아래 평평한 목록 · 부서 줄(이름 맞음) → 사람(이름 · 직위 맞음) → 사람(소속 조직 이름만 맞음)
  const found = useMemo(
    () => (t ? findIn(ix, t, scope, start) : null),
    [t, ix, scope, start],
  );
  const pathText = (d, tail) =>
    pathOf(ix, d)
      .filter((x) => x !== start)
      .slice(-(tail ?? 99))
      .map((x) => ix.depts.get(x).name)
      .join(" › ");

  // ── 고른 것 요약 — 고른 차례(값 배열 차례 · 부서 묶음은 그 아래 처음 고른 줄의 차례) · 고른 목록(좁은 꼴은 연 동안 · 넓은 꼴 칸은 늘)에서는 붙잡은 부서 묶음이 일부를 빼도 흩어지지 않음
  const items = useMemo(() => {
    if (one) return [];
    const at = new Map([...picked].map((u, i) => [u, i]));
    const rankOf = (it) =>
      it.type === "person"
        ? (at.get(it.id) ?? Infinity)
        : Math.min(...ix.units.get(it.id).map((u) => at.get(u) ?? Infinity));
    return summarize(ix, nodes, picked, view === "chosen" || wide ? hold : null)
      .map((it) => [rankOf(it), it])
      .sort((a, b) => a[0] - b[0])
      .map(([, it]) => it);
  }, [one, ix, nodes, picked, view, wide, hold]);
  const openChosen = () => {
    setHold(new Set(items.filter((x) => x.type === "dept").map((x) => x.id)));
    setView("chosen");
  };
  // 고른 것이 없어지거나 넓은 꼴이 되면(오른쪽 칸이 대신) 고른 목록 보기를 닫음
  useEffect(() => {
    if (view === "chosen" && (picked.size === 0 || wide)) setView("tree");
    if (view === "detail" && (picked.size === 0 || wide || !hasDetail))
      setView("tree");
  }, [view, picked.size, wide, hasDetail]);
  // 상세에 넘기는 사람 — 소속 경로 글(시작 부서 뺌)을 붙임
  const personOf = (u) => {
    const p = u == null ? null : ix.people.get(u);
    return p ? { ...p, path: pathText(p.dept) } : null;
  };

  // ── 지금 부서 카드 — 헤더 띠 · 몸(조직도 · 찾기 결과 · 고른 목록)
  const unit = ix.hasPeople ? "명" : "개";
  const path = root == null ? [] : pathOf(ix, root);
  let band, body;
  if (view === "chosen") {
    band = (
      <>
        <Button
          size="sm"
          variant="ghost"
          icon={LuChevronLeft}
          onClick={() => setView("tree")}
        >
          조직도
        </Button>
        <Button
          size="sm"
          variant="ghost"
          disabled={disabled}
          onClick={() => commit(new Set())}
        >
          전체 해제
        </Button>
      </>
    );
    body = <Chosen items={items} ctx={ctx} />;
  } else if (view === "detail") {
    // 좁은 꼴 상세 — 같은 카드 안에 끝에서 끝(plain)으로 · 뒤로는 헤더 「‹ 조직도」 · 오른쪽 쓸기 · ←
    band = (
      <Button
        size="sm"
        variant="ghost"
        icon={LuChevronLeft}
        onClick={() => setView("tree")}
      >
        조직도
      </Button>
    );
    const p = personOf(value);
    body = p ? detail(p, { variant: "plain" }) : null;
  } else if (found) {
    const n = found.ppl.length + found.depts.length;
    // 범위를 맨 위로(찾는 글은 남김)
    const toAll = () => goTo(start);
    band = (
      <>
        <p className="ds-orgpick__found">
          {scope == null
            ? `검색 결과 ${n}`
            : `${ix.depts.get(scope).name} 안 · 결과 ${n}`}
        </p>
        {scope != null && (
          <Button size="sm" variant="ghost" onClick={toAll}>
            전체에서
          </Button>
        )}
      </>
    );
    body =
      n === 0 ? (
        <div className="ds-orgpick__empty">
          <EmptyState
            kind="no-result"
            size="sm"
            description={false}
            action={
              scope == null
                ? undefined
                : { label: "전체에서 찾기", onClick: toAll }
            }
          />
        </div>
      ) : (
        <>
          {found.depts.slice(0, FIND_MAX).map((d) => (
            <DeptRow
              key={d.id}
              d={d}
              ctx={ctx}
              sub={pathText(ix.parent.get(d.id)) || undefined}
              onOpen={(byKey) => {
                setQ("");
                enter(d.id, byKey);
              }}
            />
          ))}
          {found.ppl.slice(0, FIND_MAX).map((p) => (
            <PersonRow
              key={p.id}
              p={p}
              ctx={ctx}
              sub={[p.description, pathText(p.dept, 2)]
                .filter(Boolean)
                .join(" · ")}
            />
          ))}
        </>
      );
  } else {
    const people = root == null ? [] : (ix.depts.get(root)?.people ?? []);
    const kids = kidsOf(root);
    band = (
      <CardBand
        path={path}
        ctx={ctx}
        rootLabel="조직도"
        onPick={(a, byKey) => {
          setFocus({ to: path[path.indexOf(a) + 1], visible: byKey });
          goTo(a);
        }}
      />
    );
    body =
      people.length + kids.length === 0 ? (
        <div className="ds-orgpick__empty">
          <EmptyState
            size="sm"
            title={ix.hasPeople ? "사람 없음" : "아래 부서 없음"}
            description={false}
          />
        </div>
      ) : (
        <>
          {people.map((p) => (
            <PersonRow key={p.id} p={ix.people.get(p.id)} ctx={ctx} />
          ))}
          {kids.map((d) => (
            <DeptRow
              key={d.id}
              d={d}
              ctx={ctx}
              onOpen={(byKey) => enter(d.id, byKey)}
            />
          ))}
        </>
      );
  }
  // 계층 깊이 — 조직도는 부서 단 · 고른 목록은 맨 깊이 · 찾기는 없음(옅게 바뀜) · 넘김은 ViewSwitch
  const rank =
    view === "chosen"
      ? Infinity
      : view === "detail"
        ? path.length + 1
        : t
          ? null
          : path.length;
  // 상세로 들고 날 때는 화면 넘어감(push — 목록 → 상세) · 그 밖은 계층 이동
  const lastKey = useRef(key);
  const motion =
    key === DETAIL || lastKey.current === DETAIL ? "push" : undefined;
  useEffect(() => {
    lastKey.current = key;
  });
  // 뒤로 쓸기(좁은 꼴 · 오른쪽으로) — 고른 목록이면 조직도로 · 아래 단이면 한 단 위 · 맨 위 · 찾기 결과는 없음 · 앞으로(왼쪽)는 없음
  const back = wide
    ? undefined
    : view === "chosen" || view === "detail"
      ? () => setView("tree")
      : !t && root != null && root !== start
        ? () => up(false)
        : undefined;
  const center = (
    <Pane
      band={band}
      fill={fill}
      vpRef={vp}
      onScroll={onScroll}
      className={cx("ds-orgpick__card--now", view === "detail" && "is-detail")}
    >
      <div
        ref={rowsRef}
        className="ds-orgpick__rows"
        role="group"
        aria-label={label ? undefined : "조직도"}
        aria-labelledby={label ? id : undefined}
        onKeyDown={onKey}
      >
        <ViewSwitch
          value={key}
          depth={rank}
          motion={motion}
          swipe={!wide}
          onPrev={back}
        >
          {body}
        </ViewSwitch>
      </div>
    </Pane>
  );

  // ── 넓은 꼴 — 조직도 칸(Tree 세로선 · 부서만 · 누르면 그 부서 카드로 · 경로 한 줄) · 고른 사람 칸
  const treeItems = useMemo(() => {
    const conv = (d) => ({
      id: d.id,
      label: d.name,
      meta: ix.hasPeople ? ix.heads.get(d.id) : undefined,
      children: d.children?.length ? d.children.map(conv) : undefined,
    });
    return nodes.map(conv);
  }, [nodes, ix]);
  const [open, setOpen] = useState(() => (start == null ? [] : [start]));
  // 지금 부서가 바뀌면(카드에서 들어가기 · 경로) 위 단을 모두 펼쳐 지금 줄이 보이게
  useEffect(() => {
    if (root == null) return;
    const ups = pathOf(ix, root).slice(0, -1);
    setOpen((o) =>
      ups.every((x) => o.includes(x)) ? o : [...new Set([...o, ...ups])],
    );
  }, [root, ix]);
  const chosenItems = one
    ? value != null && ix.people.has(value)
      ? [{ type: "person", id: value }]
      : []
    : items;
  const count = one ? chosenItems.length : picked.size;

  // ── fill — 화면 본문(PageShell)에 바로 두면 카드 아래 끝이 화면 아래 끝(붙은 아래 띠가 있으면 그 위 md)까지 · 문서는 스크롤되지 않음
  // 모달 · 시트 · 드로어 · 팝오버 몸통 안이나 높이를 정한 칸 안은 CSS 가 그 높이를 채움(재지 않음)
  useLayoutEffect(() => {
    const el = box.current;
    const main = el?.parentElement;
    if (!fill || !main?.classList.contains("ds-shell__main")) return undefined;
    const doc = el.ownerDocument;
    const measure = () => {
      const bar = main.parentElement?.querySelector(
        ":scope > .ds-shell__bottom .ds-bottombar",
      );
      const fixed = bar && !bar.classList.contains("is-inline");
      const gap =
        parseFloat(getComputedStyle(el).getPropertyValue("--spacing-md")) || 0;
      // 붙은 아래 띠가 없으면 화면 아래 끝에서 본문 아래 여백 · 본문 뒤 칸(아래 문구 · 줄 안 아래 띠)을 뺀 자리까지 — PageShell 밖 내용은 셈하지 않음
      let after = parseFloat(getComputedStyle(main).paddingBottom) || 0;
      for (let n = main.nextElementSibling; n; n = n.nextElementSibling)
        after += n.getBoundingClientRect().height;
      const end = fixed
        ? bar.getBoundingClientRect().top - gap
        : innerHeight - after;
      const h = Math.max(
        FILL_MIN,
        Math.floor(end - el.getBoundingClientRect().top),
      );
      el.style.setProperty("--_fill-h", `${h}px`);
    };
    measure();
    const ro = new ResizeObserver(measure);
    const head = doc.querySelector(".ds-pagehead, .ds-header");
    if (head) ro.observe(head);
    const bar = doc.querySelector(".ds-shell__bottom");
    if (bar) ro.observe(bar);
    window.addEventListener("resize", measure);
    // 화면 열림 움직임(PageShell) 동안 잰 위치는 옮겨진 자리라 움직임이 끝나면 다시 잼
    doc.addEventListener("animationend", measure, true);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", measure);
      doc.removeEventListener("animationend", measure, true);
      el.style.removeProperty("--_fill-h");
    };
  }, [fill, wide]);

  const strip = !wide && !one && summary;
  return (
    <div
      ref={mergeRefs(ref, box)}
      {...rest}
      className={cx(
        "ds-orgpick",
        wide ? "ds-orgpick--wide" : "ds-orgpick--narrow",
        one && "ds-orgpick--one",
        fill && "is-fill",
        className,
      )}
      style={style}
      // 다른 ViewSwitch(탭 화면 등) 안에 놓이면 조직도 전체가 이 넘김의 쓸기 구역
      data-swipe-area={wide ? undefined : ""}
    >
      {label && (
        <span id={id} className="ds-field__label">
          {label}
        </span>
      )}
      {(searchable || strip) && view !== "detail" && (
        <div className={cx("ds-orgpick__top", !searchable && "is-solo")}>
          {searchable && (
            <TextField
              type="search"
              aria-label="조직도 찾기"
              placeholder="이름 · 부서 · 직위"
              {...searchProps}
              value={q}
              onValueChange={(v) => {
                setQ(v);
                if (v && view === "chosen") setView("tree");
              }}
            />
          )}
          {/* 고른 것 띠 — 비면 접히고 첫 사람을 고르면 펼침(Collapse · 아래 카드가 함께 밀림) · 펼친 뒤로는 띠 · 요약 줄이 같은 높이(띠 한 칸 높이의 숨은 견본)라 목록이 움직이지 않음 */}
          {strip && (
            <Collapse open={items.length > 0}>
              <div className="ds-orgpick__slot">
                <span
                  className="ds-orgpick__pick ds-orgpick__sizer"
                  aria-hidden="true"
                >
                  <span className="ds-orgpick__face">
                    <Avatar name="가" size="lg" />
                  </span>
                  <span className="ds-orgpick__name">가</span>
                </span>
                {items.length === 0 ? null : items.length > STRIP_MAX ? (
                  <SumButton
                    ix={ix}
                    picked={picked}
                    items={items}
                    onOpen={openChosen}
                  />
                ) : (
                  <PickStrip
                    ix={ix}
                    items={items}
                    disabled={disabled}
                    onRemove={(it) =>
                      it.type === "dept" ? removeDept(it.id) : toggleUnit(it.id)
                    }
                  />
                )}
              </div>
            </Collapse>
          )}
        </div>
      )}
      {/* 고른 수 — 화면 읽기에 바뀔 때마다 알림(띠가 접혀 없을 때 · 넓은 꼴에서도) */}
      {!one && (
        <span className="ds-sr" aria-live="polite">
          {picked.size ? `${picked.size}${unit} 선택` : "선택 없음"}
        </span>
      )}
      {wide ? (
        <div className={cx("ds-orgpick__cols", hasDetail && "has-detail")}>
          <Pane
            fill={fill}
            className="ds-orgpick__card--tree"
            band={<h3 className="ds-orgpick__title">조직도</h3>}
          >
            <Tree
              className="ds-orgpick__tree"
              label="조직도"
              items={treeItems}
              value={view === "chosen" ? null : root}
              onChange={goTo}
              expanded={open}
              onExpandedChange={setOpen}
              line="vertical"
              stickyPath={fill}
            />
          </Pane>
          {center}
          {hasDetail ? (
            // 셋째 칸 = 고른 사람의 상세(다른 두 칸과 같은 카드 꼴 — variant card) · 고르기 전은 빈 칸
            <div className="ds-orgpick__detail">
              {personOf(value) ? (
                detail(personOf(value), { variant: "card" })
              ) : (
                <Pane
                  fill={fill}
                  band={<h3 className="ds-orgpick__title">상세</h3>}
                >
                  <div className="ds-orgpick__empty">
                    <EmptyState
                      size="sm"
                      title="사람을 고르세요"
                      description={false}
                    />
                  </div>
                </Pane>
              )}
            </div>
          ) : (
            <Pane
              fill={fill}
              className="ds-orgpick__card--chosen"
              band={
                <>
                  <h3 className="ds-orgpick__title">
                    선택 {count}
                    {unit}
                  </h3>
                  {!one && (
                    <Button
                      size="sm"
                      variant="ghost"
                      disabled={disabled || picked.size === 0}
                      onClick={() => commit(new Set())}
                    >
                      전체 해제
                    </Button>
                  )}
                </>
              }
            >
              {chosenItems.length ? (
                <Chosen items={chosenItems} ctx={ctx} />
              ) : (
                <div className="ds-orgpick__empty">
                  <EmptyState size="sm" title="선택 없음" description={false} />
                </div>
              )}
            </Pane>
          )}
        </div>
      ) : (
        center
      )}
    </div>
  );
}
