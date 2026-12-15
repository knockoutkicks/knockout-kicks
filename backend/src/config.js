// All settings come from environment variables (Render → your service → Environment).
const env = process.env;

const trimSlash = (s) => String(s || "").trim().replace(/\/+$/, "");

export const config = {
  port: Number(env.PORT) || 8080,
  databaseUrl: env.DATABASE_URL || "",
  // "disable" only for a local Postgres without SSL. Supabase always needs SSL.
  pgSsl: (env.PGSSL || "require").toLowerCase(),
  supabaseUrl: trimSlash(env.SUPABASE_URL),
  // Secret key (service_role). Used only for photo uploads to Supabase Storage. Never put it in the frontend.
  supabaseServiceKey: env.SUPABASE_SERVICE_ROLE_KEY || "",
  // Public anon key. Used as a fallback to check sign-ins with Supabase.
  supabaseAnonKey: env.SUPABASE_ANON_KEY || "",
  // Optional: legacy JWT secret (Supabase → Project Settings → JWT Keys). Lets the API check tokens without a network call.
  supabaseJwtSecret: env.SUPABASE_JWT_SECRET || "",
  // Comma-separated list of sites allowed to call this API, e.g.
  // https://knockoutkicks.pages.dev,https://*.knockoutkicks.pages.dev,https://knockoutkicks.in
  allowedOrigins: String(env.ALLOWED_ORIGINS || "")
    .split(",")
    .map((s) => trimSlash(s))
    .filter(Boolean),
  storageBucket: env.STORAGE_BUCKET || "product-images",
  isProd: env.NODE_ENV === "production",
  // "workers" when running on Cloudflare Workers (set in workers-backend/wrangler.toml)
  isWorkers: env.RUNTIME === "workers",
};

export function assertConfig() {
  const missing = [];
  // On Workers the database can come from a Hyperdrive binding instead (see workers-backend/).
  if (!config.databaseUrl && !config.isWorkers) missing.push("DATABASE_URL");
  if (!config.supabaseUrl) missing.push("SUPABASE_URL");
  if (missing.length) {
    console.error(`Missing environment variables: ${missing.join(", ")}. See backend/.env.example.`);
    process.exit(1);
  }
  if (!config.allowedOrigins.length) {
    console.warn("ALLOWED_ORIGINS is empty: browsers on any site can call this API. Set it to your Cloudflare Pages URL.");
  }
}
