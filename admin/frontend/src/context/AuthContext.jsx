import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { api, isSessionLost, refreshSession, setAccessToken, setAuthLostHandler } from "../services/api";
import { AuthContext } from "./authContext";

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  // loading | authed | anon | error (session check failed for a temporary reason; can retry)
  const [status, setStatus] = useState("loading");

  const clear = useCallback(() => {
    setAccessToken(null);
    setUser(null);
    setStatus("anon");
  }, []);

  useEffect(() => {
    setAuthLostHandler(() => {
      setStatus((prev) => {
        if (prev === "authed") toast.error("세션이 만료되었습니다. 다시 로그인하세요.");
        return "anon";
      });
      setAccessToken(null);
      setUser(null);
    });
    return () => setAuthLostHandler(null);
  }, []);

  /** Restore the session from the refresh cookie. Only a 401 means "logged out". */
  const checkSession = useCallback(
    () =>
      refreshSession()
        .then((data) => {
          setUser(data.user);
          setStatus("authed");
        })
        .catch((err) => (isSessionLost(err) ? clear() : setStatus("error"))),
    [clear],
  );

  useEffect(() => {
    checkSession(); // status starts as "loading"
  }, [checkSession]);

  const restore = useCallback(() => {
    setStatus("loading");
    checkSession();
  }, [checkSession]);

  const applySession = useCallback((data) => {
    setAccessToken(data.access_token);
    setUser(data.user);
    setStatus("authed");
  }, []);

  const login = useCallback(
    async (email, password) => {
      const { data } = await api.post("/auth/login", { email, password }, { auth: false });
      applySession(data);
      return data.user;
    },
    [applySession],
  );

  /**
   * The server must revoke the tokens and delete the refresh cookie. If it can't be reached, keep the
   * session (otherwise a reload would silently log back in) and ask the user to try again.
   */
  const logout = useCallback(async () => {
    try {
      await api.post("/auth/logout");
    } catch (err) {
      if (!isSessionLost(err)) {
        toast.error("로그아웃하지 못했습니다. 네트워크를 확인하고 다시 시도하세요.");
        return false;
      }
    }
    clear();
    return true;
  }, [clear]);

  const value = useMemo(
    () => ({ user, status, login, logout, applySession, restore }),
    [user, status, login, logout, applySession, restore],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
