import { useEffect, useState } from "react";
import DateRangePicker from "../../components/common/DateRangePicker";
import FilterBar from "../../components/common/FilterBar";
import { Input } from "../../components/ui/Input";
import Select from "../../components/ui/Select";
import useDebounce from "../../hooks/useDebounce";

/** Shared filter row: date range, optional academy select, user id search, extra children. */
export default function LogFilters({ filters, update, academies, showUser = true, children, onReset }) {
  const [userId, setUserId] = useState(filters.user_id || "");
  const debounced = useDebounce(userId.trim(), 300);

  useEffect(() => {
    if (showUser && debounced !== (filters.user_id || "")) update({ user_id: debounced, page: "1" });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debounced]);

  return (
    <FilterBar onReset={onReset && (() => (setUserId(""), onReset()))}>
      <DateRangePicker value={{ from: filters.from, to: filters.to }} onChange={(r) => update({ ...r, page: "1" })} />
      {academies && (
        <Select
          value={filters.academy_id}
          onValueChange={(v) => update({ academy_id: v, page: "1" })}
          options={[{ value: "", label: "전체 학원" }, ...academies.map((a) => ({ value: String(a.id), label: a.name }))]}
          aria-label="학원"
        />
      )}
      {showUser && (
        <Input
          className="log-filters__user filter-bar__field"
          filled
          value={userId}
          placeholder="사용자 ID"
          onChange={(e) => setUserId(e.target.value)}
          aria-label="사용자 ID"
        />
      )}
      {children}
    </FilterBar>
  );
}
