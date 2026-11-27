import { HiOutlineExclamationTriangle } from "react-icons/hi2";
import Button from "../ui/Button";
import "./EmptyState.css";

export default function EmptyState({ icon: Icon, title, description, action }) {
  return (
    <div className="empty-panel">
      {Icon && <Icon className="empty-panel__icon" aria-hidden />}
      <p className="empty-panel__title">{title}</p>
      {description && <p className="empty-text">{description}</p>}
      {action}
    </div>
  );
}

/** Shown when loading failed (network, 5xx, …) — distinct from "no data". */
export function LoadError({ error, onRetry, title = "불러오지 못했습니다" }) {
  return (
    <div role="alert">
      <EmptyState
        icon={HiOutlineExclamationTriangle}
        title={title}
        description={error?.message || "잠시 후 다시 시도하세요."}
        action={
          onRetry && (
            <Button variant="outline" onClick={onRetry}>
              다시 시도
            </Button>
          )
        }
      />
    </div>
  );
}
