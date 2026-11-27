import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { toast } from "sonner";

/**
 * Load data with `fetcher()` whenever `deps` change (compared by JSON value).
 * Previous data stays visible while reloading. Returns { data, meta, loading, error, reload, setData }.
 */
export default function useApi(fetcher, deps) {
  const key = JSON.stringify(deps);
  const [nonce, setNonce] = useState(0);
  const requestKey = `${key}#${nonce}`;
  const [state, setState] = useState({ key: null, data: null, meta: null, error: null });
  const fetcherRef = useRef(fetcher);
  useLayoutEffect(() => {
    fetcherRef.current = fetcher;
  });

  useEffect(() => {
    let cancelled = false;
    fetcherRef
      .current()
      .then((body) => {
        if (!cancelled) setState({ key: requestKey, data: body.data, meta: body.meta ?? null, error: null });
      })
      .catch((error) => {
        if (cancelled) return;
        setState((s) => ({ ...s, key: requestKey, error }));
        if (error.status !== 401) toast.error(error.message);
      });
    return () => {
      cancelled = true;
    };
  }, [requestKey]);

  const reload = useCallback(() => setNonce((n) => n + 1), []);
  const setData = useCallback((updater) => {
    setState((s) => ({ ...s, data: typeof updater === "function" ? updater(s.data) : updater }));
  }, []);

  return { data: state.data, meta: state.meta, error: state.error, loading: state.key !== requestKey, reload, setData };
}
