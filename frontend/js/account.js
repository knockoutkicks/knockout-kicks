// My account: orders, wishlist, delivery details, password.
import { api, loadCatalog } from "./api.js";
import { currentUser, initAuth, onAuthChange, signOut, updatePassword } from "./auth.js";
import { openAuth } from "./auth-ui.js";
import { INDIAN_STATES, LOGO_SVG, STATUS_LABEL, esc, fmtDate, initTheme, inr, notify } from "./ui.js";
import { productThumb } from "./thumbs.js";
import { setHands } from "./art.js";

initTheme(document.getElementById("modeBtn"));
document.getElementById("logo").innerHTML = `${LOGO_SVG("lg")}<span class="word">Knockout<br>Kicks</span>`;

const $ = (id) => document.getElementById(id);
const show = (id) => ["loading", "signedOut", "signedIn", "recovery"].forEach((x) => ($(x).hidden = x !== id));
let ORDER_WA = "";
let recovering = false;

// settings (WhatsApp number) from the cached catalogue, without waiting for it
loadCatalog().then((c) => {
  const d = String(c.settings?.order_whatsapp || "").replace(/\D/g, "");
  if (d.length >= 10) ORDER_WA = d.length === 10 ? "91" + d : d;
}).catch(() => {});

$("profileForm").elements.state.innerHTML = `<option value="">Select state</option>` + INDIAN_STATES.map((s) => `<option>${esc(s)}</option>`).join("");

// ---------- tabs ----------
function tab(name) {
  document.querySelectorAll("[data-tab]").forEach((b) => {
    b.classList.toggle("on", b.dataset.tab === name);
    b.setAttribute("aria-selected", b.dataset.tab === name);
  });
  document.querySelectorAll("[data-panel]").forEach((p) => (p.hidden = p.dataset.panel !== name));
  try { history.replaceState(null, "", "#" + name); } catch {}
  if (name === "orders") loadOrders();
  if (name === "wishlist") loadWishlist();
}
document.querySelectorAll("[data-tab]").forEach((b) => (b.onclick = () => tab(b.dataset.tab)));

// ---------- signed in ----------
let loadedFor = null;
async function enter() {
  const u = currentUser();
  if (!u) return show("signedOut");
  if (recovering) return show("recovery");
  show("signedIn");
  $("whoEmail").textContent = u.email || "";
  if (loadedFor === u.id) return;
  loadedFor = u.id;
  try {
    const { profile } = await api("/api/me", { auth: true });
    $("hello").textContent = profile.full_name ? `Hi, ${profile.full_name.split(" ")[0]}` : "My account";
    $("adminLink").hidden = !profile.is_admin;
    const f = $("profileForm").elements;
    for (const k of ["full_name", "phone", "address_line1", "address_line2", "city", "state", "pincode"]) if (f[k]) f[k].value = profile[k] || "";
  } catch (e) {
    notify(e.message, "err");
  }
  const h = (location.hash || "").slice(1);
  tab(["orders", "wishlist", "profile", "password"].includes(h) ? h : "orders");
}

// ---------- orders ----------
const STEPS = ["pending", "confirmed", "shipped", "delivered"];
const stepIndex = (s) => (s === "paid" ? 1 : STEPS.indexOf(s));
async function loadOrders() {
  const box = $("orders");
  box.innerHTML = `<div class="center-note"><span class="spin dark"></span></div>`;
  try {
    const { items } = await api("/api/orders", { auth: true });
    if (!items.length) {
      box.innerHTML = `<div class="center-note"><b>No orders yet</b>When you place an order it shows up here with its status.<br><br><a class="btn" href="index.html">Start shopping</a></div>`;
      return;
    }
    box.innerHTML = items.map((o) => {
      const si = stepIndex(o.status);
      const cancelled = o.status === "cancelled";
      const help = ORDER_WA ? `https://wa.me/${ORDER_WA}?text=${encodeURIComponent(`Hi Knockout Kicks! I have a question about my order ${o.orderNumber}.`)}` : "";
      return `<article class="order panel">
        <div class="order-top"><div><b>${esc(o.orderNumber)}</b><small>Placed ${fmtDate(o.createdAt)} · ${o.items.reduce((s, i) => s + i.qty, 0)} item(s) · ${inr(o.subtotal)}</small></div>
          <span class="status ${esc(o.status)}">${esc(STATUS_LABEL[o.status] || o.status)}</span></div>
        ${cancelled ? "" : `<div><div class="otrack">${STEPS.map((_, k) => `<span class="${k <= si ? "on" : ""}"></span>`).join("")}</div>
          <div class="otrack-l"><span>Placed</span><span>Confirmed</span><span>Shipped</span><span>Delivered</span></div></div>`}
        <div class="oitems">${o.items.map((i) => `<div class="oitem"><div class="pic">${productThumb({ ...i, dept: i.dept, image: i.image })}</div>
          <div><b>${esc(i.name)}</b><small>${[i.brand, i.size && (i.dept === "sneakers" ? "UK " + i.size : i.size), i.colour].filter(Boolean).map(esc).join(" · ")}${i.qty > 1 ? ` · × ${i.qty}` : ""}</small></div>
          <div>${inr(i.unit_price * i.qty)}</div></div>`).join("")}</div>
        <div class="order-actions">
          <span class="muted">Deliver to ${esc([o.customer?.city, o.customer?.pincode].filter(Boolean).join(" "))}</span>
          ${help ? `<a href="${esc(help)}" target="_blank" rel="noopener">Ask about this order on WhatsApp</a>` : ""}
          ${o.status === "pending" ? `<button class="linkbtn" data-cancel="${esc(o.id)}">Cancel order</button>` : ""}
        </div></article>`;
    }).join("");
    setHands(box);
    box.querySelectorAll("[data-cancel]").forEach((b) => (b.onclick = async () => {
      if (!confirm("Cancel this order?")) return;
      try {
        await api(`/api/orders/${b.dataset.cancel}/cancel`, { method: "POST", auth: true });
        notify("Order cancelled");
        loadOrders();
      } catch (e) {
        notify(e.message, "err");
      }
    }));
  } catch (e) {
    box.innerHTML = `<div class="center-note"><b>Couldn't load your orders</b>${esc(e.message)}</div>`;
  }
}

