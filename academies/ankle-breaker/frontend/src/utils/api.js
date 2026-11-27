const KEYS = {
  access: "ankle-breaker.access_token",
  refresh: "ankle-breaker.refresh_token",
  branch: "ankle-breaker.branch_id",
};

export const UNAUTHORIZED_EVENT = "ankle-breaker:unauthorized";

export const tokenStore = {
  getAccess: () => localStorage.getItem(KEYS.access),
  getRefresh: () => localStorage.getItem(KEYS.refresh),
  hasSession: () => Boolean(localStorage.getItem(KEYS.refresh)),
  save({ access_token, refresh_token }) {
    if (access_token) localStorage.setItem(KEYS.access, access_token);
    if (refresh_token) localStorage.setItem(KEYS.refresh, refresh_token);
  },
  clear() {
    localStorage.removeItem(KEYS.access);
    localStorage.removeItem(KEYS.refresh);
  },
};

export const branchStore = {
  get: () => localStorage.getItem(KEYS.branch),
  set(id) {
    if (id == null) localStorage.removeItem(KEYS.branch);
    else localStorage.setItem(KEYS.branch, String(id));
  },
};

export class ApiError extends Error {
  constructor(status, code, message, fields) {
    super(message);
    this.status = status;
    this.code = code;
    this.fields = fields;
  }
}

async function parseResponse(res) {
  const body = await res.json().catch(() => null);
  if (!res.ok) {
    const err = body?.error;
    throw new ApiError(res.status, err?.code ?? "ERROR", err?.message ?? "요청을 처리하지 못했습니다.", err?.fields);
  }
  return body;
}

let refreshing = null;

function refreshAccessToken() {
  refreshing ??= (async () => {
    const refreshToken = tokenStore.getRefresh();
    if (!refreshToken) throw new ApiError(401, "UNAUTHORIZED", "로그인이 필요합니다.");
    const res = await fetch("/api/auth/refresh", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refresh_token: refreshToken }),
    });
    const { data } = await parseResponse(res);
    tokenStore.save(data);
  })().finally(() => {
    refreshing = null;
  });
  return refreshing;
}

function buildHeaders(options) {
  const headers = new Headers(options.headers);
  const access = tokenStore.getAccess();
  const branchId = branchStore.get();
  if (access) headers.set("Authorization", `Bearer ${access}`);
  if (branchId && !headers.has("X-Branch-Id")) headers.set("X-Branch-Id", branchId);
  if (typeof options.body === "string" && !headers.has("Content-Type")) headers.set("Content-Type", "application/json");
  return headers;
}

function expireSession() {
  tokenStore.clear();
  window.dispatchEvent(new Event(UNAUTHORIZED_EVENT));
}

/**
 * JWT(Authorization)와 지점(X-Branch-Id) 헤더를 붙여 fetch한다.
 * Access Token이 만료(TOKEN_EXPIRED)되면 한 번 갱신한 뒤 다시 요청한다.
 */
export async function authenticatedFetch(path, options = {}) {
  const hadToken = Boolean(tokenStore.getAccess());
  let res = await fetch(path, { ...options, headers: buildHeaders(options) });
  if (res.status !== 401 || !hadToken) return res;

  const body = await res.clone().json().catch(() => null);
  if (body?.error?.code === "TOKEN_EXPIRED") {
    try {
      await refreshAccessToken();
    } catch (err) {
      expireSession();
      throw err;
    }
    res = await fetch(path, { ...options, headers: buildHeaders(options) });
  }
  if (res.status === 401) expireSession();
  return res;
}

/** authenticatedFetch + JSON 직렬화/역직렬화. `{ data, meta }`를 돌려주고 실패하면 ApiError를 던진다. */
export async function api(path, { body, ...options } = {}) {
  const payload = body === undefined || body instanceof FormData ? body : JSON.stringify(body);
  const res = await authenticatedFetch(path, { ...options, body: payload });
  return parseResponse(res);
}
