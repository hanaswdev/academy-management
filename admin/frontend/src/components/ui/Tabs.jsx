import { Tabs as T } from "radix-ui";
import "./Tabs.css";

export function Tabs({ value, onValueChange, tabs, children }) {
  return (
    <T.Root value={value} onValueChange={onValueChange} className="tabs">
      <T.List className="tabs__list">
        {tabs.map((t) => (
          <T.Trigger key={t.value} value={t.value} className="tabs__trigger">
            {t.label}
          </T.Trigger>
        ))}
      </T.List>
      {children}
    </T.Root>
  );
}

export function TabPanel({ value, children }) {
  return (
    <T.Content value={value} className="tabs__panel">
      {children}
    </T.Content>
  );
}
