import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { createRoot } from "react-dom/client";
import { LuInfo, LuTriangleAlert, LuX } from "react-icons/lu";
import {
  ariaShortcut,
  useEscape,
  useFocusTrap,
  useShortcut,
  useId,
  useKeyboardInset,
  usePresence,
  useScrollFocus,
  useScrollLock,
  scrimPress,
} from "../../hooks";
import { MOTION_GRACE, boxSize, cx, mergeRefs, tokenMs } from "../../utils";
import { Button } from "../Button/Button";
import { DirtyGuard } from "./DirtyGuard";
import { ScrollArea } from "../ScrollArea";

/** Modal — 가운데 모달. 폰(639px 이하)은 폭 280 · 가운데 정렬(OS 경고창) · 화면 키보드가 덮으면 그 위로. — props 는 d.ts */
export function Modal({
  className,
  style,
  open,
  onClose,
  title,
  description,
  children,
  size = "sm",
  actions = 2,
  onConfirm,
  confirmTone = "primary",
  icon = false,
  dirty = false,
  shortcut = true,
  confirmProps,
  cancelProps,
  width,
  height,
  maxHeight,
  note,
  grouped,
  trail,
  ref: refProp,
  ...rest
}) {
  // size 없이 width · height 로 연 창 — 폰에서 경고창(sm 280) 꼴이 아니라 화면 폭 꼴(size 를 직접 줬는지는 받은 props 로 본다)
  const free =
    arguments[0]?.size === undefined && (width != null || height != null);
  const body = useRef(null);
  const ref = useRef(null),
    id = useId("modal"),
    kb = useKeyboardInset();
  const [guard, setGuard] = useState(false);
  const pres = usePresence(open, "normal");
  useScrollLock(open);
  useFocusTrap(ref, open && !guard, {
    initial: "input,textarea,[data-autofocus]",
  });
  const tryClose = (why) => {
    if (!open) return;
    if (dirty && why !== "confirm") {
      setGuard(true);
      return;
    }
    onClose?.(why);
  };
  useEffect(() => {
    if (!open) setGuard(false);
  }, [open]);
  const isTop = useEscape(open && !guard, () => tryClose("esc"));
  // 확인 · 취소 버튼 설정 — Button props(글은 children)
  const okOff = !!confirmProps?.disabled;
  const doConfirm = () => {
    onConfirm?.();
    onClose?.("confirm");
  };
  // 확인 — mod+Enter(입력 필드 안에서도 받음 · 맨 위 창일 때만)
  useShortcut("mod+Enter", doConfirm, {
    enabled: open && !guard && shortcut && !okOff,
    input: "accept",
    when: isTop,
  });
  const box = boxSize({ width, height, maxHeight });
  // 넘치는 본문은 키보드로 스크롤할 수 있게 탭 차례에(이름은 모달 제목)
  useScrollFocus(body, open && pres.mounted, `${id}-t`);
  if (!pres.mounted) return null;
  const danger = confirmTone === "error";
  const Ic = danger ? LuTriangleAlert : LuInfo;
  const motion = [pres.closing && "is-closing", pres.entered && "is-in"];
  const confirm = (
    <Button
      key="ok"
      variant={danger ? "danger-solid" : "primary"}
      size="lg"
      aria-keyshortcuts={shortcut ? ariaShortcut("mod+Enter") : undefined}
      {...confirmProps}
      disabled={okOff}
      onClick={doConfirm}
    >
      {confirmProps?.children ?? "확인"}
    </Button>
  );
  // 닫기(×) — 내용 창(md · lg · xl · 폭을 정한 창) · 확인 모달(sm)은 버튼 둘로 닫음
  const x = (size !== "sm" || free) && (
    <button
      type="button"
      className="ds-ib ds-ib--md ds-modal__x"
      aria-label="닫기"
      onClick={() => tryClose("x")}
    >
      <LuX size={20} />
    </button>
  );
  const cancel = actions === 2 && (
    <Button
      key="no"
      variant="outline"
      size="lg"
      {...cancelProps}
      onClick={() => tryClose("cancel")}
    >
      {cancelProps?.children ?? "취소"}
    </Button>
  );
  return createPortal(
    <div
      className={cx("ds-scrim", "ds-scrim--center", kb.className, ...motion)}
      style={kb.style}
      {...scrimPress(() => tryClose("scrim"))}
    >
      <div
        {...rest}
        ref={mergeRefs(refProp, ref)}
        className={cx(
          "ds-modal",
          `ds-modal--${size}`,
          actions === 1 && "ds-modal--one",
          "ds-modal--m-dialog",
          box.className,
          free && "is-free",
          ...motion,
          className,
        )}
        style={{ ...box.style, ...style }}
        data-grouped={grouped == null ? undefined : String(grouped)}
        role="dialog"
        aria-modal="true"
        aria-labelledby={`${id}-t`}
        aria-describedby={description ? `${id}-d` : undefined}
      >
        <div className="ds-modal__head">
          {/* 아이콘 + 제목 글이 한 묶음(제목 안) — 폰 가운데 모달에서 묶음째 가운데 */}
          <h2 id={`${id}-t`} className="ds-modal__title">
            {icon && (
              <Ic
                className={cx("ds-modal__icon", danger && "is-danger")}
                size={20}
                aria-hidden="true"
              />
            )}
            <span>{title}</span>
          </h2>
          {/* 제목 줄 오른쪽 칸(trail) — × 앞 · 함께 오른쪽 끝 · 주지 않으면 × 만 */}
          {trail ? (
            <div className="ds-modal__end">
              {trail}
              {x}
            </div>
          ) : (
            x
          )}
        </div>
        {(description || children) && (
          <ScrollArea
            className="ds-modal__scroll"
            viewportRef={body}
            viewportClassName="ds-modal__body"
          >
            {description && (
              <p id={`${id}-d`} className="ds-modal__desc">
                {description}
              </p>
            )}
            {children}
          </ScrollArea>
        )}
        <div className="ds-modal__foot">
          {note != null && note !== false && (
            <span className="ds-modal__note">{note}</span>
          )}
          {cancel}
          {confirm}
        </div>
      </div>
      {guard && (
        <DirtyGuard
          onStay={() => setGuard(false)}
          onLeave={() => {
            setGuard(false);
            onClose?.("discard");
          }}
        />
      )}
    </div>,
    document.body,
  );
}

