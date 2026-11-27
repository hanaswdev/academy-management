import { useEffect, useState } from "react";
import { useMedia } from "./useMedia";
import { tokenMs, MOTION_GRACE } from "../utils/motion";

/**
 * 열고 닫는 움직임 — 닫을 때 speed 토큰(--transition-<speed>) 길이 동안 그려 둔 채 closing · 들어온 뒤 entered(들어오는 움직임을 꺼서 폭 경계를 넘어도 다시 돌지 않게) · 동작 줄이기면 바로
 * 길이는 숫자로 두지 않고 계산된 토큰 값에서 읽는다(서비스가 덮은 값을 따름) · 들어옴은 가장 긴 열림(sheet) + 여유
 */
export function usePresence(open, speed = "normal") {
  const reduce = useMedia("(prefers-reduced-motion: reduce)");
  const [phase, setPhase] = useState(open ? "enter" : "out");
  useEffect(() => {
    if (open) {
      setPhase("enter");
      const t = setTimeout(
        () => setPhase("in"),
        reduce ? 0 : tokenMs("sheet") + MOTION_GRACE,
      );
      return () => clearTimeout(t);
    }
    setPhase((p) => (p === "out" ? "out" : "closing"));
    const t = setTimeout(() => setPhase("out"), reduce ? 0 : tokenMs(speed));
    return () => clearTimeout(t);
  }, [open, speed, reduce]);
  // 닫는 첫 렌더부터 closing — phase 가 closing 으로 바뀌는 다음 렌더(그린 뒤)를 기다리면 그 사이 한 프레임은 is-in · is-closing 이 둘 다 없어 들어오는 움직임의 첫 모습이 그려진다
  return {
    mounted: open || phase !== "out",
    closing: !open && phase !== "out",
    entered: open && phase === "in",
  };
}
