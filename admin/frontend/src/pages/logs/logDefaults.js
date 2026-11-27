import { quickRange } from "../../utils/dateRange";

export function logDefaults(extra = {}) {
  return { ...quickRange(7), academy_id: "", user_id: "", page: "1", ...extra };
}

/** Filters → API query (fixed academy wins over the select). */
export function logQuery(filters, academyId) {
  const { page, ...rest } = filters;
  return { ...rest, academy_id: academyId ?? filters.academy_id, page, size: 50 };
}

export function isFiltered(filters, defaults) {
  return Object.keys(defaults).some((k) => k !== "page" && filters[k] !== defaults[k]);
}
