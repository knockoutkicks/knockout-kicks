// =====================================================================
// SITE SETTINGS: fill these in once (see README, steps 1–3).
// Everything here is safe to be public. Never put the service_role / secret key here.
// =====================================================================
export const CONFIG = {
  // ---- Which backend the site talks to ----
  // "render"  = the backend on Render (what the site uses now)
  // "workers" = the backend on Cloudflare Workers (README → "Move the backend to Cloudflare Workers")
  BACKEND: "render",

  // Your Render backend address
  RENDER_API_URL: "https://knockoutkicks-api.onrender.com",

  // Your Workers backend address, e.g. "https://knockoutkicks-api.your-name.workers.dev"
  // (leave empty until you've deployed it; the site keeps using Render while this is empty)
  WORKERS_API_URL: "",

  // Worked out below from BACKEND. Don't edit.
  API_URL: "",

  // Supabase → Project Settings → Data API → Project URL
  SUPABASE_URL: "https://gwnroalacfllwnfmokys.supabase.co",

  // Supabase → Project Settings → API Keys → anon / publishable key (public)
  SUPABASE_ANON_KEY: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imd3bnJvYWxhY2ZsbHduZm1va3lzIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTcyNTkwODMsImV4cCI6MjExMjgzNTA4M30.hpphT6of7cfgyX5TgRaNJiXujJ8YUXHmrRAdyCZpw9w",

  // Show "Continue with Google" (turn on only after enabling Google in Supabase → Authentication → Providers)
  GOOGLE_SIGN_IN: false,
};

CONFIG.API_URL = CONFIG.BACKEND === "workers" && CONFIG.WORKERS_API_URL ? CONFIG.WORKERS_API_URL : CONFIG.RENDER_API_URL;
if (CONFIG.BACKEND === "workers" && !CONFIG.WORKERS_API_URL) console.warn("BACKEND is \"workers\" but WORKERS_API_URL is empty, so the site is still using Render.");

// Lets a local test point the site at another backend: open index.html?api=http://localhost:8080 once.
try {
  const q = new URLSearchParams(location.search).get("api");
  if (q && /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(q)) sessionStorage.setItem("kk-api", q);
  const s = sessionStorage.getItem("kk-api");
  if (s) CONFIG.API_URL = s;
} catch {}