// 설명 글의 줄바꿈(\n)을 줄로 — 함수로 여는 창만(선언형 Modal 의 글은 그대로)
const lines = (d) =>
  typeof d === "string" && d.includes("\n")
    ? d.split("\n").flatMap((l, i) => (i ? [<br key={i} />, l] : [l]))
    : d;

/** 함수로 여는 창 — 부를 때마다 새 뿌리에 Modal 을 그리고 닫는 움직임 뒤 걷는다 · 확인이면 true · 그 밖(취소 · 바깥 누름 · Esc · 닫기) false */
function openDialog({ description, onConfirm, ...options }, actions) {
  if (typeof document === "undefined") return Promise.resolve(false);
  return new Promise((resolve) => {
    const host = document.body.appendChild(document.createElement("div"));
    const root = createRoot(host);
    let ok = false;
    let done = false;
    const draw = (open) =>
      root.render(
        <Modal
          {...options}
          description={lines(description)}
          actions={actions}
          open={open}
          onConfirm={() => {
            ok = true;
            onConfirm?.();
          }}
          onClose={finish}
        />,
      );
    function finish() {
      if (done) return;
      done = true;
      resolve(ok);
      draw(false);
      setTimeout(
        () => {
          root.unmount();
          host.remove();
        },
        tokenMs("normal") + MOTION_GRACE,
      );
    }
    draw(true);
  });
}

/** 확인 모달(취소 · 확인) — 설정은 Modal props · 돌려받는 값: 확인 true · 그 밖 false */
Modal.confirm = (options) => openDialog(options, 2);
/** 알림 창(확인 하나) — 닫히면 끝남 */
Modal.alert = (options) => openDialog(options, 1).then(() => undefined);
