import clsx from "clsx";
import "./StatCard.css";

export default function StatCard({ label, value, hint, tone }) {
  return (
    <div className="stat-card">
      <span className="stat-card__label">{label}</span>
      <span className={clsx("stat-card__value", tone && `stat-card__value--${tone}`)}>{value}</span>
      {hint && <span className="stat-card__hint">{hint}</span>}
    </div>
  );
}

export function StatGrid({ children }) {
  return <div className="stat-grid">{children}</div>;
}
