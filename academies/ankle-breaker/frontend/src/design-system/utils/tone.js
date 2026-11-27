/** Tone 이름 — 비었으면 fallback */
export const toneName = (t, fallback) => t || fallback;

/** 값 → tone — 서비스가 한 번 만든 표(Record<string, Tone>)로 값의 색을 정한다 · 표에 없는 값은 fallback(gray). Tag · Status 의 tone 에 넣는다 */
export const statusTone = (map, value, fallback = "gray") =>
  map?.[String(value)] ?? fallback;
