// =====================================================================
// OPTIONAL: the Knockout Kicks backend on Cloudflare Workers.
//
// This runs the very same Express app as Render (../../backend/src), so the
// two never drift apart. The only Workers-specific parts are here:
//   1. Express is served through Cloudflare's Node.js HTTP bridge.
//   2. Each request gets its own small database pool, because a Worker can't
//      reuse a database connection that another request opened.
// =====================================================================
import { httpServerHandler } from "cloudflare:node";
import { config } from "../../backend/src/config.js";
import { createPool, requestDb } from "../../backend/src/db.js";
import "../../backend/src/server.js"; // builds the app and calls app.listen(config.port)

const app = httpServerHandler({ port: config.port });

export default {
  async fetch(request, env, ctx) {
    // Hyperdrive (if set up) gives a nearby, already-open connection; otherwise connect to Supabase directly.
    const viaHyperdrive = !!env.HYPERDRIVE?.connectionString;
    const url = viaHyperdrive ? env.HYPERDRIVE.connectionString : env.DATABASE_URL;
    if (!url) {
      return Response.json(
        { ok: false, error: "Database not configured. Add the DATABASE_URL secret (or a Hyperdrive binding) to this Worker." },
        { status: 503 }
      );
    }
    const pool = createPool(url, { ssl: !viaHyperdrive && env.PGSSL !== "disable", max: 3 });
    try {
      return await requestDb.run(pool, () => app.fetch(request, env, ctx));
    } finally {
      ctx.waitUntil(pool.end().catch(() => {}));
    }
  },
};
