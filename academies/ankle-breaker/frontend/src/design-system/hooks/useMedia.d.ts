import type { Context } from "react";

export declare function useMedia(q: string): boolean;

/**
 * 폰 모양 강제 — PC 화면 안에 폰 틀을 그릴 때만 씀.
 * <ViewportContext.Provider value="phone"> 안의 컴포넌트는 폭과 상관없이 폰 모양.
 */
export declare const ViewportContext: Context<"phone" | null>;

export declare const useIsPhone: () => boolean;