// ---------- wishlist ----------
async function loadWishlist() {
  const box = $("wishlist");
  box.innerHTML = `<div class="center-note" style="grid-column:1/-1"><span class="spin dark"></span></div>`;
  try {
    const { items } = await api("/api/wishlist", { auth: true });
    if (!items.length) {
      box.innerHTML = `<div class="center-note" style="grid-column:1/-1"><b>Your wishlist is empty</b>Tap “Save” on any piece in the shop to keep it here.</div>`;
      return;
    }
    box.innerHTML = items.map((p) => `<div class="card">
      ${p.inStock === false ? `<span class="dtag sold">Sold out</span>` : p.tag ? `<span class="dtag ${esc(p.tagKind || "")}">${esc(p.tag)}</span>` : ""}
      <a class="pic" href="index.html#p/${esc(p.slug)}" style="display:block">${productThumb(p)}</a>
      <span class="brand">${esc(p.brand || p.subName || p.dept)}</span><b>${esc(p.name)}</b><small style="color:var(--muted)">${esc(p.colourway || "")}</small>
      <div class="row"><span class="p">${inr(p.price)}${p.mrp ? `<s>${inr(p.mrp)}</s>` : ""}</span><span style="display:flex;gap:12px"><button class="linkbtn" data-rm="${esc(p.id)}">Remove</button><a class="qvl" href="index.html#p/${esc(p.slug)}">View</a></span></div></div>`).join("");
    setHands(box);
    box.querySelectorAll("[data-rm]").forEach((b) => (b.onclick = async () => {
      try {
        await api(`/api/wishlist/${b.dataset.rm}`, { method: "DELETE", auth: true });
        loadWishlist();
      } catch (e) {
        notify(e.message, "err");
      }
    }));
  } catch (e) {
    box.innerHTML = `<div class="center-note" style="grid-column:1/-1"><b>Couldn't load your wishlist</b>${esc(e.message)}</div>`;
  }
}

// ---------- profile ----------
$("profileForm").onsubmit = async (e) => {
  e.preventDefault();
  const msg = $("profileMsg");
  const body = Object.fromEntries(new FormData(e.currentTarget));
  if (body.pincode && !/^\d{6}$/.test(body.pincode.trim())) { msg.className = "form-msg err"; msg.textContent = "PIN code must be 6 digits."; return; }
  try {
    const { profile } = await api("/api/me", { method: "PUT", auth: true, body });
    msg.className = "form-msg ok";
    msg.textContent = "Saved.";
    if (profile.full_name) $("hello").textContent = `Hi, ${profile.full_name.split(" ")[0]}`;
  } catch (err) {
    msg.className = "form-msg err";
    msg.textContent = err.message;
  }
};

// ---------- passwords ----------
async function savePassword(form, msg) {
  const { pw, pw2 } = Object.fromEntries(new FormData(form));
  if (String(pw).length < 8) { msg.className = "form-msg err"; msg.textContent = "Use at least 8 characters."; return false; }
  if (pw !== pw2) { msg.className = "form-msg err"; msg.textContent = "The two passwords don't match."; return false; }
  try {
    await updatePassword(pw);
    msg.className = "form-msg ok";
    msg.textContent = "Password updated.";
    form.reset();
    return true;
  } catch (e) {
    msg.className = "form-msg err";
    msg.textContent = e.message;
    return false;
  }
}
$("pwForm").onsubmit = (e) => { e.preventDefault(); savePassword(e.currentTarget, $("pwMsg")); };
$("recForm").onsubmit = async (e) => {
  e.preventDefault();
  if (await savePassword(e.currentTarget, $("recMsg"))) { recovering = false; setTimeout(enter, 900); }
};

// ---------- sign in / out ----------
$("soSignin").onclick = () => openAuth("signin");
$("soSignup").onclick = () => openAuth("signup");
$("signOut").onclick = async () => { await signOut(); loadedFor = null; show("signedOut"); };

onAuthChange((ev) => {
  if (ev === "PASSWORD_RECOVERY") { recovering = true; show("recovery"); return; }
  if (ev === "SIGNED_OUT") { loadedFor = null; show("signedOut"); return; }
  if (ev === "SIGNED_IN" || ev === "INITIAL_SESSION" || ev === "USER_UPDATED") enter();
});
initAuth().then(enter);
