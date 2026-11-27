import { useEffect, useState } from "react";

/** 스크롤이 시작되면 true — Header 의 선 · 그림자 */
export function useScrolled(target, on = true) {
  const [s, setS] = useState(false);
  useEffect(() => {
    if (!on) {
      setS(false);
      return;
    }
    const el = target?.current ?? window;
    const get = () => (el === window ? window.scrollY : el.scrollTop);
    const f = () => setS(get() > 2);
    f();
    el.addEventListener("scroll", f, { passive: true });
    return () => el.removeEventListener("scroll", f);
  }, [target, on]);
  return s;
}
