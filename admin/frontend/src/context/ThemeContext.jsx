import { useCallback, useEffect, useMemo, useState } from "react";
import { ThemeContext } from "./themeContext";

const media = () => window.matchMedia("(prefers-color-scheme: dark)");

function readStored() {
  try {
    return localStorage.getItem("theme") || "system";
  } catch {
    return "system";
  }
}

function apply(pref) {
  const dark = pref === "dark" || (pref === "system" && media().matches);
  document.documentElement.setAttribute("data-theme", dark ? "dark" : "light");
}

/**
 * Single source of truth for the theme preference: "light" | "dark" | "system" (localStorage.theme).
 * Header (picker) and the Toaster read the same state, and only the "system" choice follows the OS.
 */
export function ThemeProvider({ children }) {
  const [theme, setThemeState] = useState(readStored);

  useEffect(() => {
    apply(theme);
    if (theme !== "system") return;
    const mq = media();
    const onChange = () => apply("system");
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, [theme]);

  const setTheme = useCallback((next) => {
    try {
      localStorage.setItem("theme", next);
    } catch {
      // storage blocked: keep the choice for this session only
    }
    setThemeState(next);
  }, []);

  const value = useMemo(() => [theme, setTheme], [theme, setTheme]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}
