/* 조직도 자료 훑기 — 부서마다 고르는 단위(끝 줄) · 사람 수 · 부모 · 이름 찾기 · 고른 것 요약 · 꼴 정하기 */

/** 넓은 꼴(세 칸 · 같은 폭)이 들어가는 놓인 칸 폭 — wide 는 칸을 줄인 최소(칸 240 × 3 + 사이 16 × 2) ·
 *  auto 는 칸을 줄이지 않는 폭(칸 320 × 3 + 사이 16 × 2 — 큰 모달 권장 폭 1032 의 몸통) */
export const WIDE_MIN = 752;
export const AUTO_MIN = 992;

/** 꼴 — wide(기본): 폰이 아니고 놓인 칸이 WIDE_MIN 이상이면 세 칸 · auto: 놓인 칸이 AUTO_MIN 이상이면 세 칸 · narrow: 늘 좁은 꼴. 폭은 화면이 아니라 놓인 칸 */
export function layoutOf(layout = "wide", phone = false, width = 0) {
  if (layout === "narrow") return "narrow";
  if (layout === "auto") return width >= AUTO_MIN ? "wide" : "narrow";
  return !phone && width >= WIDE_MIN ? "wide" : "narrow";
}

/** 트리 한 번 훑기 — units 부서 아래 고르는 단위(끝 줄: 고를 수 있는 사람 · 사람도 아래 부서도 없는 끝 부서) · heads 부서 아래 사람 수(고를 수 없는 사람 포함) · total 맨 위 부서들의 사람 수 합 */
export function indexOf(nodes) {
  const units = new Map(),
    heads = new Map(),
    parent = new Map(),
    depts = new Map(),
    people = new Map();
  let hasPeople = false;
  const walk = (d, up) => {
    depts.set(d.id, d);
    parent.set(d.id, up);
    const own = [];
    let n = 0;
    for (const p of d.people ?? []) {
      hasPeople = true;
      people.set(p.id, { ...p, dept: d.id });
      n++;
      if (!p.disabled) own.push(p.id);
    }
    for (const c of d.children ?? []) {
      own.push(...walk(c, d.id));
      n += heads.get(c.id);
    }
    // 끝 부서(사람도 아래 부서도 없음)는 부서 자체가 단위 — 고를 수 없는 사람만 있는 부서는 단위 없음
    if (!d.people?.length && !d.children?.length) own.push(d.id);
    units.set(d.id, own);
    heads.set(d.id, n);
    return own;
  };
  nodes.forEach((d) => walk(d, null));
  const total = nodes.reduce((n, d) => n + heads.get(d.id), 0);
  return { units, heads, parent, depts, people, hasPeople, total };
}

/** 맨 위부터 그 부서까지 부서 id */
export function pathOf(ix, id) {
  const out = [];
  for (let c = id; c != null; c = ix.parent.get(c)) out.unshift(c);
  return out;
}

/**
 * 고른 것 요약 — 위에서부터 내려가며 고를 단위가 모두 골라진 부서는 묶음 한 칸 · 나머지는 사람(또는 끝 부서) 한 칸씩.
 * hold 에 든 부서는 일부만 골라져도 묶음으로 둔다(고른 목록을 연 동안 — 일부를 빼도 묶음이 흩어지지 않게)
 * @returns {{ type: "dept" | "person", id: string, n?: number, total?: number }[]}
 */
export function summarize(ix, nodes, picked, hold) {
  const out = [];
  const walk = (d) => {
    const u = ix.units.get(d.id);
    const n = u.filter((x) => picked.has(x)).length;
    if (!n) return;
    if (n === u.length || hold?.has(d.id)) {
      out.push({ type: "dept", id: d.id, n, total: u.length });
      return;
    }
    for (const p of d.people ?? [])
      if (picked.has(p.id)) out.push({ type: "person", id: p.id });
    (d.children ?? []).forEach(walk);
  };
  nodes.forEach(walk);
  return out;
}

/**
 * 찾기 — scope(부서 id · 없으면 전체) 아래에서 찾은 줄. 차례는 부서 줄(이름 맞음) → 사람(이름 · 직위 맞음) → 사람(소속 조직 이름만 맞음).
 * 소속 조직은 scope(없으면 시작 부서) 아래부터 그 사람 부서까지의 부서 — scope 와 그 위 부서 이름은 범위 안 모두에 맞으므로 보지 않는다.
 * t 는 소문자로 다듬은 찾는 글 · start 는 시작 부서(맨 위 부서가 하나일 때 그 부서 — 부서 줄 · 소속에서 뺌)
 * @returns {{ depts: object[], ppl: object[] }}
 */
export function findIn(ix, t, scope, start) {
  const top = scope ?? start;
  const has = (s) => (s ?? "").toLowerCase().includes(t);
  // 부서 id → 범위 안이면 top 아래 경로(top 은 뺌) · 범위 밖이면 null
  const below = (d) => {
    const p = pathOf(ix, d);
    if (top == null) return p;
    const i = p.indexOf(top);
    return i < 0 ? null : p.slice(i + 1);
  };
  const depts = [];
  for (const d of ix.depts.values())
    if (d.id !== start && d.id !== scope && has(d.name) && below(d.id))
      depts.push(d);
  const byName = [],
    byOrg = [];
  for (const p of ix.people.values()) {
    const up = below(p.dept);
    if (!up) continue;
    if (has(p.name) || has(p.description)) byName.push(p);
    else if (up.some((x) => has(ix.depts.get(x).name))) byOrg.push(p);
  }
  return { depts, ppl: [...byName, ...byOrg] };
}

/** 고른 값이 같은지 — 여럿은 차례와 관계없이 같은 id 모음 · 한 사람은 같은 id(없음 = null) */
export function sameValue(a, b) {
  if (!Array.isArray(a) || !Array.isArray(b))
    return (a ?? null) === (b ?? null);
  if (a.length !== b.length) return false;
  const s = new Set(a);
  return b.every((x) => s.has(x));
}
