import { useEffect, useState } from "react";

/** 화면 키보드 높이 — 보이는 영역(visualViewport)이 줄어든 만큼 · 80 미만은 주소창 · 도구 바 변화라 0 */
export function useKeyboard() {
  const [kb, setKb] = useState(0);
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return undefined;
    let raf = 0;
    const f = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const k = Math.max(
          0,
          Math.round(window.innerHeight - vv.height - vv.offsetTop),
        );
        setKb(k > 80 ? k : 0);
      });
    };
    vv.addEventListener("resize", f);
    vv.addEventListener("scroll", f);
    f();
    return () => {
      cancelAnimationFrame(raf);
      vv.removeEventListener("resize", f);
      vv.removeEventListener("scroll", f);
    };
  }, []);
  return kb;
}

/** 화면 키보드가 덮는 기기(iOS 웹뷰)에서 모달 · 시트를 키보드 위로 — 스크림에 펼쳐 넣는다: <div className={cx('ds-scrim', kb.className)} style={kb.style}> */
export function useKeyboardInset() {
  const kb = useKeyboard();
  return kb ? { className: "is-kb", style: { "--ds-kb": `${kb}px` } } : {};
}
