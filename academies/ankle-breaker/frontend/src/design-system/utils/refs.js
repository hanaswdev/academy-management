/** ref 하나에 요소를 — 함수 ref · 객체 ref 둘 다 */
export const setRef = (r, el) => {
  if (typeof r === "function") r(el);
  else if (r) r.current = el;
};

/** 받은 ref 와 컴포넌트 안 ref 를 한 요소에 */
export const mergeRefs =
  (...refs) =>
  (el) => {
    for (const r of refs) setRef(r, el);
  };
