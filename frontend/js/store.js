// Knockout Kicks storefront.
// Products, settings and help pages come from the backend (Render), which reads Supabase.
// The orbit, rail, vitrine and dial code is the original site's, unchanged where possible.
import { api, loadCatalog } from "./api.js";
import { currentUser, initAuth, onAuthChange } from "./auth.js";
import { openAuth, requireSignIn, wireAccountButton } from "./auth-ui.js";
import { INDIAN_STATES, debounce, esc, initTheme, inr, notify, pad, src, srcs } from "./ui.js";
import { accSVG, garmentSVG, setHands, shoeSVG, watchSVG } from "./art.js";

const START_HASH = location.hash || "";
initTheme(document.getElementById("modeBtn"));
initAuth();
wireAccountButton(document.getElementById("acctBtn"));

/* =====================================================================
   CATALOGUE
   ===================================================================== */
const waking = document.getElementById("waking");
let CAT;
try {
  CAT = await loadCatalog({
    onWaking: () => (waking.hidden = false),
    onFresh: () => showUpdateBar(),
  });
} catch (e) {
  waking.hidden = false;
  waking.querySelector("h3").textContent = "The shop can't be reached right now";
  waking.querySelector("p").textContent = e.message + " You can still order by messaging us on WhatsApp.";
  waking.querySelector(".spin").hidden = true;
  const retry = waking.querySelector("#wakingRetry");
  retry.hidden = false;
  retry.onclick = () => location.reload();
  throw e;
}
waking.hidden = true;

function showUpdateBar() {
  const b = document.createElement("div");
  b.className = "updbar";
  b.innerHTML = `<span>New stock and prices are in.</span><button type="button">Refresh</button>`;
  b.querySelector("button").onclick = () => location.reload();
  document.body.appendChild(b);
}

const SET = CAT.settings || {};
const HEX = /^#[0-9a-f]{3}([0-9a-f]{3})?$/i;
function lum(hex){ let h=hex.replace("#",""); if(h.length===3) h=h.split("").map(x=>x+x).join(""); const n=parseInt(h,16); return (0.299*(n>>16)+0.587*((n>>8)&255)+0.114*(n&255))/255; }
const pic = s => `<img class="ph" src="${s}" alt="" loading="lazy" decoding="async" draggable="false">`;
// the 480 px photo copy, for cards, thumbnails, the bag and search
const sm = (p) => (p.thumb ? { ...p, img: p.thumb } : p);
/** colours from the database → drawing colours. Text is escaped; `raw` keeps the real name for orders. */
const colourList = (cs) => (Array.isArray(cs) ? cs : []).map((c) => {
  const o = {};
  for (const [k, v] of Object.entries(c || {})) o[k] = typeof v === "string" ? esc(v) : v;
  o.raw = String(c?.n ?? "");
  if (!HEX.test(String(c?.c || ""))) o.c = "#8A8D93";
  return o;
});
const common = (r) => ({
  id: r.id, slug: r.slug, dept: r.dept, sub: r.sub || "", subName: esc(r.subName || ""), rawName: r.name,
  price: r.price, mrp: r.mrp, tag: r.tag ? esc(r.tag) : null, tagKind: r.tagKind, deal: !!r.deal, offerPct: r.offerPct || 0,
  soldOut: r.inStock === false,
  search: [r.name, r.brand, r.colourway, r.subName, r.description, r.condition, r.spec, r.printText,
    ...(r.colours || []).map((c) => c && c.n), ...(r.sizes || [])].filter(Boolean).join(" ").toLowerCase(),
});
const rows = (d) => CAT.products.filter((r) => r.dept === d);

/* ---------- sneakers ---------- */
const P = rows("sneakers").map((r) => ({
  ...common(r),
  brand: esc(r.brand || r.subName || ""), name: esc(r.name), cw: esc(r.colourway || ""), img: src(r.image), thumb: src(r.image, "sm"),
  cond: esc(r.condition || ""), desc: esc(r.description || ""), realPics: srcs(r.conditionPhotos),
  realPicsSm: (r.conditionPhotos || []).map((u) => src(u, "sm")).filter(Boolean),
  sizes: r.sizes && r.sizes.length ? r.sizes : null,
  tagShort: r.deal ? `−${r.offerPct}% · Deal of the week` : r.tag ? esc(r.tag) : null,
}));
const SIZES = ["6","7","8","9","10","11","12"];
const DI = P.findIndex((p) => p.deal);
const DEAL = DI < 0 ? { i: 0, pct: 0, none: true } : { i: DI, pct: P[DI].offerPct };

/* ---------- clothing ---------- */
const CLOTHES = rows("clothing").map((r) => {
  const pr = r.printText ? esc(r.printText) : null;
  const cols = colourList(r.colours);
  if (!cols.length) cols.push({ n: "Black", raw: "Black", c: "#1C1D21" });
  const p = {
    ...common(r), dept: "clothing", cat: esc(r.subName || "Clothing"), kind: (r.style || "hoodie").toLowerCase(),
    name: esc(r.name), desc: esc(r.description || ""), sizes: r.sizes.length ? r.sizes : undefined, sizeLabel: esc(r.sizeLabel || "Size"),
    views: ["Front", "Back"],
    colors: cols.map((c) => ({ ...c, print: c.print || pr || undefined, ink: c.ink || (lum(c.c) > .55 ? "#1C1D21" : "#F2EEE4") })),
    front: srcs(r.photos), back: srcs(r.photosBack),
    frontSm: (r.photos || []).map((u) => src(u, "sm")).filter(Boolean), backSm: (r.photosBack || []).map((u) => src(u, "sm")).filter(Boolean),
  };
  if (p.front.length && !p.back.length) p.views = null;
  p.draw = (ci, o) => { const back = o.side === "back" && p.back.length; const set = o.small ? (back ? p.backSm : p.frontSm) : (back ? p.back : p.front); return set.length ? pic(set[Math.min(ci, set.length - 1)]) : garmentSVG(p, ci, o.side); };
  return p;
});

/* ---------- accessories ---------- */
const ACCS = rows("accessories").map((r) => {
  const cols = colourList(r.colours);
  const p = {
    ...common(r), dept: "accessories", cat: esc(r.subName || "Accessories"), kind: (r.style || "tophandle").toLowerCase(),
    name: esc(r.name), desc: esc(r.description || ""), sizes: r.sizes.length ? r.sizes : undefined, sizeLabel: esc(r.sizeLabel || "Size"),
    colors: cols.length ? cols : [{ n: "Black", raw: "Black", c: "#1C1C1E" }], photos: srcs(r.photos),
    photosSm: (r.photos || []).map((u) => src(u, "sm")).filter(Boolean),
  };
  p.draw = (ci, o = {}) => { const set = o.small ? p.photosSm : p.photos; return set.length ? pic(set[Math.min(ci, set.length - 1)]) : accSVG(p, ci); };
  return p;
});

/* ---------- watches ---------- */
const WATCHES = rows("watches").map((r) => {
  const st = (r.style || "plain").toLowerCase();
  const dials = colourList(r.colours);
  const p = {
    ...common(r), dept: "watches", cat: esc(r.subName || "Watches"), sizeLabel: "Strap", name: esc(r.name), spec: esc(r.spec || ""),
    desc: esc(r.description || "Movement, case and strap details."), sizes: r.sizes.length ? r.sizes : ["Leather"],
    caseC: HEX.test(r.caseColour || "") ? r.caseColour : "#C9CCD2", strapC: HEX.test(r.strapColour || "") ? r.strapColour : "#3A2A1E",
    bezel: st === "diver" ? "#16171A" : st === "gmt" ? "#B3202A" : undefined, bezel2: st === "gmt" ? "#1F3B78" : undefined,
    chrono: st === "chrono", date: st === "diver" || st === "gmt",
    colors: (dials.length ? dials : [{ n: "Black dial", raw: "Black dial", c: "#141518" }]).map((d) => (lum(d.c) > .55 && !d.ix ? { ...d, ix: "#2A2A2A", sub: d.sub || "#1A1A1A" } : d)),
    photos: srcs(r.photos), photosSm: (r.photos || []).map((u) => src(u, "sm")).filter(Boolean),
  };
  if (p.colors.every((d) => d.ix && lum(d.c) > .55)) p.acc = "#1A1A1A";
  p.draw = (ci, o) => { const set = o.small ? p.photosSm : p.photos; return set.length ? pic(set[Math.min(ci, set.length - 1)]) : watchSVG(p, ci, o.size); };
  return p;
});

/* ---------- lookups ---------- */
const BY_ID = new Map();
P.forEach((p, i) => { p.dept = "sneakers"; BY_ID.set(p.id, { list: "s", i, p }); });
CLOTHES.forEach((p, i) => BY_ID.set(p.id, { list: "c", i, p }));
ACCS.forEach((p, i) => BY_ID.set(p.id, { list: "a", i, p }));
WATCHES.forEach((p, i) => BY_ID.set(p.id, { list: "w", i, p }));
const BY_SLUG = new Map([...BY_ID.values()].map((e) => [e.p.slug, e]));
const DEPT_LISTS = { sneakers: P, clothing: CLOTHES, accessories: ACCS, watches: WATCHES };
const SUBS = Object.fromEntries((CAT.departments || []).map((d) => [d.id, d.subcategories || []]));
const thumbOf = (e, ci = 0, size) => (e.list === "s" ? shoeSVG(sm(e.p)) : e.p.draw(ci, { side: "front", small: true, size: size || (e.p.sizes && e.p.sizes[0]) }));
const DELIVERY = esc(SET.delivery_time || "7 to 12 days, anywhere in India");
const PAYMENT = esc(SET.payment_methods || "UPI, card or bank transfer");
const metaDL = () => `<dl class="qv-meta"><dt>Delivery</dt><dd>${DELIVERY}</dd><dt>Payment</dt><dd>${PAYMENT}</dd></dl>`;

