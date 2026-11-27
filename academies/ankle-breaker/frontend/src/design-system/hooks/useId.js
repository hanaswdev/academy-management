import { useId as useReactId } from "react";

/** 접근성 id — React useId 에 접두어 */
export const useId = (p = "ds") => `${p}${useReactId().replace(/:/g, "")}`;
