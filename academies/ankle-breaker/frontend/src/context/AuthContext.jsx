import { useCallback, useEffect, useMemo, useState } from "react";
import { api, branchStore, tokenStore, UNAUTHORIZED_EVENT } from "../utils/api";
import { AuthContext } from "./authContext";

export function AuthProvider({ children }) {
  const [status, setStatus] = useState(() => (tokenStore.hasSession() ? "loading" : "guest"));
  const [session, setSession] = useState(null);

  const applySession = useCallback((data) => {
    branchStore.set(data.current_branch_id);
    setSession({
      user: data.user,
      academy: data.academy,
      branches: data.branches,
      currentBranchId: data.current_branch_id,
    });
    setStatus("authenticated");
  }, []);

  const resetSession = useCallback(() => {
    tokenStore.clear();
    setSession(null);
    setStatus("guest");
  }, []);

  const reloadSession = useCallback(
    () =>
      api("/api/auth/me")
        .then(({ data }) => applySession(data))
        .catch(resetSession),
    [applySession, resetSession],
  );

  useEffect(() => {
    if (tokenStore.hasSession()) {
      api("/api/auth/me")
        .then(({ data }) => applySession(data))
        .catch(resetSession);
    }
    window.addEventListener(UNAUTHORIZED_EVENT, resetSession);
    return () => window.removeEventListener(UNAUTHORIZED_EVENT, resetSession);
  }, [applySession, resetSession]);

  const login = useCallback(
    async (email, password) => {
      tokenStore.clear();
      const { data } = await api("/api/auth/login", { method: "POST", body: { email, password } });
      tokenStore.save(data);
      applySession(data);
    },
    [applySession],
  );

  const logout = useCallback(async () => {
    try {
      await api("/api/auth/logout", { method: "POST", body: { refresh_token: tokenStore.getRefresh() } });
    } catch {
      // 서버 오류와 관계없이 로컬 세션은 정리한다.
    }
    resetSession();
  }, [resetSession]);

  const switchBranch = useCallback(
    async (branchId) => {
      branchStore.set(branchId);
      await reloadSession();
    },
    [reloadSession],
  );

  const value = useMemo(
    () => ({ status, session, login, logout, switchBranch, refreshSession: reloadSession }),
    [status, session, login, logout, switchBranch, reloadSession],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
