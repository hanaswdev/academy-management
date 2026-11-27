import { useId } from "react";
import clsx from "clsx";
import "./FormField.css";

/** Label + control + hint/error. `children` is a render fn receiving the control props. */
export default function FormField({ label, required, hint, error, full, className, children }) {
  const id = useId();
  const describedBy = error ? `${id}-error` : hint ? `${id}-hint` : undefined;
  return (
    <div className={clsx("form-field", full && "form-grid__full", className)}>
      {label && (
        <label className="form-field__label" htmlFor={id}>
          {label}
          {required && <span className="form-field__required">*</span>}
        </label>
      )}
      {children({ id, invalid: !!error, "aria-describedby": describedBy })}
      {error ? (
        <p className="form-field__error" id={`${id}-error`}>
          {error}
        </p>
      ) : (
        hint && (
          <p className="form-field__hint" id={`${id}-hint`}>
            {hint}
          </p>
        )
      )}
    </div>
  );
}