/* ---------- wishlist + share buttons (used inside product views) ---------- */
let WISH = new Set();
const HEART = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" aria-hidden="true"><path d="M12 20s-7-4.4-9.2-9A5 5 0 0 1 12 6a5 5 0 0 1 9.2 5C19 15.6 12 20 12 20Z"/></svg>`;
const heartBtn = (id) => `<button type="button" class="wishbtn${WISH.has(id) ? " on" : ""}" data-wish="${id}" aria-pressed="${WISH.has(id)}">${HEART}<span>${WISH.has(id) ? "Saved" : "Save"}</span></button>`;
const shareBtn = (slug) => `<button type="button" class="wishbtn" data-share="${esc(slug)}"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" aria-hidden="true"><path d="M4 12v7a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-7M12 3v13M7 8l5-5 5 5"/></svg><span>Share</span></button>`;
function paintHearts() {
  document.querySelectorAll("[data-wish]").forEach((b) => {
    const on = WISH.has(b.dataset.wish);
    b.classList.toggle("on", on);
    b.setAttribute("aria-pressed", on);
    const s = b.querySelector("span"); if (s) s.textContent = on ? "Saved" : "Save";
  });
}
async function toggleWish(id) {
  if (!(await requireSignIn("Sign in to save pieces to your wishlist."))) return;
  const on = WISH.has(id);
  on ? WISH.delete(id) : WISH.add(id);
  paintHearts();
  try {
    await api(`/api/wishlist/${id}`, { method: on ? "DELETE" : "PUT", auth: true });
    notify(on ? "Removed from your wishlist" : "Saved to your wishlist");
  } catch (err) {
    on ? WISH.add(id) : WISH.delete(id);
    paintHearts();
    notify(err.message, "err");
  }
}
async function share(slug) {
  const e = BY_SLUG.get(slug);
  const url = `${location.origin}${location.pathname}#p/${slug}`;
  const title = e ? `${e.p.rawName} · Knockout Kicks` : "Knockout Kicks";
  try {
    if (navigator.share) return await navigator.share({ title, url });
    await navigator.clipboard.writeText(url);
    notify("Link copied");
  } catch {}
}
document.addEventListener("click", (e) => {
  const w = e.target.closest("[data-wish]");
  if (w) { e.stopPropagation(); toggleWish(w.dataset.wish); return; }
  const s = e.target.closest("[data-share]");
  if (s) { e.stopPropagation(); share(s.dataset.share); }
});

/* ---- original site code (lines 837-946) ---- */
/* ---------- state ---------- */
let target = 0, pos = 0, dragging = false;
let selSize = null;

/* ---------- orbit ---------- */
const stage = document.getElementById("stage"), shoesEl = document.getElementById("shoes");
const ring = document.getElementById("ring");
const nodes = P.map((p,i)=>{
  const d = document.createElement("div");
  d.className="shoe"; d.innerHTML = shoeSVG(p)+'<div class="shadow"></div>';
  d.addEventListener("click",e=>{ if(moved) return; if(i===Math.round(pos)) openQV(i); else goTo(i); });
  shoesEl.appendChild(d); return d;
});
let G = {};
function measure(){
  const W = stage.clientWidth, H = stage.clientHeight, mobile = W<720;
  const A = mobile ? {x:W*0.5,y:H*0.6} : {x:W*0.52,y:H*0.52};
  const C = mobile ? {x:W*1.05,y:H*1.5} : {x:W*1.0,y:H*1.75};
  const R = Math.hypot(A.x-C.x,A.y-C.y), th0 = Math.atan2(A.y-C.y,A.x-C.x);
  const spacing = mobile ? Math.max(150,W*0.42) : Math.min(380,Math.max(220,W*0.27));
  const sw = mobile ? W*0.66 : Math.min(460,W*0.36);
  G = {W,H,C,R,th0,step:spacing/R,sw,mobile};
  ring.setAttribute("cx",C.x); ring.setAttribute("cy",C.y); ring.setAttribute("r",R);
  document.getElementById("track").setAttribute("viewBox",`0 0 ${W} ${H}`);
  document.getElementById("track").setAttribute("width",W); document.getElementById("track").setAttribute("height",H);
  needsRender = true;
}
function render(){
  nodes.forEach((n,i)=>{
    const d = i-pos, ad = Math.abs(d);
    if(ad>3.2){ if(n.style.display!=="none") n.style.display="none"; return; }
    if(n.style.display==="none") n.style.display="";
    const th = G.th0 + d*G.step;
    const x = G.C.x + G.R*Math.cos(th), y = G.C.y + G.R*Math.sin(th);
    const s = Math.max(0.35, 1 - 0.3*ad);
    const w = G.sw;
    n.style.width = w+"px";
    n.style.transform = `translate(${x-w/2}px,${y-w*0.21}px) scale(${s}) rotate(${(-d*7).toFixed(2)}deg)`;
    n.style.opacity = Math.max(0, 1 - Math.max(0,ad-0.3)*0.38).toFixed(3);
    n.style.zIndex = 40 - Math.round(ad*10);
    n.style.filter = ad>1.4 ? `blur(${((ad-1.4)*2.2).toFixed(1)}px)` : "none";
    n.style.pointerEvents = ad>2.6 ? "none" : "auto";
  });
  const wheel = document.getElementById("wheel");
  wheel.style.backgroundPosition = `0 0, ${(-pos*46).toFixed(1)}px 0`;
  document.getElementById("wdot").style.transform = `translateX(${((P.length>1?pos/(P.length-1):.5)-.5)*120}px)`;
}
let shown = -1;
function updateInfo(){
  const i = Math.max(0,Math.min(P.length-1,Math.round(pos)));
  if(i===shown) return; shown = i; selSize = null;
  const p = P[i];
  const el = document.getElementById("info");
  el.innerHTML = `<div class="swap"><div class="idx">${pad(i+1)} / ${pad(P.length)} · ${(p.brand||"").toUpperCase()}</div>
    <h1>${p.name}</h1><div class="cw">${p.cw}</div>
    ${p.soldOut?`<span class="dealchip sold">Sold out</span>`:p.tag?`<span class="dealchip ${p.tagKind||""}">${p.tag}</span>`:""}<div class="price">${inr(p.price)}${p.mrp?`<s>${inr(p.mrp)}</s>`:""}</div>
    <button class="textlink" id="vd">View details <span aria-hidden="true">→</span></button></div>`;
  document.getElementById("vd").onclick = ()=>openQV(i);
  document.getElementById("wheel").setAttribute("aria-valuenow",i+1);
  renderSizes();
}
function renderSizes(){
  const box = document.getElementById("sizes");
  box.innerHTML = ((P[shown]&&P[shown].sizes)||SIZES).map(s=>`<button class="sz${selSize==s?" on":""}" data-s="${esc(s)}"${P[shown]&&P[shown].soldOut?" disabled":""}>${esc(s)}</button>`).join("");
  box.querySelectorAll(".sz").forEach(b=>b.onclick=()=>{
    selSize = b.dataset.s; renderSizes();
    addToBag(shown, selSize);
  });
}
let lastPos = -1, needsRender = true;
function loop(){
  if(!dragging){
    const dlt = target-pos;
    pos += Math.abs(dlt)<0.001 ? dlt : dlt*0.12;
  }
  const busy = document.querySelector(".qv.open, .drawer.open") || document.hidden;
  if(!busy && (dragging || Math.abs(pos-lastPos)>1e-4 || needsRender)){ render(); updateInfo(); lastPos=pos; needsRender=false; }
  requestAnimationFrame(loop);
}
function goTo(i){ target = Math.max(0,Math.min(P.length-1,i)); }

/* drag: stage and wheel */
let sx=0, sp=0, moved=false, per=1;
function startDrag(e,perPx){
  dragging=true; moved=false; sx=e.clientX; sp=pos; per=perPx;
  e.currentTarget.setPointerCapture?.(e.pointerId);
}
function moveDrag(e){
  if(!dragging) return;
  const dx = e.clientX-sx; if(Math.abs(dx)>5) moved=true;
  let np = sp - dx/per;
  if(np<0) np = np*0.3; if(np>P.length-1) np = (P.length-1)+(np-(P.length-1))*0.3;
  pos = np;
}
function endDrag(){ if(!dragging) return; dragging=false; target = Math.max(0,Math.min(P.length-1,Math.round(pos))); setTimeout(()=>moved=false,0); }
const wheel = document.getElementById("wheel");
wheel.addEventListener("pointerdown",e=>startDrag(e,46));
wheel.addEventListener("pointermove",moveDrag);
wheel.addEventListener("pointerup",endDrag); wheel.addEventListener("pointercancel",endDrag);
stage.addEventListener("pointerdown",e=>{ if(e.target.closest(".info button")) return; startDrag(e,G.mobile?170:260); });
window.addEventListener("pointermove",e=>{ if(dragging) moveDrag(e); });
window.addEventListener("pointerup",endDrag);
let wheelLock=0;
stage.addEventListener("wheel",e=>{
  const d = Math.abs(e.deltaX)>Math.abs(e.deltaY)?e.deltaX:0;
  if(!d) return; e.preventDefault();
  const now=Date.now(); if(now-wheelLock<260) return; wheelLock=now;
  goTo(Math.round(target)+(d>0?1:-1));
},{passive:false});
[stage,wheel].forEach(el=>el.addEventListener("keydown",e=>{
  if(e.key==="ArrowRight"){goTo(target+1);e.preventDefault();}
  if(e.key==="ArrowLeft"){goTo(target-1);e.preventDefault();}
  if(e.key==="Enter"&&e.target===stage) openQV(Math.round(pos));
}));

/* =====================================================================
   BAG: kept in this browser, and in your account when signed in
   ===================================================================== */
