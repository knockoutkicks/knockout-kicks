import pg from "pg";
import { config } from "./config.js";

// int8 (bigint) columns come back as numbers instead of strings
pg.types.setTypeParser(20, (v) => Number(v));

export const pool = new pg.Pool({
  connectionString: config.databaseUrl,
  // Supabase's pooler uses a certificate chain Node doesn't ship with; the connection is still encrypted.
  ssl: config.pgSsl === "disable" ? false : { rejectUnauthorized: false },
  max: 5, // the free Supabase pooler allows a limited number of connections
  idleTimeoutMillis: 30_000,
  connectionTimeoutMillis: 10_000,
});

pool.on("error", (err) => console.error("Postgres pool error:", err.message));

// The Supabase pooler can drop idle connections; a query that lands on one is retried once.
const RETRYABLE = new Set(["57P01", "57P02", "57P03", "08000", "08003", "08006"]);
const isDropped = (e) => RETRYABLE.has(e?.code) || /Connection terminated|ECONNRESET|EPIPE/i.test(String(e?.message));
export async function query(text, params) {
  try {
    return await pool.query(text, params);
  } catch (e) {
    if (isDropped(e)) return pool.query(text, params);
    throw e;
  }
}

// Run several statements as one all-or-nothing unit.
export async function tx(fn) {
  const client = await pool.connect();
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
