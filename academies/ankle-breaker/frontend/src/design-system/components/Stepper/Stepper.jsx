import { LuCheck, LuX } from "react-icons/lu";
import { useIsPhone } from "../../hooks";
import { cx } from "../../utils";

export function Stepper({
  steps,
  current = 1,
  orientation = "horizontal",
  error = false,
  marker = "number",
  className,
  style,
  ref,
  ...rest
}) {
  const phone = useIsPhone();
  const hasDesc = steps.some((s) => s.description); // 설명 줄이 하나라도 있으면 모든 단계에 같은 높이를 비워 간격을 맞춤
  const o =
    orientation === "auto" ? (phone ? "vertical" : "horizontal") : orientation; // auto = 폰 세로 · 넓은 화면 가로
  return (
    <ol
      ref={ref}
      {...rest}
      className={cx(
        className,
        "ds-stepper",
        `ds-stepper--${o}`,
        marker === "dot" && "ds-stepper--dot",
      )}
      style={{ "--n": steps.length, ...style }}
    >
      {steps.map(({ label, description }, i) => {
        const k = i + 1,
          st =
            k < current
              ? "done"
              : k === current
                ? error
                  ? "error"
                  : "current"
                : "todo";
        return (
          <li
            key={i}
            className={`is-${st}`}
            aria-current={k === current ? "step" : undefined}
          >
            <span className="ds-stepper__dot">
              {marker === "dot" ? null : st === "done" ? (
                <LuCheck size={14} />
              ) : st === "error" ? (
                <LuX size={14} />
              ) : (
                k
              )}
            </span>
            <span className="ds-stepper__text">
              <b>
                {label}
                {st === "error" && " — 반려"}
              </b>
              {hasDesc &&
                (description && k <= current ? (
                  <small>{description}</small>
                ) : (
                  <small aria-hidden="true">{"\u00a0"}</small>
                ))}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
