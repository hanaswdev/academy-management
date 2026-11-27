// 표 줄 계산 — 순수 함수(다른 모듈을 import 하지 않는다 · check:logic 이 바로 읽는다)

/** 정렬 — 같은 값은 원래 차례(오름 · 내림 모두 · 배열 sort 는 안정) · 숫자는 크기 · 글은 숫자 순서를 따름(「2층」 < 「10층」) */
export function sortRows(rows, sort) {
  if (!sort) return rows;
  const k = sort.key,
    s = sort.dir === "desc" ? -1 : 1,
    text = new Intl.Collator("ko", { numeric: true }).compare; // 비교마다 localeCompare 옵션을 만들지 않게 한 번
  return [...rows].sort((a, b) => {
    const x = a[k],
      y = b[k];
    return (
      s *
      (typeof x === "number" && typeof y === "number"
        ? x - y
        : text(String(x ?? ""), String(y ?? "")))
    );
  });
}

/** 헤더 「전체 선택」 — 켜면 지금 줄을 고른 것에 합치고 끄면 지금 줄만 뺀다(쪽을 나눈 표에서 다른 쪽 고름은 남음) */
export function pickAll(selected, keys, on) {
  const now = new Set(keys);
  return on
    ? [...new Set([...selected, ...keys])]
    : selected.filter((k) => !now.has(k));
}
