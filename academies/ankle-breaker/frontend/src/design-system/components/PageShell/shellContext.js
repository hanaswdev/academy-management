import { createContext, useContext } from "react";

/** PageShell 문맥 — 안의 AppHeader · PageHeader · TabBar 가 스크롤 기준(scrollRef)을 따로 받지 않으면 이 값을 쓴다 */
export const ShellContext = createContext({});
export const useShell = () => useContext(ShellContext);