const BAG_KEY = "kk-bag-v1";
let bag = [];
try { bag = (JSON.parse(localStorage.getItem(BAG_KEY) || "[]") || []).filter((l) => l && BY_ID.has(l.pid)).map((l) => ({ pid: l.pid, size: String(l.size || ""), colour: String(l.colour || ""), qty: Math.min(10, Math.max(1, l.qty | 0 || 1)) })); } catch {}
const saveLocal = () => { try { localStorage.setItem(BAG_KEY, JSON.stringify(bag)); } catch {} };
const pushServer = debounce(async () => {
  if (!currentUser()) return;
  try { await api("/api/cart", { method: "PUT", auth: true, body: { items: bag.map((l) => ({ productId: l.pid, size: l.size, colour: l.colour, qty: l.qty })) } }); }
  catch (e) { console.warn("Bag not saved to account:", e.message); }
}, 700);
const bagCount = () => bag.reduce((s, l) => s + l.qty, 0);
function paintBadge(pop) {
  const b = document.getElementById("badge"), n = bagCount();
  b.textContent = n; b.dataset.n = n;
  if (pop) { b.classList.add("pop"); setTimeout(() => b.classList.remove("pop"), 250); }
}
function bagChanged(pop) { saveLocal(); pushServer(); renderBag(); paintBadge(pop); }
function lineInfo(l) {
  const e = BY_ID.get(l.pid); if (!e) return null;
  const p = e.p;
  let ci = 0, meta;
  if (e.list === "s") {
    const used = p.cond && !/^(brand\s*)?new/i.test(p.cond.replace(/&amp;/g, "&"));
    meta = [p.brand, l.size ? `UK ${esc(l.size)}` : "", used ? p.cond : ""].filter(Boolean).join(" · ");
  } else {
    ci = Math.max(0, p.colors.findIndex((c) => c.raw === l.colour));
    meta = [l.colour ? esc(l.colour) : "", l.size ? (e.list === "w" ? `${esc(l.size)} strap` : esc(l.size)) : ""].filter(Boolean).join(" · ");
  }
  return { e, p, meta, thumb: thumbOf(e, ci, l.size), total: p.price * l.qty };
}
let toastT;
function addLine(pid, size, colour) {
  const e = BY_ID.get(pid); if (!e) return;
  if (e.p.soldOut) { notify(`${e.p.rawName} is sold out right now.`, "err"); return; }
  size = String(size ?? ""); colour = String(colour ?? "");
  const k = bag.find((l) => l.pid === pid && l.size === size && l.colour === colour);
  if (k) k.qty = Math.min(10, k.qty + 1); else bag.push({ pid, size, colour, qty: 1 });
  bagChanged(true);
  const info = lineInfo({ pid, size, colour, qty: 1 });
  document.getElementById("toastMsg").innerHTML = `${info.p.name}${info.meta ? ", " + info.meta : ""} added to your bag`;
  const t = document.getElementById("toast"); t.classList.add("show");
  clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove("show"), 3200);
}
function addToBag(i, size) { addLine(P[i].id, size, ""); }
function renderBag() {
  const L = document.getElementById("bagList");
  const lines = bag.map((l, k) => ({ l, k, info: lineInfo(l) })).filter((x) => x.info);
  if (!lines.length) L.innerHTML = `<div class="bag-empty">Your bag is empty. Pick a size on anything you like to add it.</div>`;
  else L.innerHTML = lines.map(({ l, k, info }) => `<div class="bag-item"><div class="pic">${info.thumb}</div><div><b>${info.p.name}</b><small>${info.meta}</small>${info.p.soldOut ? `<small class="warn">Sold out. Please remove it.</small>` : ""}
      <div class="qty"><button type="button" class="qbtn" data-k="${k}" data-d="-1" aria-label="One less">−</button><span aria-label="Quantity">${l.qty}</span><button type="button" class="qbtn" data-k="${k}" data-d="1" aria-label="One more">+</button><button type="button" class="rm" data-k="${k}">Remove</button></div></div>
      <div style="font-weight:700">${inr(info.total)}</div></div>`).join("");
  L.querySelectorAll(".rm").forEach((r) => (r.onclick = () => { bag.splice(+r.dataset.k, 1); bagChanged(); }));
  L.querySelectorAll(".qbtn").forEach((b) => (b.onclick = () => {
    const l = bag[+b.dataset.k]; if (!l) return;
    l.qty += +b.dataset.d;
    if (l.qty < 1) bag.splice(+b.dataset.k, 1); else l.qty = Math.min(10, l.qty);
    bagChanged();
  }));
  setHands(L);
  const total = lines.reduce((s, x) => s + x.info.total, 0);
  document.getElementById("subtotal").textContent = inr(total);
  document.getElementById("coTotal").textContent = inr(total);
}
const drawer = document.getElementById("drawer");
function showPane(name) {
  ["paneBag", "paneCheckout", "paneDone"].forEach((id) => (document.getElementById(id).hidden = id !== name));
  document.getElementById("drawerTitle").textContent = { paneBag: "Your bag", paneCheckout: "Checkout", paneDone: "Order placed" }[name];
}
function openBag() { showPane("paneBag"); renderBag(); drawer.classList.add("open"); document.getElementById("scrim").classList.add("open"); document.getElementById("drawerClose").focus(); }
function closeBag() { drawer.classList.remove("open"); document.getElementById("scrim").classList.remove("open"); }
document.getElementById("bagBtn").onclick = openBag;
document.getElementById("toastView").onclick = () => { document.getElementById("toast").classList.remove("show"); closeQV(); closePV(); openBag(); };
document.getElementById("drawerClose").onclick = closeBag;
document.getElementById("scrim").onclick = closeBag;

/* ---------- checkout ---------- */
let PROFILE = null;
const coForm = document.getElementById("paneCheckout");
coForm.querySelector("[name=state]").innerHTML = `<option value="">Select state</option>` + INDIAN_STATES.map((s) => `<option>${esc(s)}</option>`).join("");
const GUEST_KEY = "kk-guest-details";
function fillCheckout() {
  const u = currentUser();
  let d = {};
  if (u && PROFILE) d = { name: PROFILE.full_name, phone: PROFILE.phone, address_line1: PROFILE.address_line1, address_line2: PROFILE.address_line2, city: PROFILE.city, state: PROFILE.state, pincode: PROFILE.pincode, email: u.email };
  else { try { d = JSON.parse(localStorage.getItem(GUEST_KEY) || "{}"); } catch {} if (u) d.email = u.email; }
  for (const [k, v] of Object.entries(d)) { const f = coForm.elements[k]; if (f && v && !f.value) f.value = v; }
  coForm.querySelector("#coWho").innerHTML = u
    ? `Signed in as <b>${esc(u.email)}</b>. You can track this order in <a href="account.html#orders">My account</a>.`
    : `Ordering as a guest. <button type="button" class="linkbtn" id="coSignin">Sign in</button> to track your order and save these details.`;
  coForm.querySelector("#coSave").hidden = !u;
  coForm.querySelector("#coEmailRow").hidden = !!u;
  coForm.querySelector("#coSignin")?.addEventListener("click", async () => { if (await openAuth("signin", "Sign in to track this order.")) { await loadProfile(); fillCheckout(); } });
}
document.getElementById("checkout").onclick = () => {
  const note = document.getElementById("coNote");
  const lines = bag.map(lineInfo).filter(Boolean);
  if (!lines.length) { note.textContent = "Your bag is empty. Add a pair first."; return; }
  if (lines.some((x) => x.p.soldOut)) { note.textContent = "Something in your bag is sold out. Please remove it first."; return; }
  showPane("paneCheckout"); fillCheckout();
  setTimeout(() => coForm.querySelector("input:not([value]), input")?.focus(), 50);
};
document.getElementById("coBack").onclick = () => showPane("paneBag");
function whatsappFallback(customer, noteText) {
  const lines = bag.map((l, k) => { const x = lineInfo(l); return x ? `${k + 1}. ${x.p.rawName}${x.meta ? ` (${x.meta.replace(/<[^>]*>/g, "").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;/g, "'")})` : ""}${l.qty > 1 ? ` × ${l.qty}` : ""} - ${inr(x.total)}` : null; }).filter(Boolean);
  const total = bag.reduce((s, l) => s + (lineInfo(l)?.total || 0), 0);
  const msg = ["Hi Knockout Kicks! I'd like to order:", "", ...lines, "", `Total: ${inr(total)}`, "", `Name: ${customer.name || ""}`, `Phone: ${customer.phone || ""}`,
    `Address: ${[customer.address_line1, customer.address_line2, customer.city, customer.state, customer.pincode].filter(Boolean).join(", ")}`, noteText ? `Note: ${noteText}` : "", "Payment (UPI / Card / Bank transfer):"].filter((x) => x !== "" || true);
  return `https://wa.me/${ORDER_WA}?text=${encodeURIComponent(msg.join("\n"))}`;
}
coForm.onsubmit = async (e) => {
  e.preventDefault();
  const msg = document.getElementById("coMsg");
  const f = Object.fromEntries(new FormData(coForm));
  const customer = { name: f.name?.trim(), phone: f.phone?.trim(), email: f.email?.trim() || "", address_line1: f.address_line1?.trim(), address_line2: f.address_line2?.trim() || "", city: f.city?.trim(), state: f.state, pincode: f.pincode?.trim() };
  const problems = [];
  if (!customer.name || customer.name.length < 2) problems.push("your name");
  if ((customer.phone || "").replace(/\D/g, "").length < 10) problems.push("a 10-digit phone number");
  if (!customer.address_line1 || customer.address_line1.length < 4) problems.push("your address");
  if (!customer.city) problems.push("your city");
  if (!customer.state) problems.push("your state");
  if (!/^\d{6}$/.test(customer.pincode || "")) problems.push("a 6-digit PIN code");
  if (problems.length) { msg.className = "form-msg err"; msg.textContent = "Please add " + problems.join(", ") + "."; return; }
  const btn = coForm.querySelector("button[type=submit]"); const label = btn.innerHTML;
  btn.disabled = true; btn.innerHTML = '<span class="spin"></span>'; msg.className = "form-msg"; msg.textContent = "";
  if (!currentUser()) { try { localStorage.setItem(GUEST_KEY, JSON.stringify({ ...customer, email: customer.email })); } catch {} }
  try {
    const r = await api("/api/orders", { method: "POST", timeout: 70000, body: { items: bag.map((l) => ({ productId: l.pid, size: l.size, colour: l.colour, qty: l.qty })), customer, note: f.note?.trim() || "", saveToProfile: !!f.save } });
    bag = []; saveLocal(); renderBag(); paintBadge();
    if (currentUser() && f.save) loadProfile();
    const o = r.order;
    document.getElementById("doneBody").innerHTML = `<div class="done-tick"><svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="3"><path d="m5 12 5 5 9-10"/></svg></div>
      <span class="label">Order number</span><div class="ordno">${esc(o.orderNumber)}</div>
      <p>Total <b>${inr(o.subtotal)}</b>. Send it to us on WhatsApp now so we can confirm stock, delivery and payment.</p>
      ${r.whatsappUrl ? `<a class="checkout wa" href="${esc(r.whatsappUrl)}" target="_blank" rel="noopener">Send order on WhatsApp</a>` : ""}
      ${currentUser() ? `<a class="linkbtn" href="account.html#orders">Track it in My account →</a>` : `<p class="fine">Tip: create an account next time to track orders online.</p>`}`;
    showPane("paneDone");
  } catch (err) {
    if (!err.status || err.status >= 500 || err.status === 429) {
      msg.className = "form-msg err";
      msg.innerHTML = `${esc(err.message)} <a href="${esc(whatsappFallback(customer, f.note))}" target="_blank" rel="noopener">Send your order on WhatsApp instead →</a>`;
    } else { msg.className = "form-msg err"; msg.textContent = err.message; }
  } finally { btn.disabled = false; btn.innerHTML = label; }
};

