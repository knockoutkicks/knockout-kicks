// Talks to the backend (Render or Cloudflare Workers, chosen in js/config.js → BACKEND).
import { CONFIG } from "./config.js";
import { getToken } from "./auth.js";

export class ApiError extends Error {
  constructor(status, message, details) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

/**
 * @param {string} path  e.g. "/api/products?q=dunk"
 * @param {{method?:string, body?:any, form?:FormData, auth?:boolean, timeout?:number}} o
 */
export async function api(path, { method = "GET", body, form, auth = false, timeout = 25000 } = {}) {
  if (!CONFIG.API_URL) throw new ApiError(0, "The shop's server address isn't set (js/config.js → RENDER_API_URL / WORKERS_API_URL).");
  const headers = {};
  if (body !== undefined && !form) headers["Content-Type"] = "application/json";
  const token = await getToken().catch(() => null);
  if (token) headers.Authorization = "Bearer " + token;
  else if (auth) throw new ApiError(401, "Please sign in.");
  let r;
  try {
    r = await fetch(CONFIG.API_URL.replace(/\/+$/, "") + path, {
      method,
      headers,
      body: form || (body !== undefined ? JSON.stringify(body) : undefined),
      signal: AbortSignal.timeout(timeout),
    });
  } catch (e) {
    throw new ApiError(0, e?.name === "TimeoutError" ? "The server is taking too long. Please try again." : "Can't reach the shop's server. Check your connection and try again.");
  }
  let data = null;
  try {
    data = await r.json();
  } catch {}
  if (!r.ok) throw new ApiError(r.status, data?.error || `Request failed (${r.status})`, data?.details);
  // an admin change means this browser's saved catalogue is out of date
  if (method !== "GET" && path.startsWith("/api/admin")) clearCatalogCache();
  return data;
}

// ---------- catalogue with offline cache ----------
// Render's free server sleeps after 15 minutes without visitors and takes ~30–50 s to wake.
// So the last catalogue is kept in the browser and shown at once while a fresh one loads.
const KEY = "kk-catalog-v1";
export function clearCatalogCache() {
  try {
    localStorage.removeItem(KEY);
  } catch {}
}
const readCache = () => {
  try {
    const c = JSON.parse(localStorage.getItem(KEY) || "null");
    return c && c.data && Array.isArray(c.data.products) ? c : null;
  } catch {
    return null;
  }
};
const writeCache = (data) => {
  try {
    localStorage.setItem(KEY, JSON.stringify({ at: Date.now(), data }));
  } catch {}
};

/**
 * Resolves with the catalogue as soon as one is available.
 * onWaking(): called if we must wait for a sleeping server with nothing cached.
 * onFresh(data): called later if a newer catalogue arrives after a cached one was shown.
 */
export async function loadCatalog({ onWaking, onFresh } = {}) {
  const cached = readCache();
  const fetchFresh = (timeout) =>
    api("/api/catalog", { timeout }).then((d) => {
      writeCache(d);
      return d;
    });

  if (cached && Date.now() - cached.at < 15 * 1000) return cached.data; // just loaded: no need to ask again

  if (cached) {
    try {
      return await fetchFresh(3500);
    } catch {
      // server is asleep: show the saved copy now, swap in the fresh one when it arrives
      fetchFresh(90000).then((d) => onFresh && onFresh(d)).catch(() => {});
      return cached.data;
    }
  }

  const wakeT = setTimeout(() => onWaking && onWaking(), 2500);
  const started = Date.now();
  let lastErr;
  while (Date.now() - started < 100000) {
    try {
      const d = await fetchFresh(60000);
      clearTimeout(wakeT);
      return d;
    } catch (e) {
      lastErr = e;
      if (e.status && e.status < 500) break;
      await new Promise((r) => setTimeout(r, 3000));
    }
  }
  clearTimeout(wakeT);
  throw lastErr || new ApiError(0, "Can't reach the shop right now.");
}
