import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import { LuCircleCheck, LuCircleX, LuTriangleAlert, LuX } from "react-icons/lu";
import { useKeyboard } from "../../hooks";
import { afterMotion, cx, mergeRefs, toneName } from "../../utils";
import { lockAxis } from "../ViewSwitch/swipeMath";

const ICON = {
  success: LuCircleCheck,
  error: LuCircleX,
  warning: LuTriangleAlert,
  info: null,
};
const Ctx = createContext(() => {});

/** ToastProvider — 서비스에서 한 번. 새 토스트는 이전 것을 바꿔 끼움(stack: replace). — props 는 d.ts */
export function ToastProvider({ duration, children }) {
  const [t, setT] = useState(null),
    kb = useKeyboard();
  const show = useCallback(
    (opt) =>
      setT({
        id: Date.now() + Math.random(),
        tone: "success",
        ...(typeof opt === "string" ? { message: opt } : opt),
      }),
    [],
  );
  return (
    <Ctx.Provider value={show}>
      {children}
      {createPortal(
        <div
          className="ds-toast-layer"
          style={kb ? { "--ds-kb": `${kb}px` } : undefined}
        >
          {t && (
            <ToastItem
              key={t.id}
              {...t}
              duration={t.duration ?? duration}
              onDone={() => setT(null)}
            />
          )}
        </div>,
        document.body,
      )}
    </Ctx.Provider>
  );
}

/** const toast = useToast(); toast({ tone:'success', message:'저장했습니다', action:{ label:'되돌리기', onClick } }) */
export const useToast = () => useContext(Ctx);

/** Toast 한 개 — ToastProvider 없이 직접 그릴 때 — props 는 d.ts */
export function ToastItem({
  tone: toneProp = "success",
  message,
  action,
  duration,
  onDone,
  persist = false,
  className,
  style,
  ref,
  ...rest
}) {
  const [out, setOut] = useState(false);
  // 보이는 시간 — 4초 · 행동이 있으면 10초
  const left = useRef(duration ?? (action ? 10000 : 4000)),
    t0 = useRef(0),
    tm = useRef(undefined),
    x0 = useRef(null),
    y0 = useRef(0),
    axis = useRef(null),
    el = useRef(null),
    done = useRef(onDone);
  done.current = onDone;
  const close = useCallback(() => {
    clearTimeout(tm.current);
    setOut(true);
    afterMotion(el.current, () => done.current?.()); // 빠지는 움직임(transition)이 끝나면
  }, []);
  const run = useCallback(() => {
    if (persist) return;
    t0.current = Date.now();
    tm.current = setTimeout(close, left.current);
  }, [close, persist]);
  useEffect(() => {
    run();
    return () => clearTimeout(tm.current);
  }, [run]);
  // 올리거나 포커스가 들어와 있는 동안은 시간이 멈춤(WCAG 2.2.1)
  const hold = () => {
    clearTimeout(tm.current);
    left.current -= Date.now() - t0.current;
  };
  const go = () => {
    left.current = Math.max(1200, left.current);
    run();
  };
  // 폭을 정수(층 폭과 홀짝을 맞춤)로 올려 층 가운데에 놓인 왼쪽 끝이 정수 px — 글 폭이 소수여도 반 픽셀에 걸려 흐려지지 않게(Safari · 나타남 움직임 층)
  useLayoutEffect(() => {
    const e = el.current,
      layer = e?.parentElement;
    if (!e || !layer) return;
    e.style.width = "";
    const w = Math.ceil(e.getBoundingClientRect().width),
      lw = Math.round(layer.getBoundingClientRect().width);
    if (w >= lw) return;
    e.style.width = `${w + ((lw - w) % 2)}px`;
  }, [message, action]);
  const tone = toneName(toneProp);
  const Icon = ICON[tone];
  return (
    <div
      {...rest}
      ref={mergeRefs(ref, el)}
      className={cx(
        "ds-toast",
        !Icon && "is-plain",
        out && "is-out",
        className,
      )}
      style={style}
      data-tone={tone}
      role={tone === "error" ? "alert" : "status"}
      onMouseEnter={hold}
      onMouseLeave={go}
      onFocus={hold}
      onBlur={go}
      onPointerDown={(e) => {
        if (e.target.closest("button")) return;
        x0.current = e.clientX;
        y0.current = e.clientY;
        axis.current = null;
        e.currentTarget.setPointerCapture(e.pointerId);
      }}
      onPointerMove={(e) => {
        if (x0.current == null) return;
        const dx = e.clientX - x0.current,
          node = e.currentTarget;
        // 방향 잠금 — 처음 6px 로 가로 · 세로를 정하고 세로면 놓아 줌(시트 · 보기 넘김과 같은 판정)
        if (!axis.current) axis.current = lockAxis(dx, e.clientY - y0.current);
        if (axis.current !== "x") {
          if (axis.current === "y") x0.current = null;
          return;
        }
        node.style.transform = `translateX(${dx}px)`;
        node.style.opacity = String(1 - Math.min(0.8, Math.abs(dx) / 200));
      }}
      onPointerUp={(e) => {
        if (x0.current == null) return;
        const dx = e.clientX - x0.current;
        x0.current = null;
        if (axis.current === "x" && Math.abs(dx) > 60) close();
        else {
          e.currentTarget.style.transform = "";
          e.currentTarget.style.opacity = "";
        }
      }}
    >
      {Icon && <Icon className="ds-toast__icon" size={18} aria-hidden="true" />}
      <span className="ds-toast__msg">{message}</span>
      <span className="ds-toast__acts">
        {action && (
          <button
            type="button"
            className="ds-toast__action"
            onClick={() => {
              action.onClick?.();
              close();
            }}
          >
            {action.label}
          </button>
        )}
        <button
          type="button"
          className="ds-toast__close"
          aria-label="닫기"
          onClick={close}
        >
          <LuX size={16} />
        </button>
      </span>
    </div>
  );
}
