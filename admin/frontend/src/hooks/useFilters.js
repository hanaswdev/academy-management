import { useCallback, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";

/**
 * Filter state backed by the URL query string (sync=true) or local state.
 * Values equal to their default are removed from the URL.
 */
export default function useFilters(defaults, sync = true) {
  const [params, setParams] = useSearchParams();
  const [local, setLocal] = useState(defaults);
  const keys = Object.keys(defaults).join(",");

  const values = useMemo(
    () => (sync ? Object.fromEntries(Object.entries(defaults).map(([k, d]) => [k, params.get(k) ?? d])) : local),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [sync, params, local, keys],
  );

  const update = useCallback(
    (patch) => {
      if (!sync) return setLocal((l) => ({ ...l, ...patch }));
      setParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          Object.entries(patch).forEach(([k, v]) => (v === "" || v === null || v === defaults[k] ? next.delete(k) : next.set(k, v)));
          return next;
        },
        { replace: true },
      );
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [sync, setParams, keys],
  );

  return [values, update];
}