/* ---------- account sync ---------- */
let syncedFor = null;
async function loadProfile() { if (!currentUser()) { PROFILE = null; return; } try { PROFILE = (await api("/api/me", { auth: true })).profile; } catch {} }
async function loadWishlist() {
  WISH = new Set();
  if (currentUser()) { try { (await api("/api/wishlist", { auth: true })).items.forEach((p) => WISH.add(p.id)); } catch {} }
  paintHearts();
}
async function syncBag() {
  try {
    const { items } = await api("/api/cart", { auth: true });
    const merged = items.filter((i) => BY_ID.has(i.productId)).map((i) => ({ pid: i.productId, size: i.size || "", colour: i.colour || "", qty: i.qty }));
    let added = false;
    for (const l of bag) {
      const k = merged.find((m) => m.pid === l.pid && m.size === l.size && m.colour === l.colour);
      if (k) { if (l.qty > k.qty) { k.qty = l.qty; added = true; } } else { merged.push(l); added = true; }
    }
    bag = merged; saveLocal(); renderBag(); paintBadge();
    if (added) pushServer();
  } catch (e) { console.warn("Couldn't load saved bag:", e.message); }
}
function onSignedIn() {
  const u = currentUser(); if (!u || syncedFor === u.id) return;
  syncedFor = u.id;
  syncBag(); loadWishlist(); loadProfile();
  paintAuthLinks();
}
function paintAuthLinks() {
  const u = currentUser();
  const s = document.getElementById("utilSignin");
  s.textContent = u ? "My account" : "Sign in";
  document.getElementById("utilJoin").hidden = !!u;
}
onAuthChange((ev) => {
  if (ev === "SIGNED_IN" || ev === "INITIAL_SESSION") onSignedIn();
  if (ev === "SIGNED_OUT") { syncedFor = null; bag = []; saveLocal(); renderBag(); paintBadge(); WISH = new Set(); paintHearts(); PROFILE = null; paintAuthLinks(); }
});
initAuth().then(() => { if (currentUser()) onSignedIn(); paintAuthLinks(); });
document.getElementById("utilSignin").onclick = async (e) => { e.preventDefault(); await initAuth(); if (currentUser()) location.href = "account.html"; else openAuth("signin"); };
document.getElementById("utilJoin").onclick = (e) => { e.preventDefault(); openAuth("signup"); };
document.getElementById("utilTrack").onclick = async (e) => { e.preventDefault(); await initAuth(); if (currentUser()) location.href = "account.html#orders"; else if (await openAuth("signin", "Sign in to see and track your orders.")) location.href = "account.html#orders"; };

/* =====================================================================
   QUICK VIEW (sneakers)
   ===================================================================== */
let qi = 0, qSize = null;
const qvEl = document.getElementById("qv");
function openQV(i){ qi=i; qSize=null; drawQV(); qvEl.classList.add("open"); document.getElementById("qvClose").focus(); }
function closeQV(){ qvEl.classList.remove("open"); }
function drawQV(){
  const p = P[qi];
  if(qSize==null && p.sizes && p.sizes.length===1) qSize=p.sizes[0];
  const s = document.getElementById("qvShoe");
  const showMain=()=>{ s.classList.remove("enter","real"); s.innerHTML = shoeSVG(p)+'<div class="shoe"><div class="shadow" style="position:static"></div></div>'; void s.offsetWidth; s.classList.add("enter"); };
  showMain();
  const rp=document.getElementById("qvReal"), pics=p.realPics||[];
  rp.innerHTML = pics.length ? `<span class="label">Real photos of this pair · ${pics.length}</span><div class="rp-row"><button class="rp on" data-r="-1" aria-label="Product photo">${shoeSVG(sm(p))}</button>${pics.map((u,k)=>`<button class="rp" data-r="${k}" aria-label="Condition photo ${k+1}"><img src="${(p.realPicsSm||[])[k]||u}" alt="" loading="lazy" decoding="async"></button>`).join("")}</div>` : "";
  rp.querySelectorAll(".rp").forEach(b=>b.onclick=()=>{ const r=+b.dataset.r; rp.querySelectorAll(".rp").forEach(x=>x.classList.toggle("on",x===b));
    if(r<0) return showMain();
    s.classList.remove("enter"); s.classList.add("real"); s.innerHTML=`<a href="${pics[r]}" target="_blank" rel="noopener" title="Open full size"><img class="realimg" src="${pics[r]}" alt="Actual condition photo ${r+1} of ${p.name}"></a>`; });
  document.getElementById("qvCount").textContent = `${pad(qi+1)} / ${pad(P.length)}`;
  document.getElementById("thumbs").innerHTML = P.map((x,k)=>`<button class="thumb${k===qi?" on":""}" data-k="${k}" aria-label="${x.name}">${shoeSVG(sm(x))}</button>`).join("");
  document.querySelectorAll(".thumb").forEach(t=>t.onclick=()=>{qi=+t.dataset.k;qSize=null;drawQV();});
  const sizes = p.sizes||SIZES;
  document.getElementById("qvInfo").innerHTML = `
    <div class="brand">${p.brand} · ${pad(qi+1)} / ${pad(P.length)}</div>
    <h2>${p.name}</h2>
    ${p.soldOut?`<span class="dealchip sold">Sold out</span>`:p.tag?`<span class="dealchip ${p.tagKind||""}">${p.tag}</span>`:""}<div class="price">${inr(p.price)}${p.mrp?` <s style="color:var(--muted);font-weight:500;font-size:14px">${inr(p.mrp)}</s>`:""}</div>
    ${p.cond?`<span class="cond ${/^(brand\s*)?new/i.test(p.cond.replace(/&amp;/g,"&"))?"new":"used"}">${p.cond}</span>`:""}
    ${p.cw||p.desc?`<p>${[p.cw,p.desc].filter(Boolean).join(". ")}</p>`:""}
    <div class="sz-head"><span class="label">Shoe size (UK)</span><span class="label" id="qvSel">${qSize?("UK "+esc(qSize)):"Select a size"}</span></div>
    <div class="grid-sizes" id="qvSizes">${sizes.map(z=>`<button class="sz${qSize===z?" on":""}" data-s="${esc(z)}"${p.soldOut?" disabled":""}>${esc(z)}</button>`).join("")}</div>
    <button class="addbtn" id="qvAdd" ${qSize&&!p.soldOut?"":"disabled"}>${p.soldOut?"Sold out":"Add to bag"}</button>
    <div class="qv-actions">${heartBtn(p.id)}${shareBtn(p.slug)}</div>
    <div class="qv-links"><button class="textlink" id="qvBag">View bag →</button></div>
    ${metaDL()}`;
  document.querySelectorAll("#qvSizes .sz").forEach(b=>b.onclick=()=>{ qSize=b.dataset.s; document.querySelectorAll("#qvSizes .sz").forEach(x=>x.classList.toggle("on",x===b)); document.getElementById("qvSel").textContent="UK "+qSize; const a=document.getElementById("qvAdd"); a.disabled=false; a.classList.remove("done"); a.textContent="Add to bag"; });
  document.getElementById("qvAdd").onclick=()=>{
    const a=document.getElementById("qvAdd"); if(!qSize||p.soldOut) return;
    a.innerHTML='<span class="spin"></span>';
    setTimeout(()=>{ addToBag(qi,qSize); a.classList.add("done"); a.textContent="Added to bag"; },650);
  };
  document.getElementById("qvBag").onclick=()=>{ closeQV(); openBag(); };
}
document.getElementById("qvClose").onclick=closeQV;
qvEl.addEventListener("click",e=>{ if(e.target.id==="qv") closeQV(); });
document.getElementById("qvPrev").onclick=()=>{ qi=(qi-1+P.length)%P.length; qSize=null; drawQV(); };
document.getElementById("qvNext").onclick=()=>{ qi=(qi+1)%P.length; qSize=null; drawQV(); };
document.addEventListener("keydown",e=>{ if(e.key==="Escape"){ closeQV(); closeBag(); closeGS(); } });

/* =====================================================================
   PRODUCT VIEW (clothing, accessories, watches)
   ===================================================================== */
let pvS={p:null,ci:0,size:null,side:"front"};
function openPV(p,ci=0){
  pvS={p,ci,size:p.sizes&&p.sizes.length===1?p.sizes[0]:null,side:"front"};
  if(p.dept==="watches") pvS.size=p.sizes[0];
  drawPV(true); document.getElementById("pv").classList.add("open"); document.getElementById("pvClose").focus();
}
function closePV(){ document.getElementById("pv").classList.remove("open"); }
function drawPV(anim){
  const {p,ci,size,side}=pvS, art=document.getElementById("pvArt");
  art.classList.remove("enter"); art.innerHTML=p.draw(ci,{side,size}); if(anim){ void art.offsetWidth; art.classList.add("enter"); }
  setHands(art);
  document.getElementById("pvSides").innerHTML = p.views ? p.views.map(v=>`<button class="${side===v.toLowerCase()?"on":""}" data-v="${v.toLowerCase()}">${v}</button>`).join("") : "";
  document.querySelectorAll("#pvSides button").forEach(b=>b.onclick=()=>{pvS.side=b.dataset.v;drawPV(true);});
  const needSize = !!(p.sizes && p.sizes.length);
  const lbl = p.sizeLabel||"Size";
  document.getElementById("pvInfo").innerHTML=`
    <div class="brand">${esc(p.dept)} · ${p.cat}</div><h2>${p.name}</h2>
    ${p.soldOut?`<span class="dealchip sold">Sold out</span>`:p.tag?`<span class="dealchip ${p.tagKind||""}">${p.tag}</span>`:""}<div class="price">${inr(p.price)}${p.mrp?` <s style="color:var(--muted);font-weight:500;font-size:14px">${inr(p.mrp)}</s>`:""}</div>
    ${p.spec?`<p style="margin-bottom:6px">${p.spec}</p>`:""}<p>${p.desc}</p>
    <div class="optrow"><span class="label">Colour · ${p.colors[ci].n}</span><div class="swatches">${p.colors.map((c,k)=>`<button class="swatch${k===ci?" on":""}" style="background:${c.c}" data-k="${k}" aria-label="${c.n}"></button>`).join("")}</div></div>
    ${needSize?`<div class="optrow"><span class="label">${lbl}</span><div class="swatches">${p.sizes.map(z=>`<button class="pill-opt${size===z?" on":""}" data-z="${esc(z)}">${esc(z)}</button>`).join("")}</div></div>`:""}
    <button class="addbtn" id="pvAdd" ${p.soldOut||(needSize&&!size)?"disabled":""}>${p.soldOut?"Sold out":needSize&&!size?"Select a "+lbl.toLowerCase():"Add to bag"}</button>
    <div class="qv-actions">${heartBtn(p.id)}${shareBtn(p.slug)}</div>
    <div class="qv-links"><button class="textlink" id="pvBag">View bag →</button></div>
    ${metaDL()}`;
  document.querySelectorAll("#pvInfo .swatch").forEach(b=>b.onclick=()=>{pvS.ci=+b.dataset.k;drawPV(true);});
  document.querySelectorAll("#pvInfo .pill-opt").forEach(b=>b.onclick=()=>{pvS.size=b.dataset.z;drawPV(p.dept==="watches");});
  document.getElementById("pvAdd").onclick=()=>{
    const a=document.getElementById("pvAdd"); if(a.disabled) return;
    a.innerHTML='<span class="spin"></span>';
    setTimeout(()=>{ addLine(p.id, pvS.size||"", p.colors[pvS.ci].raw); a.classList.add("done"); a.textContent="Added to bag"; },600);
  };
  document.getElementById("pvBag").onclick=()=>{closePV();openBag();};
}
document.getElementById("pvClose").onclick=closePV;
document.getElementById("pv").addEventListener("click",e=>{ if(e.target.id==="pv") closePV(); });
document.addEventListener("keydown",e=>{ if(e.key==="Escape") closePV(); });

