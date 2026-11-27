import { useEffect, useState } from "react";
import { api } from "../utils/api";

/** GET url → { data, error, loading, reload }. url이 null이면 부르지 않는다. */
export function useApiData(url) {
  const [state, setState] = useState({ data: null, error: null, loading: Boolean(url) });
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (!url) return undefined;
    let alive = true;
    api(url)
      .then(({ data }) => alive && setState({ data, error: null, loading: false }))
      .catch((err) => alive && setState((s) => ({ ...s, error: err.message, loading: false })));
    return () => {
      alive = false;
    };
  }, [url, reloadKey]);

  return { ...state, reload: () => setReloadKey((k) => k + 1) };
}
