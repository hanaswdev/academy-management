import { ariaShortcut } from "../../hooks";
import { cx } from "../../utils";
import { Button } from "../Button/Button";
import { TimeWheel } from "./TimeWheel";
import { TimeNote, useTimeNote } from "./TimeNote";

/**
 * 시각 패널 — 휠 하나가 고른 값을 보임(두 번 보이지 않게 · 가운데 칸에 숫자로도 친다) · 맞춘 까닭은 휠 아래 한 줄 · 아래 버튼 줄은 onOk 를 줄 때 확인 · onCancel 도 주면 취소 · 확인
 * TimePicker 패널(취소 · 확인)과 DatePicker PC 패널의 시각 다이얼(확인 하나 — 값은 달력의 확인이 냄)이 같이 씀 · okKeys 는 확인 버튼의 단축키 알림 · 그 밖의 props(ref · style · aria-label …)는 패널에
 */
export function TimePanel({
  value,
  onChange,
  minuteStep,
  min,
  shape,
  phone,
  title,
  okKeys,
  onCancel,
  onOk,
  className,
  ...rest
}) {
  const [note, setNote] = useTimeNote();
  const size = phone ? "md" : "sm";
  return (
    <div
      {...rest}
      className={cx(
        "ds-pop ds-pop--time",
        phone && "ds-pop--dialog",
        className,
      )}
      role="dialog"
    >
      {title && <b className="ds-time__title">{title}</b>}
      <TimeWheel
        value={value}
        onChange={onChange}
        onNote={setNote}
        minuteStep={minuteStep}
        min={min}
      />
      <TimeNote note={note} />
      {onOk && (
        <div className="ds-time__foot">
          {onCancel && (
            <Button
              variant="outline"
              size={size}
              shape={shape}
              onClick={onCancel}
            >
              취소
            </Button>
          )}
          <Button
            size={size}
            shape={shape}
            aria-keyshortcuts={okKeys && ariaShortcut(okKeys)}
            onClick={onOk}
          >
            확인
          </Button>
        </div>
      )}
    </div>
  );
}
