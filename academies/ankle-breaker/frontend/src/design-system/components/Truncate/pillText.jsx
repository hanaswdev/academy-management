import { Truncate } from "./Truncate";

/** 알약 글 — 끝 처리 기본 「…」 · none = 줄이지 않음 */
export const pillText = (cls, mode, c) =>
  mode !== "none" ? (
    <Truncate mode={mode} className={cls}>
      {c}
    </Truncate>
  ) : (
    <span className={cls}>{c}</span>
  );
