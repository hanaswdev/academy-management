import clsx from "clsx";
import "./Input.css";

export function Input({ className, invalid, mono, filled, ...props }) {
  return (
    <input
      className={clsx("input", mono && "input--mono", filled && "input--filled", className)}
      aria-invalid={invalid || undefined}
      {...props}
    />
  );
}

export function Textarea({ className, invalid, ...props }) {
  return <textarea className={clsx("input textarea", className)} aria-invalid={invalid || undefined} {...props} />;
}

export function IconInput({ icon: Icon, className, ...props }) {
  return (
    <div className={clsx("icon-input", className)}>
      <Icon className="icon-input__icon" aria-hidden />
      <Input {...props} />
    </div>
  );
}
