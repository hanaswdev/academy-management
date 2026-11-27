import clsx from "clsx";
import "./Chip.css";

export default function Chip({ tone = "gray", variant = "soft", size = "md", dot = false, className, children }) {
  return (
    <span className={clsx("chip", `chip--${variant}`, `chip--${size}`, `chip--tone-${tone}`, dot && "chip--dot", className)}>
      {children}
    </span>
  );
}
