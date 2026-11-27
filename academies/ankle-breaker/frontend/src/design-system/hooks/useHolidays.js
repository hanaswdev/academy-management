import { useEffect, useMemo, useRef, useState } from "react";

/** useHolidays — 서버의 /api/holidays?year=YYYY 를 해마다 한 번 불러 DatePicker holidays · onViewChange 로 넘김(응답 { holidays: [{ date, name }] }) */
export function useHolidays(endpoint = "/api/holidays") {
  const [byYear, setByYear] = useState({});
  const [status, setStatus] = useState("idle");
  const [error, setError] = useState();
  const asked = useRef(new Set());
  const load = (year) => {
    if (asked.current.has(year)) return;
    asked.current.add(year);
    setStatus("loading");
    fetch(`${endpoint}?year=${year}`)
      .then(async (r) => {
        const j = await r.json().catch(() => ({ error: `HTTP ${r.status}` }));
        if (!r.ok) throw new Error(j.error || `HTTP ${r.status}`);
        return j;
      })
      .then((j) => {
        setByYear((o) => ({ ...o, [year]: j.holidays ?? [] }));
        setStatus("ok");
        setError(undefined);
      })
      .catch((e) => {
        asked.current.delete(year);
        setStatus("error");
        setError(e.message);
      });
  };
  useEffect(() => {
    load(new Date().getFullYear());
  }, [endpoint]); // eslint-disable-line react-hooks/exhaustive-deps
  const holidays = useMemo(() => Object.values(byYear).flat(), [byYear]);
  return {
    holidays,
    onViewChange: (y) => load(y),
    status,
    error,
    years: Object.keys(byYear).map(Number),
  };
}
