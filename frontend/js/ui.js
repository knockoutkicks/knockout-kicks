// Small helpers shared by every page.

export const esc = (s) =>
  String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

export const inr = (n) => "₹" + Number(n || 0).toLocaleString("en-IN");
export const pad = (n) => String(n).padStart(2, "0");

/** A photo reference from the database → URL.
 *  - file names live in /images (the 1200 px copies made at build time)
 *  - the admin panel's photos live in Supabase Storage: …/product-images/<folder>/<name>
 *  size "sm" = the 480 px copy: images/sm/<name>, or …/<folder>/sm/<name> in Storage. */
const STORAGE_PHOTO = /^(https:\/\/[^/]+|http:\/\/(?:localhost|127\.0\.0\.1)(?::\d+)?)(\/storage\/v1\/object\/public\/product-images\/(?:catalog|sneakers|clothing|accessories|watches|products)\/)([^/?#]+)$/i;
export function src(v, size) {
  v = String(v ?? "").trim();
  if (!v) return "";
  const st = v.match(STORAGE_PHOTO);
  if (st) return esc(size === "sm" ? st[1] + st[2] + "sm/" + st[3] : v);
  if (/^https:\/\//i.test(v)) return esc(v);
  if (/^[a-z]+:/i.test(v)) return "";
  return esc((size === "sm" ? "images/sm/" : "images/") + v.replace(/^\/?images\//, "").replace(/^\/+/, ""));
}

// If a small copy is missing (e.g. a photo added before small copies existed), show the full photo instead.
if (typeof document !== "undefined") {
  document.addEventListener(
    "error",
    (e) => {
      const img = e.target;
      if (img?.tagName !== "IMG" || img.dataset.full) return;
      const full = img.getAttribute("src")?.replace(/\/sm\/([^/]+)$/, "/$1").replace(/^images\/sm\//, "images/");
      if (full && full !== img.getAttribute("src")) { img.dataset.full = "1"; img.src = full; }
    },
    true
  );
}
export const srcs = (a) => (Array.isArray(a) ? a : []).map(src).filter(Boolean);

export function fmtDate(iso) {
  try {
    return new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
  } catch {
    return "";
  }
}

export const STATUS_LABEL = {
  pending: "Placed · awaiting confirmation",
  confirmed: "Confirmed",
  paid: "Paid",
  shipped: "Shipped",
  delivered: "Delivered",
  cancelled: "Cancelled",
};

// ---------- light / dark mode (same switch as the shop) ----------
export function initTheme(btn) {
  let saved = null;
  try {
    saved = localStorage.getItem("kk-mode");
  } catch {}
  const sys = window.matchMedia && matchMedia("(prefers-color-scheme: dark)").matches;
  const apply = (dark) => {
    document.body.classList.toggle("dark", dark);
    if (!btn) return;
    btn.setAttribute("aria-pressed", dark);
    btn.setAttribute("aria-label", dark ? "Switch to light mode" : "Switch to dark mode");
  };
  apply(saved ? saved === "dark" : sys);
  if (btn)
    btn.onclick = () => {
      const d = !document.body.classList.contains("dark");
      apply(d);
      try {
        localStorage.setItem("kk-mode", d ? "dark" : "light");
      } catch {}
    };
}

// ---------- notices ----------
let noteEl, noteT;
export function notify(msg, kind = "") {
  if (!noteEl) {
    noteEl = document.createElement("div");
    noteEl.className = "kk-note";
    noteEl.setAttribute("role", "status");
    document.body.appendChild(noteEl);
  }
  noteEl.textContent = msg;
  noteEl.className = "kk-note show " + kind;
  clearTimeout(noteT);
  noteT = setTimeout(() => (noteEl.className = "kk-note " + kind), 3600);
}

export function debounce(fn, ms) {
  let t;
  return (...a) => {
    clearTimeout(t);
    t = setTimeout(() => fn(...a), ms);
  };
}

/** Very small modal helper for the .qv dialogs: closes on backdrop click and Escape, returns focus. */
export function modal(el) {
  let last = null;
  const api = {
    open() {
      last = document.activeElement;
      el.classList.add("open");
      const f = el.querySelector("[autofocus], input, button");
      setTimeout(() => f && f.focus(), 30);
    },
    close() {
      el.classList.remove("open");
      if (last && last.focus) last.focus();
    },
    get isOpen() {
      return el.classList.contains("open");
    },
  };
  el.addEventListener("click", (e) => {
    if (e.target === el) api.close();
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && api.isOpen) api.close();
  });
  return api;
}

export const LOGO_SVG = (id) =>
  `<svg class="mark" viewBox="0 0 350 165" aria-hidden="true"><defs><clipPath id="${id}c"><rect width="350" height="165"/></clipPath><g id="${id}k"><rect x="0" y="0" width="22" height="165"/><path d="M80,-12 L34,82.5 L80,177" fill="none" stroke="currentColor" stroke-width="20" stroke-linejoin="miter" stroke-miterlimit="10"/><rect x="20" y="79.5" width="16" height="6"/></g></defs><g clip-path="url(#${id}c)" fill="currentColor"><use href="#${id}k"/><use href="#${id}k" transform="translate(350,0) scale(-1,1)"/><path d="M118,10 L232,10 L270,82.5 L232,155 L118,155 L80,82.5 Z" fill="none" stroke="currentColor" stroke-width="20" stroke-linejoin="miter"/></g></svg>`;

export const INDIAN_STATES = [
  "Andaman and Nicobar Islands", "Andhra Pradesh", "Arunachal Pradesh", "Assam", "Bihar", "Chandigarh", "Chhattisgarh",
  "Dadra and Nagar Haveli and Daman and Diu", "Delhi", "Goa", "Gujarat", "Haryana", "Himachal Pradesh", "Jammu and Kashmir",
  "Jharkhand", "Karnataka", "Kerala", "Ladakh", "Lakshadweep", "Madhya Pradesh", "Maharashtra", "Manipur", "Meghalaya",
  "Mizoram", "Nagaland", "Odisha", "Puducherry", "Punjab", "Rajasthan", "Sikkim", "Tamil Nadu", "Telangana", "Tripura",
  "Uttar Pradesh", "Uttarakhand", "West Bengal",
];
