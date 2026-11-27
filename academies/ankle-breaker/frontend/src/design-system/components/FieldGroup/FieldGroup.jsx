import { useId } from "../../hooks";
import { cx } from "../../utils";

/** FieldGroup — 양식 칸 묶음. 묶음 이름 · 설명 · 오류를 한 번 달고 안쪽 칸을 세로(칸 사이 16) · 가로(짧은 칸 짝) · 이름표 왼쪽으로 놓는다 — props 는 d.ts */
export function FieldGroup({
  label,
  description,
  error,
  orientation = "vertical",
  children,
  className,
  style,
  ref,
  ...rest
}) {
  const id = useId("fg");
  return (
    <fieldset
      ref={ref}
      {...rest}
      className={cx(
        "ds-fieldgroup",
        orientation === "horizontal" && "ds-fieldgroup--row",
        orientation === "inline" && "ds-fieldgroup--inline",
        error && "is-error",
        className,
      )}
      style={style}
      aria-describedby={description || error ? `${id}-d` : undefined}
    >
      {label && <legend className="ds-fieldgroup__label">{label}</legend>}
      {(description || error) && (
        <p
          id={`${id}-d`}
          className="ds-fieldgroup__desc"
          role={error ? "alert" : undefined}
        >
          {error || description}
        </p>
      )}
      <div className="ds-fieldgroup__body">{children}</div>
    </fieldset>
  );
}
