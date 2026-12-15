import pg from "pg";
import { AsyncLocalStorage } from "node:async_hooks";
import { config } from "./config.js";

// int8 (bigint) columns come back as numbers instead of strings
pg.types.setTypeParser(20, (v) => Number(v));

export function createPool(connectionString, { ssl = config.pgSsl !== "disable", max = 5 } = {}) {
  const p = new pg.Pool({
    connectionString,
    // Supabase's pooler uses a certificate chain Node doesn't ship with; the connection is still encrypted.
    ssl: ssl ? { rejectUnauthorized: false } : false,
    max, // the free Supabase pooler allows a limited number of connections
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 10_000,
  });
  p.on("error", (err) => console.error("Postgres pool error:", err.message));
  return p;
}

// Render: one pool for the whole server.
export const pool = createPool(config.databaseUrl);

// Cloudflare Workers can't share a database connection between requests, so the
// Workers entry (workers-backend/src/index.js) runs each request with its own pool.
export const requestDb = new AsyncLocalStorage();
const db = () => requestDb.getStore() || pool;

// The Supabase pooler can drop idle connections; a query that lands on one is retried once.
const RETRYABLE = new Set(["57P01", "57P02", "57P03", "08000", "08003", "08006"]);
const isDropped = (e) => RETRYABLE.has(e?.code) || /Connection terminated|ECONNRESET|EPIPE/i.test(String(e?.message));
export async function query(text, params) {
  try {
    return await db().query(text, params);
  } catch (e) {
    if (isDropped(e)) return db().query(text, params);
    throw e;
  }
}

// Run several statements as one all-or-nothing unit.
export async function tx(fn) {
  const client = await db().connect();
  try {
    await client.query("begin");
    const out = await fn(client);
    await client.query("commit");
    return out;
  } catch (e) {
    await client.query("rollback").catch(() => {});
    throw e;
  } finally {
    client.release();
  }
}
