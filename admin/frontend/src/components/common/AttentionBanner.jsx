import clsx from "clsx";
import { HiOutlineExclamationTriangle } from "react-icons/hi2";
import "./AttentionBanner.css";

export default function AttentionBanner({ tone = "error", className, children }) {
  return (
    <div className={clsx("attention-banner", tone === "warning" && "attention-banner--warning", className)} role="status">
      <HiOutlineExclamationTriangle className="attention-banner__icon" aria-hidden />
      <div>{children}</div>
    </div>
  );
}
