// Sign-in with Supabase Auth. The browser talks to Supabase only for sign-in;
// all shop data goes through the backend on Render.
import { CONFIG } from "./config.js";

export const authEnabled = !!(CONFIG.SUPABASE_URL && CONFIG.SUPABASE_ANON_KEY);

let sb = null;
let session = null;
let ready = null;
const listeners = new Set();

/** Load Supabase and restore any saved session. Safe to call many times. */
export function initAuth() {
  if (ready) return ready;
  ready = (async () => {
    if (!authEnabled) return null;
    try {
      const { createClient } = await import("https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.119.2/+esm");
      sb = createClient(CONFIG.SUPABASE_URL, CONFIG.SUPABASE_ANON_KEY, {
        auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, storageKey: "kk-auth" },
      });
      const { data } = await sb.auth.getSession();
      session = data.session;
      sb.auth.onAuthStateChange((event, s) => {
        session = s;
        listeners.forEach((fn) => {
          try {
            fn(event, s);
          } catch (e) {
            console.error(e);
          }
        });
      });
    } catch (e) {
      console.warn("Sign-in could not load:", e);
    }
    return session;
  })();
  return ready;
}

export const currentUser = () => session?.user || null;

export async function getToken() {
  if (!sb) return null;
  const { data } = await sb.auth.getSession(); // refreshes an expiring token
  session = data.session;
  return session?.access_token || null;
}

/** fn(event, session) runs on SIGNED_IN, SIGNED_OUT, PASSWORD_RECOVERY, USER_UPDATED, TOKEN_REFRESHED… */
export function onAuthChange(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

function need() {
  if (!sb) throw new Error(authEnabled ? "Sign-in is still loading. Try again in a moment." : "Sign-in isn't set up yet.");
}

const friendly = (e) => {
  const m = String(e?.message || e || "");
  if (/invalid login credentials/i.test(m)) return "Wrong email or password.";
  if (/email not confirmed/i.test(m)) return "Please confirm your email first. Check your inbox for the link.";
  if (/already registered|already exists/i.test(m)) return "An account with this email already exists. Try signing in.";
  if (/rate limit|too many/i.test(m)) return "Too many attempts. Please wait a few minutes and try again.";
  if (/password should be at least/i.test(m)) return "Password must be at least 6 characters.";
  return m || "Something went wrong. Please try again.";
};

const pageUrl = (page) => new URL(page, location.href).href.split("#")[0].split("?")[0];

export async function signIn(email, password) {
  need();
  const { data, error } = await sb.auth.signInWithPassword({ email, password });
  if (error) throw new Error(friendly(error));
  return data;
}

/** Returns { needsConfirmation } – true when Supabase sends a confirmation email first. */
export async function signUp(email, password, fullName) {
  need();
  const { data, error } = await sb.auth.signUp({
    email,
    password,
    options: { data: { full_name: fullName || "" }, emailRedirectTo: pageUrl("account.html") },
  });
  if (error) throw new Error(friendly(error));
  // Supabase hides "email already used" by returning a user with no identities
  if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0)
    throw new Error("An account with this email already exists. Try signing in.");
  return { needsConfirmation: !data.session };
}

export async function sendPasswordReset(email) {
  need();
  const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: pageUrl("account.html") });
  if (error) throw new Error(friendly(error));
}

export async function updatePassword(password) {
  need();
  const { error } = await sb.auth.updateUser({ password });
  if (error) throw new Error(friendly(error));
}

export async function signInWithGoogle() {
  need();
  const { error } = await sb.auth.signInWithOAuth({ provider: "google", options: { redirectTo: location.href.split("#")[0] } });
  if (error) throw new Error(friendly(error));
}

export async function signOut() {
  if (!sb) return;
  await sb.auth.signOut();
  session = null;
}
