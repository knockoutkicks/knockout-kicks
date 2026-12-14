// Sign in / create account / forgot password dialog, shared by every page.
import { CONFIG } from "./config.js";
import { authEnabled, currentUser, initAuth, onAuthChange, sendPasswordReset, signIn, signInWithGoogle, signUp } from "./auth.js";
import { esc, modal } from "./ui.js";

let el, m, mode = "signin", resolver = null;

const GOOGLE_ICON = `<svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.6 5.4 2.7 13.3l7.9 6.1C12.5 13.6 17.8 9.5 24 9.5z"/><path fill="#4285F4" d="M46.1 24.6c0-1.6-.1-3.1-.4-4.6H24v9h12.4c-.5 2.9-2.2 5.3-4.6 6.9l7.4 5.7c4.3-4 6.9-9.9 6.9-17z"/><path fill="#FBBC05" d="M10.6 28.6c-.5-1.4-.8-3-.8-4.6s.3-3.2.8-4.6l-7.9-6.1C1 16.6 0 20.2 0 24s1 7.4 2.7 10.7l7.9-6.1z"/><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.4-5.7c-2.1 1.4-4.8 2.3-8.5 2.3-6.2 0-11.5-4.1-13.4-9.9l-7.9 6.1C6.6 42.6 14.6 48 24 48z"/></svg>`;

function build() {
  if (el) return;
  el = document.createElement("div");
  el.className = "qv kk-auth";
  el.id = "authModal";
  el.setAttribute("role", "dialog");
  el.setAttribute("aria-modal", "true");
  el.setAttribute("aria-labelledby", "authTitle");
  el.innerHTML = `<div class="qv-card auth-card panel">
    <button class="qv-close" type="button" data-close>Close <svg width="14" height="14" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path d="M5 5l14 14M19 5 5 19"/></svg></button>
    <aside class="auth-side">
      <span class="label">Knockout Kicks</span>
      <h3>Your corner of the ring.</h3>
      <ul>
        <li>Track every order from placed to delivered</li>
        <li>Your bag follows you to any device</li>
        <li>Save pairs to your wishlist</li>
        <li>Address saved for one-tap checkout</li>
      </ul>
    </aside>
    <div class="auth-main">
      <div class="seg" role="tablist"><button type="button" role="tab" data-mode="signin">Sign in</button><button type="button" role="tab" data-mode="signup">Create account</button></div>
      <h2 id="authTitle"></h2>
      <p class="auth-reason" id="authReason" hidden></p>
      <form id="authForm" class="kk-form" novalidate></form>
      <div class="form-msg" id="authMsg" role="alert"></div>
    </div>
  </div>`;
  document.body.appendChild(el);
  m = modal(el);
  el.querySelector("[data-close]").onclick = () => close(false);
  el.addEventListener("click", (e) => {
    if (e.target === el) close(false);
  });
  el.querySelectorAll(".seg button").forEach((b) => (b.onclick = () => setMode(b.dataset.mode)));
}

function close(ok) {
  m.close();
  if (resolver) {
    resolver(ok);
    resolver = null;
  }
}

function setMode(next) {
  mode = next;
  el.querySelectorAll(".seg button").forEach((b) => {
    b.classList.toggle("on", b.dataset.mode === mode);
    b.setAttribute("aria-selected", b.dataset.mode === mode);
  });
  el.querySelector(".seg").hidden = mode === "forgot" || mode === "sent";
  const title = { signin: "Welcome back", signup: "Join the club", forgot: "Reset your password", sent: "Check your email" }[mode];
  el.querySelector("#authTitle").textContent = title;
  const f = el.querySelector("#authForm");
  const msg = el.querySelector("#authMsg");
  msg.textContent = "";
  msg.className = "form-msg";
  const google = CONFIG.GOOGLE_SIGN_IN && (mode === "signin" || mode === "signup")
    ? `<button type="button" class="btn-ghost wide" id="authGoogle">${GOOGLE_ICON} Continue with Google</button><div class="or"><span>or</span></div>` : "";
  if (mode === "signin")
    f.innerHTML = `${google}
      <label class="fld"><span>Email</span><input name="email" type="email" autocomplete="email" required autofocus></label>
      <label class="fld"><span>Password</span><input name="password" type="password" autocomplete="current-password" required minlength="6"></label>
      <button class="addbtn" type="submit">Sign in</button>
      <button class="linkbtn" type="button" id="authForgot">Forgot password?</button>`;
  if (mode === "signup")
    f.innerHTML = `${google}
      <label class="fld"><span>Full name</span><input name="name" autocomplete="name" required maxlength="80" autofocus></label>
      <label class="fld"><span>Email</span><input name="email" type="email" autocomplete="email" required></label>
      <label class="fld"><span>Password <small>at least 8 characters</small></span><input name="password" type="password" autocomplete="new-password" required minlength="8"></label>
      <button class="addbtn" type="submit">Create account</button>
      <p class="fine">By creating an account you agree to be contacted on WhatsApp or email about your orders.</p>`;
  if (mode === "forgot")
    f.innerHTML = `<p class="fine" style="margin-top:0">Enter your account email and we'll send you a link to set a new password.</p>
      <label class="fld"><span>Email</span><input name="email" type="email" autocomplete="email" required autofocus></label>
      <button class="addbtn" type="submit">Send reset link</button>
      <button class="linkbtn" type="button" data-back>← Back to sign in</button>`;
  if (mode === "sent") f.innerHTML = `<p class="sent-note" id="sentNote"></p><button class="addbtn" type="button" data-back>Back to sign in</button>`;
  f.querySelector("#authForgot")?.addEventListener("click", () => setMode("forgot"));
  f.querySelector("[data-back]")?.addEventListener("click", () => setMode("signin"));
  f.querySelector("#authGoogle")?.addEventListener("click", async () => {
    try {
      await signInWithGoogle();
    } catch (e) {
      msg.textContent = e.message;
      msg.className = "form-msg err";
    }
  });
  f.onsubmit = submit;
  setTimeout(() => f.querySelector("input")?.focus(), 40);
}

