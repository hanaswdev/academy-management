import { useEffect, useRef } from "react";
import { authenticatedFetch } from "../utils/api";

/**
 * 화면 이동 기록 (admin 메뉴 접속 로그). 화면을 떠날 때 머문 시간(초)과 함께 서버로 보낸다.
 * 탭을 닫거나 다른 앱으로 가면(pagehide · hidden) 그때까지를 보내고, 돌아오면 다시 잰다.
 * 기록이 실패해도 화면에는 아무 영향이 없다.
 */
const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

function send(path, startedAt) {
  const duration_sec = Math.round((Date.now() - startedAt) / 1000);
  authenticatedFetch("/api/logs/menu", {
    method: "POST",
    keepalive: true,
    body: JSON.stringify({ menu_path: BASE + path, duration_sec }),
  }).catch(() => {});
}

export function useMenuLog(pathname) {
  const current = useRef(null);

  useEffect(() => {
    current.current = { path: pathname, startedAt: Date.now() };
    return () => {
      const c = current.current;
      current.current = null;
      if (c) send(c.path, c.startedAt);
    };
  }, [pathname]);

  useEffect(() => {
    const leave = () => {
      const c = current.current;
      if (!c) return;
      current.current = null;
      send(c.path, c.startedAt);
    };
    const onVisibility = () => {
      if (document.visibilityState === "hidden") leave();
      else if (!current.current) current.current = { path: window.location.pathname.slice(BASE.length) || "/", startedAt: Date.now() };
    };
    window.addEventListener("pagehide", leave);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.removeEventListener("pagehide", leave);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);
}
