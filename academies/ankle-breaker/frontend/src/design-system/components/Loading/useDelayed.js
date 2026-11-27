import { useEffect, useState } from "react";

/** 짧게 끝나면 안 보이게 — delay(300ms) 뒤에만 true */
export function useDelayed(on, delay = 300) {
  const [v, setV] = useState(false);
  useEffect(() => {
    if (!on) {
      setV(false);
      return;
    }
    const t = setTimeout(() => setV(true), delay);
    return () => clearTimeout(t);
  }, [on, delay]);
  return v;
}