const tagHTML = p => p.soldOut ? `<span class="dtag sold">Sold out</span>` : p.tag ? `<span class="dtag ${p.tagKind||""}">${p.tagShort||p.tag}</span>` : "";
const priceHTML = p => `${inr(p.price)}${p.mrp?`<s>${inr(p.mrp)}</s>`:""}`;
function cardHTML(p,ci,i,list){ return `<button class="card" data-list="${list}" data-i="${i}" data-ci="${ci}">${tagHTML(p)}<div class="pic">${p.draw(ci,{side:"front",small:true,size:p.sizes&&p.sizes[0]})}</div><span class="brand">${p.cat}</span><b>${p.name}</b><small style="color:var(--muted)">${p.colors.length} colour${p.colors.length>1?"s":""}</small><div class="row"><span class="p">${priceHTML(p)}</span><span class="qvl">Quick view</span></div></button>`; }
const LISTS={c:CLOTHES,a:ACCS,w:WATCHES};
function bindCards(root){ root.querySelectorAll(".card[data-list]").forEach(c=>c.onclick=()=>openPV(LISTS[c.dataset.list][+c.dataset.i],+c.dataset.ci)); }

/* ---- original site code (lines 1328-1381) ---- */
/* ---------- CLOTHING: the rail ---------- */
const railStage=document.getElementById("railStage"), railItemsEl=document.getElementById("railItems");
const RAIL=[]; {const maxC=Math.max(...CLOTHES.map(p=>p.colors.length)); for(let k=0;k<maxC;k++) CLOTHES.forEach((p,i)=>{ if(p.colors[k]) RAIL.push({p,i,ci:k}); });}
let railEls=[], railOff=0, railHov=-1, railDrag=null, railW=0, railSP=66, railGW=150, railCopies=1, railLast=0, railPush=[];
function buildRail(){
  if(!RAIL.length){ railItemsEl.innerHTML=""; railEls=[]; return; }
  railW=railStage.clientWidth; const mob=railW<720; railSP=mob?60:84; railGW=mob?116:150;
  railCopies=Math.max(1,Math.ceil((railW+railSP*4)/(RAIL.length*railSP)));
  const total=RAIL.length*railCopies;
  railItemsEl.innerHTML=Array.from({length:total},(_,k)=>{const r=RAIL[k%RAIL.length];return `<div class="hang" data-k="${k}"><span class="tag">${inr(r.p.price)}</span><div class="turn"><div class="g">${r.p.draw(r.ci,{side:"front"})}</div></div></div>`}).join("");
  railEls=[...railItemsEl.children]; railPush=railEls.map(()=>0);
  railEls.forEach((el,k)=>{
    el.addEventListener("pointerenter",e=>{ if(e.pointerType==="mouse") setHov(k); });
    el.addEventListener("pointerleave",e=>{ if(e.pointerType==="mouse"&&railHov===k) setHov(-1); });
    el.addEventListener("click",()=>{ if(railMoved) return; const r=RAIL[k%RAIL.length]; if(railHov!==k){ setHov(k); return; } openPV(r.p,r.ci); });
  });
  const bar=document.getElementById("railBar"); bar.setAttribute("width",railW); bar.setAttribute("height",80);
  bar.innerHTML=`<defs><linearGradient id="railG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#E6E8EB"/><stop offset=".5" stop-color="#9DA1A8"/><stop offset="1" stop-color="#5D6168"/></linearGradient></defs><path d="M-10,${railY0()} Q${railW/2},${railY0()+2*railSag()} ${railW+10},${railY0()}" fill="none" stroke="url(#railG)" stroke-width="7" stroke-linecap="round"/><path d="M-10,${railY0()-1.5} Q${railW/2},${railY0()+2*railSag()-1.5} ${railW+10},${railY0()-1.5}" fill="none" stroke="#fff" stroke-opacity=".7" stroke-width="1.2"/>`;
}
const railY0=()=>22, railSag=()=>Math.min(34,railW*0.026);
function railY(x){ const u=(x-railW/2)/(railW/2); return railY0()+railSag()*(1-u*u); }
function setHov(k){
  railHov=k; railEls.forEach((el,j)=>el.classList.toggle("hov",j===k));
  const now=document.getElementById("railNow");
  if(k<0) now.innerHTML=`<span class="hint">— Hover a piece · click to look closer</span>`;
  else { const r=RAIL[k%RAIL.length]; now.innerHTML=`<b>${r.p.name}</b>${r.p.colors[r.ci].n} · ${inr(r.p.price)}`; }
}
let railMoved=false;
railStage.addEventListener("pointerdown",e=>{ railDrag={x:e.clientX,o:railOff}; railMoved=false; });
window.addEventListener("pointermove",e=>{ if(!railDrag) return; const dx=e.clientX-railDrag.x; if(Math.abs(dx)>5) railMoved=true; railOff=railDrag.o+dx; });
window.addEventListener("pointerup",()=>{ railDrag=null; setTimeout(()=>railMoved=false,0); });
railStage.addEventListener("wheel",e=>{ if(Math.abs(e.deltaX)>Math.abs(e.deltaY)){ e.preventDefault(); railOff-=e.deltaX; } },{passive:false});
function railLoop(t){
  const dt=Math.min(50,t-(railLast||t)); railLast=t;
  if(!document.getElementById("v-clothing").hidden && railEls.length){
    if(railHov<0 && !railDrag && !reduceMotion) railOff-=dt*0.028;
    const total=railEls.length*railSP;
    railEls.forEach((el,k)=>{
      let x=((k*railSP+railOff)%total+total)%total - railSP*1.5;
      // neighbours make room for the piece that turned
      let target=0;
      if(railHov>=0 && k!==railHov){
        let hx=((railHov*railSP+railOff)%total+total)%total - railSP*1.5;
        const dd=x-hx; if(Math.abs(dd)<railSP*3.2) target=Math.sign(dd)*(railGW*0.42)*(1-Math.abs(dd)/(railSP*3.4));
      }
      railPush[k]+= (target-railPush[k])*0.18; x+=railPush[k];
      const cx=x+railGW/2, y=railY(cx), slope=(railY(cx+1)-railY(cx-1))/2;
      el.style.transform=`translate(${x.toFixed(1)}px,${(y-3).toFixed(1)}px) rotate(${(Math.atan(slope)*57.3*0.6).toFixed(2)}deg)`;
    });
    document.getElementById("railProg").style.left=((((-railOff)%total+total)%total)/total*70).toFixed(1)+"%";
  }
  requestAnimationFrame(railLoop);
}
const reduceMotion = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
document.getElementById("toClothGrid").onclick=()=>document.getElementById("clothGrid").scrollIntoView({behavior:"smooth"});

/* ---------- ACCESSORIES: the vitrine ---------- */
function renderVitrine(idx){
  const v=document.getElementById("vitrine");
  v.innerHTML=idx.map((i,n)=>{ const p=ACCS[i]; return `<button class="case" data-kind="${esc(p.kind)}" data-i="${i}" style="animation-delay:${n*45}ms">${p.soldOut?'<span class="dtag sold">Sold out</span>':p.tag?`<span class="dtag ${p.tagKind||""}">${p.tag}</span>`:""}<span class="spot"></span><div class="item" style="animation-delay:${(n%5)*-0.9}s">${p.draw(0,{small:true})}${p.cat==="Sunglasses"?'<span class="glint"></span>':""}${p.cat==="Perfumes"?'<span class="mist"><i></i><i></i><i></i><i></i></span>':""}</div><div class="plinth"><div class="ptop"></div><div class="pbody"></div></div><div class="nm">${p.name}</div><div class="pr">${priceHTML(p)} · ${p.colors.length} finish${p.colors.length>1?"es":""}</div></button>`; }).join("");
  v.querySelectorAll(".case").forEach(c=>c.onclick=()=>openPV(ACCS[+c.dataset.i],0));
}

