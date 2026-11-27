// API client: Bearer access token (memory only), one-shot refresh on TOKEN_EXPIRED,
// and normalized errors. See ADMIN.md §3.1, §8.1.

let accessToken = null;
let refreshPromise = null;
let onAuthLost = null;

export class ApiError extends Error {
  constructor(status, code, message, fields) {
    super(message);
    this.status = status;
    this.code = code;
    this.fields = fields || null;
  }
}

const NETWORK_ERROR_MESSAGE = "서버에 연결할 수 없습니다. 네트워크를 확인하세요.";

/**
 * True only when the server says the session itself is gone (401 from /auth/refresh or a protected API).
 * Network errors and 5xx are temporary: keep the session and let the caller show an error.
 */
export function isSessionLost(err) {
  return err instanceof ApiError && err.status === 401;
}

export function setAccessToken(token) {
  accessToken = token;
}

export function setAuthLostHandler(fn) {
  onAuthLost = fn;
}

function getCookie(name) {
  const match = document.cookie.match(new RegExp(`(?:^|; )${name}=([^;]*)`));
  return match ? decodeURIComponent(match[1]) : "";
}

async function parse(res) {
  const body = await res.json().catch(() => null);
  if (res.ok) return body ?? {};
  const err = body?.error;
  throw new ApiError(
    res.status,
    err?.code || "NETWORK_ERROR",
    err?.message || (res.status >= 500 ? "서버 오류가 발생했습니다." : "요청을 처리하지 못했습니다."),
    err?.fields,
  );
}

/** POST /api/auth/refresh using the httpOnly refresh cookie. Concurrent callers share one request. */
export function refreshSession() {
  if (!refreshPromise) {
    refreshPromise = fetch("/api/auth/refresh", {
      method: "POST",
      credentials: "same-origin",
      headers: { "X-CSRF-TOKEN": getCookie("csrf_refresh_token") },
    })
      .catch(() => {
        throw new ApiError(0, "NETWORK_ERROR", NETWORK_ERROR_MESSAGE);
      })
      .then(parse)
      .then((body) => {
        accessToken = body.data.access_token;
        return body.data;
      })
      .finally(() => {
        refreshPromise = null;
      });
  }
  return refreshPromise;
}

function buildUrl(path, query) {
  const url = new URL(`/api${path}`, window.location.origin);
  Object.entries(query || {}).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== "") url.searchParams.set(k, v);
  });
  return url.pathname + url.search;
}

export async function request(path, { method = "GET", body, query, form, auth = true, retry = true } = {}) {
  const headers = {};
  if (auth && accessToken) headers.Authorization = `Bearer ${accessToken}`;
  let payload;
  if (form) payload = form;
  else if (body !== undefined) {
    headers["Content-Type"] = "application/json";
    payload = JSON.stringify(body);
  }

  let res;
  try {
    res = await fetch(buildUrl(path, query), { method, headers, body: payload, credentials: "same-origin" });
  } catch {
    throw new ApiError(0, "NETWORK_ERROR", NETWORK_ERROR_MESSAGE);
  }

  if (res.status === 401 && auth) {
    const code = (await res.clone().json().catch(() => null))?.error?.code;
    if (code === "TOKEN_EXPIRED" && retry) {
      try {
        await refreshSession();
      } catch (err) {
        if (!isSessionLost(err)) throw err; // temporary failure: keep the session, surface the error
        onAuthLost?.();
        return parse(res);
      }
      return request(path, { method, body, query, form, auth, retry: false });
    }
    onAuthLost?.();
  }
  return parse(res);
}

export const api = {
  get: (path, query) => request(path, { query }),
  post: (path, body, opts) => request(path, { method: "POST", body, ...opts }),
  put: (path, body) => request(path, { method: "PUT", body }),
  patch: (path, body) => request(path, { method: "PATCH", body }),
  delete: (path) => request(path, { method: "DELETE" }),
  upload: (path, file) => {
    const form = new FormData();
    form.append("file", file);
    return request(path, { method: "POST", form });
  },
};
