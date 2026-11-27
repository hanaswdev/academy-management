import { useRef } from "react";
import { LuCircleAlert } from "react-icons/lu";
import { useEscape, useFocusTrap, scrimPress } from "../../hooks";
import { Button } from "../Button/Button";

/** 작성 중 닫기 확인 — 「계속 작성」이 왼쪽 */
export function DirtyGuard({ onStay, onLeave }) {
  const ref = useRef(null);
  useFocusTrap(ref, true);
  useEscape(true, onStay);
  return (
    <div
      className="ds-scrim ds-scrim--top ds-scrim--center"
      {...scrimPress(onStay)}
    >
      <div
        ref={ref}
        className="ds-modal ds-modal--sm ds-modal--m-dialog"
        role="alertdialog"
        aria-modal="true"
        aria-label="작성 중인 내용이 있습니다"
      >
        <div className="ds-modal__head">
          <h2 className="ds-modal__title">
            <LuCircleAlert
              className="ds-modal__icon is-danger"
              size={20}
              aria-hidden="true"
            />
            <span>작성 중인 내용이 있습니다</span>
          </h2>
        </div>
        <div className="ds-modal__body">
          <p className="ds-modal__desc">나가면 입력한 내용은 저장되지 않음</p>
        </div>
        <div className="ds-modal__foot">
          <Button variant="outline" size="lg" onClick={onStay}>
            계속 작성
          </Button>
          <Button variant="danger-solid" size="lg" onClick={onLeave}>
            나가기
          </Button>
        </div>
      </div>
    </div>
  );
}