/* ---- original site code (lines 1403-1462) ---- */
/* ---------- WATCHES: the dial ---------- */
let wTarget=0, wPos=0, wShown=-1, wDrag=null;
const dial=document.getElementById("dial"), NW=WATCHES.length;
document.getElementById("dialTicks").innerHTML=Array.from({length:60},(_,i)=>{const a=i*6*Math.PI/180, maj=i%5===0, r1=maj?46.2:47.2, r2=49.2;return `<line class="${maj?"major":""}" x1="${50+r1*Math.sin(a)}" y1="${50-r1*Math.cos(a)}" x2="${50+r2*Math.sin(a)}" y2="${50-r2*Math.cos(a)}"/>`}).join("");
document.getElementById("dialMinis").innerHTML=WATCHES.map((w,i)=>`<button class="mini" data-i="${i}" aria-label="${w.name}">${w.draw(0,{size:w.sizes[0]})}</button>`).join("");
const minis=[...document.querySelectorAll("#dialMinis .mini")];
minis.forEach(m=>m.onclick=()=>{ if(wMoved) return; const i=+m.dataset.i; const cur=((Math.round(wTarget)%NW)+NW)%NW; let d=i-cur; if(d>NW/2)d-=NW; if(d<-NW/2)d+=NW; wTarget=Math.round(wTarget)+d; });
function wLayout(){
  const W=dial.clientWidth; const ticks=document.getElementById("dialTicks");
  ticks.style.transform=`rotate(${(-wPos*360/NW).toFixed(2)}deg)`;
  minis.forEach((m,i)=>{
    const a=((i-wPos)*360/NW)*Math.PI/180, R=W*0.39, mw=m.offsetWidth, mh=mw*1.5;
    const x=W/2+R*Math.sin(a)-mw/2, y=W/2-R*Math.cos(a)-mh/2;
    m.style.transform=`translate(${x.toFixed(1)}px,${y.toFixed(1)}px) rotate(${(a*57.3).toFixed(1)}deg)`;
  });
  const idx=((Math.round(wPos)%NW)+NW)%NW;
  minis.forEach((m,i)=>m.classList.toggle("on",i===idx));
  if(idx!==wShown) showWatch(idx);
}
let wStrap=null, wCi=0;
function showWatch(i){
  wShown=i; wStrap=WATCHES[i].sizes[0]; wCi=0;
  drawWatchCenter(true);
  const w=WATCHES[i];
  document.getElementById("winfo").innerHTML=`<div class="idx">${pad(i+1)} / ${pad(NW)}</div><h2>${w.name}</h2><div class="spec">${w.spec}</div><div class="price">${inr(w.price)}</div><button class="textlink" id="wDetails">View details →</button>`;
  document.getElementById("wDetails").onclick=()=>openPV(w,wCi);
  drawWSide();
}
function drawWatchCenter(anim){
  const w=WATCHES[wShown], c=document.getElementById("dialCenter");
  c.classList.remove("swap"); c.innerHTML=w.draw(wCi,{size:wStrap}); if(anim){ void c.offsetWidth; c.classList.add("swap"); }
  setHands(c);
}
function drawWSide(){
  const w=WATCHES[wShown];
  document.getElementById("wside").innerHTML=`<span class="label">Strap</span><div class="opts">${w.sizes.map(s=>`<button class="pill-opt${s===wStrap?" on":""}" data-s="${esc(s)}">${esc(s)}</button>`).join("")}</div>
   ${w.colors.length>1?`<span class="label">Dial</span><div class="opts">${w.colors.map((c,k)=>`<button class="swatch${k===wCi?" on":""}" style="background:${c.c}" data-k="${k}" aria-label="${c.n}"></button>`).join("")}</div>`:""}
   <button class="wbtn" id="wAdd"${w.soldOut?" disabled":""}>${w.soldOut?"Sold out":"Add to bag · "+inr(w.price)}</button>
   <div class="wctrl"><button class="round" id="wPrev" aria-label="Previous watch">←</button><span>${pad(wShown+1)} / ${pad(NW)}</span><button class="round dark" id="wNext" aria-label="Next watch">→</button></div>`;
  document.querySelectorAll("#wside .pill-opt").forEach(b=>b.onclick=()=>{wStrap=b.dataset.s;drawWatchCenter(false);drawWSide();});
  document.querySelectorAll("#wside .swatch").forEach(b=>b.onclick=()=>{wCi=+b.dataset.k;drawWatchCenter(true);drawWSide();});
  document.getElementById("wAdd").onclick=()=>addLine(w.id, wStrap, w.colors[wCi].raw);
  document.getElementById("wPrev").onclick=()=>{wTarget=Math.round(wTarget)-1;};
  document.getElementById("wNext").onclick=()=>{wTarget=Math.round(wTarget)+1;};
}
let wMoved=false;
function angleAt(e){ const r=dial.getBoundingClientRect(); return Math.atan2(e.clientX-(r.left+r.width/2), -(e.clientY-(r.top+r.height/2))); }
dial.addEventListener("pointerdown",e=>{ wDrag={a:angleAt(e),p:wPos}; wMoved=false; dial.setPointerCapture?.(e.pointerId); });
dial.addEventListener("pointermove",e=>{ if(!wDrag) return; let da=angleAt(e)-wDrag.a; if(da>Math.PI)da-=2*Math.PI; if(da<-Math.PI)da+=2*Math.PI; if(Math.abs(da)>.04) wMoved=true; wPos=wDrag.p - da/(2*Math.PI/NW); });
const wEnd=()=>{ if(!wDrag) return; wDrag=null; wTarget=Math.round(wPos); setTimeout(()=>wMoved=false,0); };
dial.addEventListener("pointerup",wEnd); dial.addEventListener("pointercancel",wEnd);
dial.addEventListener("keydown",e=>{ if(e.key==="ArrowRight"){wTarget=Math.round(wTarget)+1;e.preventDefault();} if(e.key==="ArrowLeft"){wTarget=Math.round(wTarget)-1;e.preventDefault();} });
function wLoop(){
  if(NW && !document.getElementById("v-watches").hidden){
    if(!wDrag){ const d=wTarget-wPos; wPos+= Math.abs(d)<.001?d:d*0.12; }
    wLayout();
  }
  requestAnimationFrame(wLoop);
}
setInterval(()=>{ if(!document.getElementById("v-watches").hidden) setHands(document.getElementById("v-watches")); if(document.getElementById("pv").classList.contains("open")) setHands(document.getElementById("pvArt")); },1000);

/* =====================================================================
   BROWSE + SEARCH inside every department and sub-category
   Results show instantly from the catalogue in the page, then the
   backend's search (Supabase) confirms them.
   ===================================================================== */
