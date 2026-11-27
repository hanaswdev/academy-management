// Domain value → status tone + label (STYLE.md §4.3). Components receive tone names only.

export const STATUS = {
  active: { tone: "green", label: "활성" },
  inactive: { tone: "gray", label: "비활성" },
};

export const EVENT_TYPE = {
  login: { tone: "blue", label: "로그인" },
  logout: { tone: "gray", label: "로그아웃" },
};

export const STATUS_FILTER_OPTIONS = [
  { value: "", label: "전체" },
  { value: "active", label: "활성" },
  { value: "inactive", label: "비활성" },
];

export const SETTINGS_CHANGED = "settings:changed";

export const SLUG_HOST = "sports-academy.net";
export const academyUrl = (slug) => `https://${slug || "{slug}"}.${SLUG_HOST}/app`;
