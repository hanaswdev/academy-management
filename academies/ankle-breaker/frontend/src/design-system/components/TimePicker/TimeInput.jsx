import { useEffect, useRef, useState } from "react";
import { isComposing } from "../../hooks";
import { cx } from "../../utils";
import { parseTyped, typedNote, typedText } from "./timeText";

/**
 * 시각 글자 입력 — 보통은 값(HH:MM)을 보이고, 숫자를 치면 그 숫자를 HH:MM 꼴로 보이다가 Enter · 칸을 벗어나면 확정(범위 · 단계는 맞추고 까닭을 note 로)
 * Esc 는 입력 중이면 입력만 취소(패널은 그대로) · 입력 중이 아니면 패널 닫기로 넘김 · 글자 조합 중 키는 조합에 맡김 · 폰은 숫자 자판(inputMode numeric)
 * onToggle — 누르거나 입력 중이 아닐 때 Enter(휠 펴기 · 닫기) · 누름은 포커스를 주지 않는다(링 · 글 고름 · 화면 자판 없이 휠만) — 치는 것은 키보드 Tab 으로 들어와서 · 그 밖의 props 는 input 에
 */
export function TimeInput({
  value,
  onChange,
  minuteStep = 1,
  min,
  onToggle,
  onNote,
  className,
  ...rest
}) {
  const [buf, setBuf] = useState(null); // null = 입력 중 아님
  const el = useRef(null);
  const commit = () => {
    if (buf == null) return;
    const r = parseTyped(buf, { minuteStep, min });
    setBuf(null);
    if (!r) return;
    if (r.time !== value) onChange?.(r.time);
    onNote?.(
      typedNote(r.notes, { from: typedText(buf), to: r.time, minuteStep }),
    );
  };
  // 값이 밖에서 바뀌면(휠) 입력 중이던 글은 버린다
  useEffect(() => setBuf(null), [value]);
  return (
    <input
      ref={el}
      {...rest}
      className={cx(className, buf != null && "is-typing")}
      inputMode="numeric"
      autoComplete="off"
      enterKeyHint="done"
      value={buf != null ? typedText(buf) : (value ?? "")}
      onFocus={(e) => e.currentTarget.select()}
      onMouseDown={(e) => e.preventDefault()}
      onClick={() => onToggle?.()}
      onChange={(e) => setBuf(e.target.value.replace(/\D/g, "").slice(0, 4))}
      onBlur={commit}
      onKeyDown={(e) => {
        if (isComposing(e)) return;
        if (/^\d$/.test(e.key) && !e.metaKey && !e.ctrlKey && !e.altKey) {
          e.preventDefault();
          setBuf((b) => ((b ?? "") + e.key).slice(0, 4));
        } else if (e.key === "Backspace" || e.key === "Delete") {
          e.preventDefault();
          setBuf((b) => (b ?? "").slice(0, -1));
        } else if (e.key === "Enter") {
          // ⌘Enter(확인)는 친 것을 넣고 문서로 넘김 — 확인이 같은 처리 안에서 넣은 값을 읽는다
          if (e.metaKey || e.ctrlKey) return commit();
          e.preventDefault();
          if (buf != null) commit();
          else onToggle?.();
        } else if (e.key === "Escape" && buf != null) {
          e.preventDefault();
          e.stopPropagation();
          setBuf(null);
        }
      }}
    />
  );
}