const DEPT_NOUN = { sneakers: ["pair", "pairs"], clothing: ["piece", "pieces"], accessories: ["piece", "pieces"], watches: ["watch", "watches"] };
const SORT_LABEL = { featured: "Featured", newest: "Newest", price_asc: "Price: low to high", price_desc: "Price: high to low", name: "Name A–Z" };
const terms = q => String(q||"").toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g,"").split(/\s+/).map(t=>t.replace(/^[^a-z0-9#]+|[^a-z0-9]+$/gi,"")).filter(Boolean);
function localSearch(list, st){
  const ts = terms(st.q);
  let idx = list.map((p,i)=>i).filter(i=>(!st.sub||list[i].sub===st.sub) && ts.every(t=>list[i].search.includes(t)));
  if(st.sort==="price_asc") idx.sort((a,b)=>list[a].price-list[b].price);
  if(st.sort==="price_desc") idx.sort((a,b)=>list[b].price-list[a].price);
  if(st.sort==="name") idx.sort((a,b)=>list[a].rawName.localeCompare(list[b].rawName));
  if(st.sort==="newest") idx.reverse();
  return idx;
}
const browse = {};
const GRID = {
  sneakers: (idx) => {
    const el=document.getElementById("cat");
    el.innerHTML = idx.map(i=>{ const p=P[i]; return `<button class="card" data-i="${i}">${tagHTML(p)}<div class="pic">${shoeSVG(sm(p))}</div><span class="brand">${p.brand}</span><b>${p.name}</b><small style="color:var(--muted)">${p.cw}</small><div class="row"><span class="p">${priceHTML(p)}</span><span class="qvl">Quick view</span></div></button>`; }).join("");
    el.querySelectorAll(".card").forEach(c=>c.onclick=()=>openQV(+c.dataset.i));
    return el;
  },
  clothing: (idx) => { const el=document.getElementById("clothCat"); el.innerHTML=idx.map(i=>cardHTML(CLOTHES[i],0,i,"c")).join(""); bindCards(el); return el; },
  accessories: (idx) => { renderVitrine(idx); return document.getElementById("vitrine"); },
  watches: (idx) => { const el=document.getElementById("watchCat"); el.innerHTML=idx.map(i=>cardHTML(WATCHES[i],0,i,"w")).join(""); bindCards(el); setHands(el); return el; },
};
function mountBrowse(dept){
  const host = document.getElementById("browse-"+dept); if(!host) return;
  const list = DEPT_LISTS[dept], subs = (SUBS[dept]||[]).filter(s=>list.some(p=>p.sub===s.slug));
  const st = browse[dept] = { sub:"", q:"", sort:"featured", seq:0 };
  const noun = DEPT_NOUN[dept]||["item","items"];
  host.innerHTML = `
    <div class="browse-row">
      <label class="bsearch"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>
        <input type="search" enterkeyhint="search" autocomplete="off" placeholder="Search ${esc(dept)}" aria-label="Search ${esc(dept)}"><button type="button" class="bclear" aria-label="Clear search" hidden>✕</button></label>
      <label class="bsort"><span class="label">Sort</span><select aria-label="Sort ${esc(dept)}">${Object.entries(SORT_LABEL).map(([k,v])=>`<option value="${k}">${v}</option>`).join("")}</select></label>
    </div>
    ${subs.length>1?`<div class="filters" role="group" aria-label="${esc(dept)} categories"><button type="button" class="chip on" data-sub="">All <i>${list.length}</i></button>${subs.map(s=>`<button type="button" class="chip" data-sub="${esc(s.slug)}">${esc(s.name)} <i>${list.filter(p=>p.sub===s.slug).length}</i></button>`).join("")}</div>`:""}
    <div class="bstatus" aria-live="polite"></div>`;
  const input = host.querySelector("input"), clear = host.querySelector(".bclear"), sort = host.querySelector("select"), status = host.querySelector(".bstatus");
  const subName = () => { const s=subs.find(x=>x.slug===st.sub); return s?esc(s.name):""; };
  function show(idx, pending){
    const el = GRID[dept](idx);
    if(!idx.length){
      el.innerHTML = `<div class="empty-state"><b>No ${noun[1]} match${st.q?` “${esc(st.q)}”`:""}${st.sub?` in ${subName()}`:""}.</b><span>Try another word, or clear the search.</span><button type="button" class="chip" data-reset>Clear search</button></div>`;
      el.querySelector("[data-reset]").onclick = reset;
    }
    const n = idx.length;
    status.innerHTML = `<span>${n} ${n===1?noun[0]:noun[1]}${st.q?` for “${esc(st.q)}”`:""}${st.sub?` in ${subName()}`:""}${pending?' <span class="dots" aria-hidden="true">…</span>':""}</span>${st.q||st.sub||st.sort!=="featured"?`<button type="button" class="linkbtn" data-reset>Reset</button>`:""}`;
    status.querySelector("[data-reset]")?.addEventListener("click", reset);
    paintHearts();
  }
  function reset(){ st.q=""; st.sub=""; st.sort="featured"; input.value=""; sort.value="featured"; clear.hidden=true; paintChips(); run(); }
  function paintChips(){ host.querySelectorAll(".chip[data-sub]").forEach(c=>c.classList.toggle("on",c.dataset.sub===st.sub)); input.placeholder = st.sub?`Search in ${subs.find(x=>x.slug===st.sub)?.name||dept}`:`Search ${dept}`; }
  const ask = debounce(async (my)=>{
    const qs = new URLSearchParams({ dept, sort: st.sort, limit: "100" });
    if(st.sub) qs.set("sub", st.sub); if(st.q) qs.set("q", st.q);
    try{
      const r = await api("/api/products?"+qs, { timeout: 8000 });
      if(my!==st.seq) return;
      const pos = new Map(list.map((p,i)=>[p.id,i]));
      const idx = r.items.map(it=>pos.get(it.id)).filter(i=>i!==undefined);
      // the page holds an older copy of the catalogue: keep the local results
      show(idx.length < r.items.length ? localSearch(list, st) : idx, false);
    }catch{ if(my===st.seq) show(localSearch(list, st), false); }
  }, 280);
  function run(){
    const my = ++st.seq;
    const local = localSearch(list, st);
    const needServer = !!st.q || st.sort!=="featured";
    show(local, needServer);
    if(needServer) ask(my);
  }
  input.addEventListener("input", ()=>{ st.q=input.value.trim().slice(0,120); clear.hidden=!input.value; run(); });
  input.addEventListener("keydown", e=>{ if(e.key==="Escape"&&input.value){ e.stopPropagation(); input.value=""; st.q=""; clear.hidden=true; run(); } });
  clear.onclick = ()=>{ input.value=""; st.q=""; clear.hidden=true; input.focus(); run(); };
  sort.onchange = ()=>{ st.sort=sort.value; run(); };
  host.querySelectorAll(".chip[data-sub]").forEach(c=>c.onclick=()=>{ st.sub=c.dataset.sub; paintChips(); run(); });
  st.set = (q, sub) => { if(sub!==undefined){ st.sub=sub; paintChips(); } st.q=q||""; input.value=st.q; clear.hidden=!st.q; run(); };
  run();
}

/* ---------- header search: every department at once ---------- */
const ALL = [...BY_ID.values()];
const gsIn = document.getElementById("q"), gs = document.getElementById("gsResults");
let gsSeq = 0, gsItems = [];
function closeGS(){ gs.hidden = true; gsIn.setAttribute("aria-expanded","false"); }
function paintGS(entries, q, pending){
  gsItems = entries;
  if(!q){ closeGS(); return; }
  gs.hidden = false; gsIn.setAttribute("aria-expanded","true");
  gs.innerHTML = entries.length ? entries.slice(0,8).map((e,k)=>`<button type="button" class="gs-item" role="option" data-id="${e.p.id}" id="gs${k}"><span class="gs-pic">${thumbOf(e)}</span><span class="gs-txt"><b>${e.p.name}</b><small>${esc(e.p.dept)}${e.p.subName?" · "+e.p.subName:""}${e.list==="s"&&e.p.cw?" · "+e.p.cw:""}</small></span><span class="gs-price">${inr(e.p.price)}</span></button>`).join("")
    + (entries.length>8?`<div class="gs-more">${entries.length-8} more. Press Enter to see all in ${esc(entries[0].p.dept)}.</div>`:"")
    : `<div class="gs-more">${pending?"Searching…":`Nothing found for “${esc(q)}”.`}</div>`;
  setHands(gs);
  gs.querySelectorAll(".gs-item").forEach(b=>b.onclick=()=>{ closeGS(); openProduct(b.dataset.id); });
}
const gsAsk = debounce(async (q, my)=>{
  try{
    const r = await api("/api/products?"+new URLSearchParams({ q, limit:"30" }), { timeout: 8000 });
    if(my!==gsSeq) return;
    const found = r.items.map(it=>BY_ID.get(it.id)).filter(Boolean);
    if(found.length < r.items.length) return; // older catalogue in the page: keep the local results
    paintGS(found, q, false);
  }catch{}
}, 280);
gsIn.setAttribute("aria-label","Search the shop"); gsIn.setAttribute("aria-controls","gsResults"); gsIn.setAttribute("aria-expanded","false"); gsIn.setAttribute("autocomplete","off");
gsIn.addEventListener("input", ()=>{
  const q = gsIn.value.trim().slice(0,120), my = ++gsSeq;
  const ts = terms(q);
  paintGS(q ? ALL.filter(e=>ts.every(t=>e.p.search.includes(t))) : [], q, true);
  if(q) gsAsk(q, my);
});
gsIn.addEventListener("keydown", e=>{
  if(e.key==="Enter" && gsItems.length){
    e.preventDefault();
    const d = gsItems[0].p.dept, q = gsIn.value.trim();
    closeGS(); gsIn.blur();
    const go = ()=>{ browse[d]?.set(q, ""); document.getElementById("browse-"+d)?.scrollIntoView({behavior:"smooth",block:"start"}); };
    if(curDept!==d){ goDept(d); setTimeout(go, reduceMotion?0:900); } else go();
  }
  if(e.key==="ArrowDown"){ e.preventDefault(); gs.querySelector(".gs-item")?.focus(); }
});
gs.addEventListener("keydown", e=>{
  const items=[...gs.querySelectorAll(".gs-item")], k=items.indexOf(document.activeElement);
  if(e.key==="ArrowDown"){ e.preventDefault(); items[Math.min(items.length-1,k+1)]?.focus(); }
  if(e.key==="ArrowUp"){ e.preventDefault(); k<=0?gsIn.focus():items[k-1].focus(); }
});
document.addEventListener("click", e=>{ if(!e.target.closest(".search-wrap")) closeGS(); });

function openProduct(id){
  const e = BY_ID.get(id); if(!e) return;
  const d = e.p.dept;
  const go = () => e.list==="s" ? (closePV(), openQV(e.i)) : (closeQV(), openPV(e.p,0));
  if(curDept!==d){ goDept(d); setTimeout(go, reduceMotion?0:900); } else go();
}

/* =====================================================================
   DEPARTMENTS
   ===================================================================== */
const ICONS = {
  sneakers:'<path d="M3 16c3 0 4-5 7-5 2 0 3 2 6 2 2 0 4 1 5 3v2H3z"/>',
  clothing:'<path d="M8 4 4 7l2 4 2-1v10h8V10l2 1 2-4-4-3c-1 2-2 3-4 3S9 6 8 4Z"/>',
  accessories:'<path d="M5 9h14l-1 11H6L5 9Z"/><path d="M9 9a3 3 0 0 1 6 0"/>',
  watches:'<circle cx="12" cy="12" r="5"/><path d="M9 3h6l1 4M9 21h6l1-4M9 3 8 7M9 21l-1-4M12 10v2l1.5 1"/>',
};
const HOME_TAB = `<button class="dept" data-d="home"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"><path d="M4 11 12 4l8 7v9h-5v-6H9v6H4z"/></svg><span><span class="num">00</span><b>Home</b><small>${esc(SET.home_tagline||"Top deals")}</small></span></button>`;
const DEPTS = ["sneakers","clothing","accessories","watches"].map(id=>{ const d=(CAT.departments||[]).find(x=>x.id===id)||{}; return { id, n: esc(d.name||id[0].toUpperCase()+id.slice(1)), s: esc(d.tagline||""), ic: ICONS[id] }; });
/* ---- original site code (lines 1472-1491) ---- */
let curDept="sneakers";
document.getElementById("depts").innerHTML=HOME_TAB+DEPTS.map((d,i)=>`<button class="dept" data-d="${d.id}"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round">${d.ic}</svg><span><span class="num">0${i+1}</span><b>${d.n}</b><small>${d.s}</small></span></button>`).join("");
document.querySelectorAll(".dept").forEach(b=>b.onclick=()=>goDept(b.dataset.d));
function applyDept(id){
  curDept=id;
  ["home","sneakers","clothing","accessories","watches"].forEach(v=>document.getElementById("v-"+v).hidden=v!==id);
  document.querySelectorAll(".mainnav a[data-go]").forEach(a=>a.classList.toggle("on",a.dataset.go===id));
  document.querySelectorAll(".dept").forEach(b=>{b.classList.toggle("on",b.dataset.d===id);b.setAttribute("aria-current",b.dataset.d===id?"page":"false");});
  if(id==="clothing") buildRail();
  if(id==="watches" && NW){ wShown=-1; requestAnimationFrame(()=>wLayout()); }
  try{ history.replaceState(null,"",id==="home"?location.pathname+location.search:"#"+id); }catch(e){}
}
function goDept(id, then){
  if(id===curDept){ then&&then(); return; }
  const c=document.getElementById("curtain");
  if(reduceMotion){ applyDept(id); window.scrollTo(0,0); then&&then(); return; }
  c.className="curtain in";
  setTimeout(()=>{ applyDept(id); window.scrollTo(0,0); then&&then(); c.className="curtain out"; setTimeout(()=>{c.className="curtain";},450); },430);
}
document.querySelectorAll("[data-go]").forEach(a=>a.addEventListener("click",e=>{e.preventDefault();goDept(a.dataset.go);}));
window.addEventListener("resize",()=>{ if(curDept==="clothing") buildRail(); });
["sneakers","clothing","accessories","watches"].forEach(mountBrowse);

/* =====================================================================
   HOME: every department at a glance, two top deals each, and a
   button into that department's own page (same curtain transition)
   ===================================================================== */
const HOME_DEALS = 10;
function renderHome(){
  const root = document.getElementById("home"); if(!root) return;
  const off = p => p.mrp && p.mrp > p.price ? Math.round((p.mrp - p.price) / p.mrp * 100) : (p.offerPct || 0);
  const top = list => list.map((p,i)=>({p,i})).filter(x=>!x.p.soldOut)
    .sort((a,b)=> (b.p.deal - a.p.deal) || (off(b.p) - off(a.p)) || (b.p.mrp ? 1 : 0) - (a.p.mrp ? 1 : 0)).slice(0,HOME_DEALS);
  const arrow = '<svg class="arr" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';
  const card = (d, x, k) => {
    const p = x.p, pct = off(p);
    const pic = d==="sneakers" ? shoeSVG(sm(p)) : p.draw(0,{side:"front",small:true,size:p.sizes&&p.sizes[0]});
    const sub = d==="sneakers" ? (p.subName || p.brand) : (p.subName || p.cat || "");
    return `<button type="button" class="hcard" data-id="${esc(p.id)}" style="--k:${k}">
      ${pct>0?`<span class="hoff">−${pct}%</span>`:""}
      <span class="hpic">${pic}</span>
      <span class="hmeta"><span class="hsub">${sub}</span><b>${p.name}</b><span class="hpr">${inr(p.price)}${p.mrp&&p.mrp>p.price?`<s>${inr(p.mrp)}</s>`:""}</span></span>
    </button>`;
  };
  root.innerHTML = DEPTS.map((D, n) => {
    const d = D.id, list = DEPT_LISTS[d] || [], noun = DEPT_NOUN[d] || ["item","items"];
    const deals = top(list);
    const subs = (SUBS[d]||[]).map(s=>({s, c:list.filter(p=>p.sub===s.slug).length})).filter(x=>x.c).sort((a,b)=>b.c-a.c).slice(0,5);
    return `<section class="hsec" style="--n:${n}" aria-labelledby="h-${d}">
      <div class="hhead">
        <span class="hnum">0${n+1}</span>
        <button type="button" class="htitle" data-home-go="${d}"><h2 id="h-${d}">${D.n}</h2><small>${D.s?D.s+" · ":""}${list.length} ${list.length===1?noun[0]:noun[1]}</small></button>
        <span class="hnav"><button type="button" class="round hprev" aria-label="Previous ${esc(d)} deals" disabled>←</button><button type="button" class="round hnext" aria-label="More ${esc(d)} deals">→</button></span>
        <button type="button" class="hgo" data-home-go="${d}" aria-label="Open the ${esc(d)} page"><svg class="ic" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" aria-hidden="true">${D.ic}</svg>${arrow}</button>
      </div>
      ${subs.length>1?`<div class="hsubs">${subs.map(x=>`<button type="button" data-home-go="${d}" data-sub="${esc(x.s.slug)}">${esc(x.s.name)}</button>`).join("")}</div>`:""}
      <div class="hdeals" tabindex="-1">${deals.length ? deals.map((x,k)=>card(d,x,k)).join("") + (list.length>deals.length?`<button type="button" class="hall" data-home-go="${d}" style="--k:${deals.length}"><span>See all ${list.length} ${noun[1]}</span>${arrow}</button>`:"") : `<p class="hempty">New ${noun[1]} are on the way.</p>`}</div>
    </section>`;
  }).join("");
  setHands(root);
  // arrows scroll each row by one screen of cards; they fade out at the ends
  root.querySelectorAll(".hsec").forEach(sec=>{
    const row = sec.querySelector(".hdeals"), prev = sec.querySelector(".hprev"), next = sec.querySelector(".hnext");
    if(!row || !prev) return;
    const paint = () => { const max = row.scrollWidth - row.clientWidth - 2; prev.disabled = row.scrollLeft <= 2; next.disabled = row.scrollLeft >= max; sec.classList.toggle("hfits", max <= 0); };
    prev.onclick = () => row.scrollBy({ left: -row.clientWidth * .9, behavior: reduceMotion ? "auto" : "smooth" });
    next.onclick = () => row.scrollBy({ left: row.clientWidth * .9, behavior: reduceMotion ? "auto" : "smooth" });
    row.addEventListener("scroll", paint, { passive: true });
    new ResizeObserver(paint).observe(row);
  });
  root.querySelectorAll(".hcard").forEach(b=>b.onclick=()=>{
    const e = BY_ID.get(b.dataset.id); if(!e) return;
    e.list==="s" ? openQV(e.i) : openPV(e.p,0);
  });
  root.querySelectorAll("[data-home-go]").forEach(b=>b.onclick=()=>{
    const d = b.dataset.homeGo, sub = b.dataset.sub;
    if(sub === undefined){ goDept(d); return; }
    browse[d]?.set("", sub);
    goDept(d, ()=>document.getElementById("browse-"+d)?.scrollIntoView({block:"start"}));
  });
}
renderHome();
// the header "Catalog" link points at the sneaker grid: get there from any page
document.querySelector('.mainnav a[href="#catalog"]')?.addEventListener("click", e=>{
  if(curDept==="sneakers") return;
  e.preventDefault();
  goDept("sneakers", ()=>document.getElementById("catalog")?.scrollIntoView({block:"start"}));
});
/* ---- original site code (lines 1493-1513) ---- */
/* featured turntable: one hero piece per category, auto-cycling */
const FT=[...new Set(ACCS.map(p=>p.cat))].map(c=>ACCS.findIndex(p=>p.cat===c));
let ftI=0, ftTimer=null;
function showFeature(n){
  ftI=(n+FT.length)%FT.length; const i=FT[ftI], p=ACCS[i];
  const it=document.getElementById("ftItem"); it.classList.remove("enter"); it.innerHTML=`<div class="in">${p.draw(0,{})}</div>`; void it.offsetWidth; it.classList.add("enter");
  document.getElementById("ftCopy").innerHTML=`<div class="idx">${pad(ftI+1)} / ${pad(FT.length)} · ${p.cat.toUpperCase()}</div><h2>${p.name}</h2><div class="pr">${inr(p.price)}</div><button class="textlink" id="ftView">View piece →</button>`;
  document.getElementById("ftView").onclick=()=>openPV(p,0);
  document.getElementById("ftDots").innerHTML=FT.map((k,j)=>`<button class="${j===ftI?"on":""}" data-j="${j}" aria-label="${ACCS[k].cat}"><span>${ACCS[k].cat}</span><i></i></button>`).join("");
  document.querySelectorAll("#ftDots button").forEach(b=>b.onclick=()=>{showFeature(+b.dataset.j);restartFt();});
}
function restartFt(){ clearInterval(ftTimer); ftTimer=setInterval(()=>{ if(!document.getElementById("v-accessories").hidden && !ftPaused) showFeature(ftI+1); },4000); }
let ftPaused=false;
const ftBox=document.getElementById("accFeature");
ftBox.addEventListener("pointerenter",()=>ftPaused=true); ftBox.addEventListener("pointerleave",()=>ftPaused=false);
document.getElementById("ftStage").onclick=()=>openPV(ACCS[FT[ftI]],0);
document.getElementById("ftStage").onkeydown=e=>{ if(e.key==="Enter") openPV(ACCS[FT[ftI]],0); };
if(FT.length){ showFeature(0); restartFt(); } else document.getElementById("accFeature").hidden=true;

{ const h=(location.hash||"").slice(1); applyDept(["sneakers","clothing","accessories","watches"].includes(h)?h:"home"); }
requestAnimationFrame(railLoop); requestAnimationFrame(wLoop);

/* ---------- open a shared product link: #p/<slug> ---------- */
{ const m = START_HASH.match(/^#p\/([a-z0-9-]+)/); const e = m && BY_SLUG.get(m[1]);
  if(e){ applyDept(e.p.dept); setTimeout(()=>{ e.list==="s"?openQV(e.i):openPV(e.p,0); }, 60); try{ history.replaceState(null,"","#"+e.p.dept); }catch{} } }

/* =====================================================================
   SNEAKER PAGE BOOT
   ===================================================================== */
const bn = (SUBS.sneakers||[]).map(s=>esc(s.name)); const brandsRow = bn.length>=3 ? bn : ["Nike","Jordan","Adidas","New Balance","Onitsuka Tiger","Puma","Asics","Converse"];
document.getElementById("brands").innerHTML = [...brandsRow,...brandsRow].map(b=>`<span>${b}</span><span class="dot">●</span>`).join("");
if(P.length){
  measure(); new ResizeObserver(measure).observe(stage);
  target = pos = Math.min(2,P.length-1);
  loop();
} else {
  document.querySelector("#v-sneakers .hero").hidden = true;
}
renderBag(); paintBadge();
/* ---- original site code (lines 1064-1090) ---- */
/* ---------- deal of the week banner ---------- */
(function(){
  if(DEAL.none){ document.getElementById("deal").hidden=true; return; }
  const p=P[DEAL.i], save=p.mrp-p.price;
  document.getElementById("dealTape").innerHTML=Array.from({length:2},()=>Array.from({length:6},()=>`<span>DEAL OF THE WEEK</span><span><b>${DEAL.pct}% OFF</b></span><span>${p.name.toUpperCase()}</span><span>●</span>`).join("")).join("");
  document.getElementById("dealArt").innerHTML=`${shoeSVG(p)}<div class="sticker"><span><b>−${DEAL.pct}%</b><small>THIS WEEK</small></span></div>`;
  document.getElementById("dealBuy").innerHTML=`<span class="kicker">Deal of the week</span><span class="brand">${p.brand}</span><h3>${p.name}</h3><div class="cw">${p.cw}</div>
    <div class="deal-prices"><b>${inr(p.price)}</b><s>${inr(p.mrp)}</s></div><span class="save">You save ${inr(save)}</span>
    <span class="ends">Ends Sunday, 11:59 pm</span>
    <div class="countdown" id="countdown"></div>
    <button class="grab" id="grab">Grab the deal →</button>`;
  document.getElementById("grab").onclick=()=>openQV(DEAL.i);
  document.getElementById("dealArt").onclick=()=>openQV(DEAL.i);
  document.getElementById("dealArt").style.cursor="pointer";
  function endOfWeekIST(){
    const OFF=5.5*3600e3, now=Date.now(), ist=new Date(now+OFF);
    const daysLeft=(7-ist.getUTCDay())%7;
    const end=Date.UTC(ist.getUTCFullYear(),ist.getUTCMonth(),ist.getUTCDate()+daysLeft,23,59,59)-OFF;
    return end>now?end:end+7*864e5;
  }
  function tick(){
    let ms=Math.max(0,endOfWeekIST()-Date.now());
    const d=Math.floor(ms/864e5); ms-=d*864e5; const h=Math.floor(ms/36e5); ms-=h*36e5; const m=Math.floor(ms/6e4); const s=Math.floor((ms-m*6e4)/1e3);
    document.getElementById("countdown").innerHTML=[[d,"DAYS"],[h,"HRS"],[m,"MIN"],[s,"SEC"]].map(([v,l])=>`<div><b>${String(v).padStart(2,"0")}</b><small>${l}</small></div>`).join("");
  }
  tick(); setInterval(tick,1000);
})();

/* ---------- footer help pages ---------- */
(function(){
  const rows = (CAT.help||[]).map(r=>({title:r.title, content:r.content||""}));
  const list=document.getElementById("helpList");
  list.innerHTML=rows.map((r,i)=>`<li><button data-h="${i}">${esc(r.title)}</button></li>`).join("");
  const modalEl=document.getElementById("helpModal");
  const open=i=>{ const r=rows[i];
    document.getElementById("helpTitle").textContent=r.title;
    document.getElementById("helpBody").innerHTML=String(r.content).replace(/\\n/g,"\n").split(/\r?\n/).map(l=>{ const t=l.trim(); return `<p${/^q[:.]/i.test(t)?' class="q"':""}>${esc(t)}</p>`; }).join("");
    modalEl.classList.add("open"); document.getElementById("helpClose").focus(); };
  list.querySelectorAll("button").forEach(b=>b.onclick=()=>open(+b.dataset.h));
  const close=()=>modalEl.classList.remove("open");
  document.getElementById("helpClose").onclick=close;
  modalEl.addEventListener("click",e=>{ if(e.target===modalEl) close(); });
  document.addEventListener("keydown",e=>{ if(e.key==="Escape") close(); });
  document.getElementById("utilHelp").onclick = (e)=>{ e.preventDefault(); if(rows.length) open(0); else document.getElementById("contact").scrollIntoView({behavior:"smooth"}); };
})();

/* ---------- settings + live counts ---------- */
var ORDER_WA = "919807217695";
(function(){
  const put=(id,key)=>{ const el=document.getElementById(id); if(el && SET[key]!==undefined) el.textContent=SET[key]; };
  put("announce","announcement"); put("deliveryLine","delivery_line"); put("ig","instagram"); put("wa","whatsapp"); put("mail","email"); put("tagline","footer_tagline"); put("helpHeading","help_heading");
  if(SET.order_whatsapp){ const d=String(SET.order_whatsapp).replace(/\D/g,""); if(d.length>=10) ORDER_WA = d.length===10 ? "91"+d : d; }
  const an=document.getElementById("announce"); if(an && !an.textContent.trim()) an.hidden=true;
  const n=P.length, two=x=>String(x).padStart(2,"0");
  document.getElementById("lineupCount").textContent=`The lineup · ${n} pair${n===1?"":"s"}`;
  document.getElementById("wheelEnd").textContent=two(n);
  document.getElementById("wheel").setAttribute("aria-valuemax",n);
  document.getElementById("watchCount").textContent=`Watches · ${WATCHES.length} piece${WATCHES.length===1?"":"s"}`;
  document.getElementById("wakingWa").href = `https://wa.me/${ORDER_WA}`;
})();
