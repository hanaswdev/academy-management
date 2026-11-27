import { useEffect, useState } from "react";

/** 친 시각을 범위 · 단계에 맞춘 까닭 한 줄 — 3초 보였다 지움(TimePicker · DatePicker 시각) */
export function useTimeNote() {
  const [note, setNote] = useState("");
  useEffect(() => {
    if (!note) return undefined;
    const t = setTimeout(() => setNote(""), 3000);
    return () => clearTimeout(t);
  }, [note]);
  return [note, setNote];
}

/** 까닭 한 줄 — 읽어 주기 칸(aria-live)은 늘 두고 글만 바꾼다(글과 함께 새로 생긴 칸의 첫 글은 화면 읽기가 놓침) · 비면 자리를 차지하지 않음(CSS) */
export function TimeNote({ note }) {
  return (
    <p className="ds-time__note" aria-live="polite">
      {note}
    </p>
  );
}