async function submit(e) {
  e.preventDefault();
  const f = e.currentTarget;
  const msg = el.querySelector("#authMsg");
  const btn = f.querySelector("button[type=submit]");
  const data = Object.fromEntries(new FormData(f));
  const email = String(data.email || "").trim();
  msg.className = "form-msg";
  msg.textContent = "";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    msg.textContent = "Please enter a valid email.";
    msg.className = "form-msg err";
    return;
  }
  if (mode === "signup" && String(data.password || "").length < 8) {
    msg.textContent = "Password must be at least 8 characters.";
    msg.className = "form-msg err";
    return;
  }
  if (mode === "signup" && String(data.name || "").trim().length < 2) {
    msg.textContent = "Please enter your name.";
    msg.className = "form-msg err";
    return;
  }
  const label = btn.textContent;
  btn.disabled = true;
  btn.innerHTML = '<span class="spin"></span>';
  try {
    await initAuth();
    if (mode === "signin") {
      await signIn(email, data.password);
      close(true);
    } else if (mode === "signup") {
      const r = await signUp(email, data.password, String(data.name).trim());
      if (r.needsConfirmation) {
        setMode("sent");
        el.querySelector("#sentNote").innerHTML = `We sent a confirmation link to <b>${esc(email)}</b>. Open it to finish creating your account, then sign in.`;
        return;
      }
      close(true);
    } else if (mode === "forgot") {
      await sendPasswordReset(email);
      setMode("sent");
      el.querySelector("#sentNote").innerHTML = `If <b>${esc(email)}</b> has an account, a reset link is on its way. Open it on this device to choose a new password.`;
      return;
    }
  } catch (err) {
    msg.textContent = err.message;
    msg.className = "form-msg err";
  } finally {
    if (btn.isConnected) {
      btn.disabled = false;
      btn.textContent = label;
    }
  }
}

/** Open the dialog. Resolves true once signed in, false if closed. */
export function openAuth(startMode = "signin", reason = "") {
  build();
  if (!authEnabled) {
    setMode("signin");
    const msg = el.querySelector("#authMsg");
    msg.textContent = "Accounts aren't switched on yet. You can still order as a guest.";
    msg.className = "form-msg err";
  } else setMode(startMode);
  const r = el.querySelector("#authReason");
  r.hidden = !reason;
  r.textContent = reason;
  m.open();
  return new Promise((res) => (resolver = res));
}

/** Resolves true if signed in (asking first if needed). */
export async function requireSignIn(reason) {
  await initAuth();
  if (currentUser()) return true;
  return openAuth("signin", reason);
}

/** Wire a header account button: goes to the account page when signed in, opens sign-in otherwise. */
export function wireAccountButton(btn) {
  if (!btn) return;
  const paint = () => {
    const u = currentUser();
    btn.classList.toggle("signed", !!u);
    btn.setAttribute("aria-label", u ? `My account (${u.email})` : "Sign in");
    btn.title = u ? `Signed in as ${u.email}` : "Sign in";
  };
  btn.onclick = async () => {
    await initAuth();
    if (currentUser()) location.href = "account.html";
    else openAuth("signin");
  };
  initAuth().then(paint);
  onAuthChange(paint);
}
