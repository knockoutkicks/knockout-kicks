// =====================================================================
// SITE SETTINGS: fill these in once (see README, steps 1–3).
// Everything here is safe to be public. Never put the service_role / secret key here.
// =====================================================================
export const CONFIG = {
  // Your Render backend address, e.g. "https://knockoutkicks-api.onrender.com"
  API_URL: "https://knockoutkicks-api.onrender.com",

  // Supabase → Project Settings → Data API → Project URL
  SUPABASE_URL: "",

  // Supabase → Project Settings → API Keys → anon / publishable key (public)
  SUPABASE_ANON_KEY: "",

  // Show "Continue with Google" (turn on only after enabling Google in Supabase → Authentication → Providers)
  GOOGLE_SIGN_IN: false,
};

// Lets a local test point the site at another backend: open index.html?api=http://localhost:8080 once.
try {
  const q = new URLSearchParams(location.search).get("api");
  if (q && /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(q)) sessionStorage.setItem("kk-api", q);
  const s = sessionStorage.getItem("kk-api");
  if (s) CONFIG.API_URL = s;
} catch {}
