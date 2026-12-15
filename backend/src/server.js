import express from "express";
import helmet from "helmet";
import cors from "cors";
import compression from "compression";
import rateLimit from "express-rate-limit";
import { assertConfig, config } from "./config.js";
import { pool, query } from "./db.js";
import { HttpError } from "./errors.js";
import { workersLimiterOptions } from "./limits.js";
import catalogRoutes from "./routes/catalog.js";
import orderRoutes from "./routes/orders.js";
import accountRoutes from "./routes/account.js";
import adminRoutes from "./routes/admin.js";

assertConfig();

const app = express();
app.set("trust proxy", 1); // Render / Cloudflare sit in front of the app
app.disable("x-powered-by");
app.use(helmet({ crossOriginResourcePolicy: { policy: "cross-origin" } }));
// Cloudflare compresses Worker responses itself; doing it here too would only cost CPU time.
if (!config.isWorkers) app.use(compression());

// Only the shop's own sites may call the API from a browser.
const patterns = config.allowedOrigins.map((o) =>
  o.includes("*") ? new RegExp("^" + o.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*/g, "[a-z0-9-]+") + "$", "i") : o
);
const originAllowed = (origin) =>
  !patterns.length ||
  patterns.some((p) => (typeof p === "string" ? p.toLowerCase() === origin.toLowerCase() : p.test(origin))) ||
  (!config.isProd && /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin));
app.use(
  cors({
    origin: (origin, cb) => cb(null, !origin || originAllowed(origin)),
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE"],
    allowedHeaders: ["Content-Type", "Authorization"],
    maxAge: 86400,
  })
);

app.use(express.json({ limit: "200kb" }));
app.use(
  "/api",
  rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 600,
    standardHeaders: "draft-7",
    legacyHeaders: false,
    message: { error: "Too many requests. Please slow down." },
    // On Workers the visitor's address comes from Cloudflare's own header.
    ...workersLimiterOptions(),
  })
);

// Health check for Render / Workers and for uptime pingers (keeps the free server awake).
app.get(["/", "/health"], async (_req, res) => {
  let db = false;
  try {
    await query("select 1");
    db = true;
  } catch {}
  res.status(db ? 200 : 503).json({ ok: db, service: "knockoutkicks-api", db });
});

app.use("/api", catalogRoutes);
app.use("/api", orderRoutes);
app.use("/api", accountRoutes);
app.use("/api", adminRoutes);

app.use("/api", (_req, res) => res.status(404).json({ error: "Not found." }));

// eslint-disable-next-line no-unused-vars
app.use((err, req, res, _next) => {
  if (err instanceof HttpError || err?.status) {
    const status = err.status || 400;
    return res.status(status).json({ error: err.message, details: err.details });
  }
  if (err?.type === "entity.parse.failed") return res.status(400).json({ error: "Invalid JSON." });
  if (err?.code === "LIMIT_FILE_SIZE") return res.status(400).json({ error: "Photo is larger than 5 MB." });
  console.error(`${req.method} ${req.originalUrl}:`, err);
  res.status(500).json({ error: "Something went wrong on our side. Please try again." });
});

const server = app.listen(config.port, () => console.log(`Knockout Kicks API listening on :${config.port}`));
const stop = () => server.close(() => pool.end().finally(() => process.exit(0)));
process.on("SIGTERM", stop);
process.on("SIGINT", stop);

export default app;
