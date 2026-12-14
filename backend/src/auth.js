// Checks the Supabase sign-in token the browser sends as "Authorization: Bearer <token>".
import { createRemoteJWKSet, decodeProtectedHeader, jwtVerify } from "jose";
import { config } from "./config.js";
import { query } from "./db.js";
import { forbidden, unauthorized, wrap } from "./errors.js";

const issuer = `${config.supabaseUrl}/auth/v1`;
const jwks = config.supabaseUrl ? createRemoteJWKSet(new URL(`${issuer}/.well-known/jwks.json`)) : null;
const hsKey = config.supabaseJwtSecret ? new TextEncoder().encode(config.supabaseJwtSecret) : null;

// Last resort: ask Supabase who this token belongs to (one network call).
async function userFromSupabase(token) {
  const apikey = config.supabaseAnonKey || config.supabaseServiceKey;
  if (!apikey) throw new Error("no api key to verify token");
  const r = await fetch(`${issuer}/user`, { headers: { apikey, Authorization: `Bearer ${token}` } });
  if (!r.ok) throw new Error(`supabase user ${r.status}`);
  const u = await r.json();
  return { sub: u.id, email: u.email, role: u.role || "authenticated" };
}

export async function verifyToken(token) {
  const { alg } = decodeProtectedHeader(token);
  let payload;
  if (alg === "HS256") {
    // Legacy shared-secret tokens. Without the secret, let Supabase check it.
    payload = hsKey ? (await jwtVerify(token, hsKey, { audience: "authenticated" })).payload : await userFromSupabase(token);
  } else {
    // Current Supabase projects sign tokens with a key pair; the public half is published at the JWKS URL.
    try {
      payload = (await jwtVerify(token, jwks, { issuer, audience: "authenticated" })).payload;
    } catch (e) {
      if (e?.code === "ERR_JWT_EXPIRED") throw e;
      payload = await userFromSupabase(token);
    }
  }
  if (!payload?.sub || (payload.role && payload.role !== "authenticated")) throw new Error("not a user token");
  return { id: payload.sub, email: payload.email || null };
}

function bearer(req) {
  const h = req.headers.authorization || "";
  return h.startsWith("Bearer ") ? h.slice(7).trim() : "";
}

// Adds req.user when a valid token is present; carries on as a guest otherwise.
export const optionalAuth = wrap(async (req, _res, next) => {
  const token = bearer(req);
  if (token) {
    try {
      req.user = await verifyToken(token);
    } catch {
      /* guest */
    }
  }
  next();
});

export const requireAuth = wrap(async (req, _res, next) => {
  const token = bearer(req);
  if (!token) throw unauthorized();
  try {
    req.user = await verifyToken(token);
  } catch {
    throw unauthorized("Your session has expired. Please sign in again.");
  }
  next();
});

export const requireAdmin = [
  requireAuth,
  wrap(async (req, _res, next) => {
    const { rows } = await query("select is_admin from public.profiles where id = $1", [req.user.id]);
    if (!rows[0]?.is_admin) throw forbidden("Admins only.");
    next();
  }),
];
