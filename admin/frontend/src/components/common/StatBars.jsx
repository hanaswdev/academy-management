import { formatNumber } from "../../utils/format";
import "./StatBars.css";

/** CSS-only vertical bar chart. items: [{ label, value, title? }] */
export default function StatBars({ items, label }) {
  const max = Math.max(1, ...items.map((i) => i.value));
  return (
    <div className="stat-bars" role="img" aria-label={label}>
      {items.map((item) => (
        <div key={item.label} className="stat-bars__col" title={item.title ?? `${item.label}: ${formatNumber(item.value)}`}>
          <div className="stat-bars__track">
            <div className="stat-bars__bar" style={{ height: `${(item.value / max) * 100}%` }} />
          </div>
          <span className="stat-bars__label">{item.label}</span>
        </div>
      ))}
    </div>
  );
}
