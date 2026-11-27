import type { ReactNode } from "react";

/** 폰 헤더 — 왼쪽 칸(메뉴 ≡ · 닫기 ✕ 등 · 없으면 뒤로) · 홈 · 내용이 밑으로 지나갈 때 */
export interface PhoneHead {
  lead?: ReactNode;
  onHome?: () => void;
  atHome?: boolean;
  homeSide?: "end" | "start";
  lift?: "shadow" | "fade" | "none";
}
