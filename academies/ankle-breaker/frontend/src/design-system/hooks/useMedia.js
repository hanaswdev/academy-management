import { createContext, useContext, useEffect, useState } from "react";

export function useMedia(q) {
  const get = () =>
    typeof window !== "undefined" && window.matchMedia(q).matches;
  const [m, setM] = useState(get);
  useEffect(() => {
    const mq = window.matchMedia(q);
    const f = () => setM(mq.matches);
    f();
    mq.addEventListener("change", f);
    return () => mq.removeEventListener("change", f);
  }, [q]);
  return m;
}
/** 폰 모양 강제 — 안의 컴포넌트는 폭과 상관없이 폰 모양(PC 화면 안에 폰 틀을 그릴 때) */
export const ViewportContext = createContext(null);
export const useIsPhone = () => {
  const o = useContext(ViewportContext);
  const m = useMedia("(max-width: 639px)");
  return o ? o === "phone" : m;
};
