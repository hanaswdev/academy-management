import { createContext, useContext } from "react";

/** 입력 필드 기본 면 꼴 — 감싸는 컴포넌트(FilterBar)이 안의 칸에 내려 준다 · 칸이 variant 를 직접 받으면 그것이 이김 */
export const FieldVariantContext = createContext(undefined);
// 훅은 늘 부른다(variant 를 줬다 안 줬다 해도 훅 차례가 같게)
export const useFieldVariant = (own, fallback = "outline") => {
  const ctx = useContext(FieldVariantContext);
  return own ?? ctx ?? fallback;
};
