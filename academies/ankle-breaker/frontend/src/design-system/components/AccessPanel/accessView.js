/* 권한 패널 보기 — 찾기 · 거르기 · 수. 이 파일은 다른 모듈을 import 하지 않는다(check-logic 이 node 로 바로 읽는다) */

/**
 * items 에서 보일 줄과 수 — t 는 소문자로 다듬은 찾는 글(이름 · 부제에서 찾음) · filter 는 all · on · off.
 * 수(전체 · 허용 · 미허용)는 찾기 · 거르기와 관계없이 items 전체의 수다.
 * @returns {{ rows: object[], all: number, on: number, off: number }}
 */
export function accessView(items, picked, t, filter) {
  const on = items.filter((it) => picked.has(it.id)).length;
  const has = (s) => typeof s === "string" && s.toLowerCase().includes(t);
  const rows = items.filter(
    (it) =>
      (filter === "all" || picked.has(it.id) === (filter === "on")) &&
      (!t || has(it.label) || has(it.description)),
  );
  return { rows, all: items.length, on, off: items.length - on };
}

/** 줄 하나를 켜고 끈 값 — 켜면 끝에 더하고 끄면 뺀다(차례 유지) */
export function toggleIn(value, id) {
  return value.includes(id) ? value.filter((x) => x !== id) : [...value, id];
}
