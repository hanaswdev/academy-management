import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { api } from "../utils/api";

const MenuContext = createContext(null);

/** 현재 지점에서 접근할 수 있는 메뉴 (/api/menus/me). 지점을 바꾸면 다시 받는다. */
export function MenuProvider({ branchId, children }) {
  const [state, setState] = useState({ status: "loading", menus: [], error: null });
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let alive = true;
    api("/api/menus/me")
      .then(({ data }) => alive && setState({ status: "ready", menus: data, error: null }))
      .catch((err) => alive && setState({ status: "error", menus: [], error: err.message }));
    return () => {
      alive = false;
    };
  }, [branchId, reloadKey]);

  const reloadMenus = useCallback(() => setReloadKey((k) => k + 1), []);

  return <MenuContext.Provider value={{ ...state, reloadMenus }}>{children}</MenuContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export const useMenus = () => useContext(MenuContext);
