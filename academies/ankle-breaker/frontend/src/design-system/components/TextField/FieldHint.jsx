import { LuCircleAlert } from "react-icons/lu";

/** 입력 필드 아래 줄 — 오류가 있으면 오류, 없으면 도움말 */
export function FieldHint({ id, hint, error }) {
  if (!error && !hint) return null;
  return (
    <p id={id} className="ds-field__hint" role={error ? "alert" : undefined}>
      {error ? (
        <>
          <LuCircleAlert size={14} aria-hidden="true" />
          {error}
        </>
      ) : (
        hint
      )}
    </p>
  );
}
