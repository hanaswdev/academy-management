// 크기 열기 — width · height · maxHeight 를 컴포넌트 CSS 변수(--ds-w · --ds-h · --ds-mh)와 표시 클래스로 바꾼다
// inline 크기 대신 변수로 넘겨 폰 규칙(화면 폭 맞춤)이 이기게 한다 · 숫자는 px · 글은 CSS 길이 그대로

const len = (v) => (typeof v === "number" ? `${v}px` : v);

/** { width, height, maxHeight } → { className: "is-w is-h is-mh"(준 것만), style: { --ds-w … } } */
export function boxSize({ width, height, maxHeight } = {}) {
  const style = {},
    cls = [];
  if (width != null && width !== "") {
    style["--ds-w"] = len(width);
    cls.push("is-w");
  }
  if (height != null && height !== "") {
    style["--ds-h"] = len(height);
    cls.push("is-h");
  }
  if (maxHeight != null && maxHeight !== "") {
    style["--ds-mh"] = len(maxHeight);
    cls.push("is-mh");
  }
  return { className: cls.join(" ") || undefined, style };
}
