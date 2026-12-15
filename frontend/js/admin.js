// Shop admin: products, orders, categories, customers, settings, help pages, Google Sheet import.
import { api } from "./api.js";
import { currentUser, initAuth, onAuthChange } from "./auth.js";
import { openAuth } from "./auth-ui.js";
import { LOGO_SVG, STATUS_LABEL, debounce, esc, fmtDate, initTheme, inr, notify } from "./ui.js";
import { productThumb } from "./thumbs.js";
import { setHands } from "./art.js";
import { DEFAULT_SIZES, brandFamily, loadPhotosTab, nameFromFile, openBulkAdd, photoGallery } from "./admin-photos.js";

initTheme(document.getElementById("modeBtn"));
document.getElementById("logo").innerHTML = `${LOGO_SVG("lg")}<span class="word">Knockout<br>Kicks</span>`;
const $ = (id) => document.getElementById(id);
const STATUSES = ["pending", "confirmed", "paid", "shipped", "delivered", "cancelled"];
const STYLES = {
  sneakers: [],
  clothing: ["hoodie", "zip", "tee", "sweat", "jacket"],
  accessories: ["tophandle", "crossbody", "tote", "cuban", "beaded", "cuff", "cubanchain", "rope", "pendant", "bifold", "card", "zipw", "square", "aviator", "oval", "perfrect", "perfround", "perftall"],
  watches: ["plain", "diver", "gmt", "chrono"],
};
let DEPTS = [], SUBS = [];

// ---------- gate: must be signed in as an admin ----------
async function gate() {
  await initAuth();
  const g = $("gate");
  if (!currentUser()) {
    g.innerHTML = `<b>Admins only</b>Sign in with your admin account.<br><br><button class="btn" id="gSignin">Sign in</button>`;
    $("gSignin").onclick = () => openAuth("signin", "Sign in with your admin account.");
    return;
  }
  try {
    const { profile } = await api("/api/me", { auth: true });
    if (!profile.is_admin) {
      g.innerHTML = `<b>This account isn't an admin</b>Signed in as ${esc(currentUser().email)}. See README → “Make yourself admin”.<br><br><a class="btn" href="account.html">My account</a>`;
      return;
    }
  } catch (e) {
    g.innerHTML = `<b>Couldn't reach the server</b>${esc(e.message)}<br><br><button class="btn" id="gRetry">Try again</button>`;
    $("gRetry").onclick = () => location.reload();
    return;
  }
  $("who").textContent = currentUser().email;
  g.hidden = true;
  $("app").hidden = false;
  await loadDepts();
  const h = (location.hash || "").slice(1);
  tab(document.querySelector(`[data-tab="${h}"]`) ? h : "dash");
}
onAuthChange((ev) => { if (ev === "SIGNED_IN" || ev === "SIGNED_OUT") location.reload(); });
gate();

function tab(name) {
  document.querySelectorAll("[data-tab]").forEach((b) => b.classList.toggle("on", b.dataset.tab === name));
  document.querySelectorAll("[data-panel]").forEach((p) => (p.hidden = p.dataset.panel !== name));
  try { history.replaceState(null, "", "#" + name); } catch {}
  ({ dash: loadDash, products: loadProducts, photos: () => loadPhotosTab($("photosBox")), orders: loadOrders, cats: loadCats, customers: loadCustomers, settings: loadSettings, import: loadImport }[name])();
}
document.querySelectorAll("[data-tab]").forEach((b) => (b.onclick = () => tab(b.dataset.tab)));

async function loadDepts() {
  const d = await api("/api/admin/departments", { auth: true });
  DEPTS = d.departments;
  SUBS = d.subcategories;
  $("pdept").innerHTML = `<option value="">All departments</option>` + DEPTS.map((x) => `<option value="${esc(x.id)}">${esc(x.name)}</option>`).join("");
  fillSubFilter();
}
function fillSubFilter() {
  const dept = $("pdept").value;
  $("psub").innerHTML = `<option value="">All sub-categories</option>` + SUBS.filter((s) => !dept || s.department_id === dept).map((s) => `<option value="${s.id}">${esc(s.name)}${dept ? "" : ` (${esc(s.department_id)})`}</option>`).join("");
}
const deptName = (id) => DEPTS.find((d) => d.id === id)?.name || id;

// ---------- dashboard ----------
async function loadDash() {
  try {
    const s = await api("/api/admin/stats", { auth: true });
    const by = Object.fromEntries(s.orders.map((o) => [o.status, o]));
    const prod = s.products.reduce((a, p) => ({ total: a.total + p.total, visible: a.visible + p.visible, sold: a.sold + p.sold_out }), { total: 0, visible: 0, sold: 0 });
    $("stats").innerHTML = [
      [by.pending?.n || 0, "New orders to confirm"],
      [(by.confirmed?.n || 0) + (by.paid?.n || 0), "Confirmed / paid, to ship"],
      [by.shipped?.n || 0, "On the way"],
      [inr(s.last30Days.value), `Sales, last 30 days (${s.last30Days.n} orders)`],
      [s.customers, "Customer accounts"],
      [`${prod.visible}/${prod.total}`, `Products shown${prod.sold ? ` · ${prod.sold} sold out` : ""}`],
    ].map(([b, t]) => `<div class="stat panel"><b>${esc(b)}</b><span>${esc(t)}</span></div>`).join("");
    const { items } = await api("/api/admin/orders?limit=8", { auth: true });
    $("dashOrders").innerHTML = items.length ? `<div class="tbl-wrap"><table class="tbl"><tbody>${items.map(orderRow).join("")}</tbody></table></div>` : `<p class="muted">No orders yet.</p>`;
    bindOrderRows($("dashOrders"));
  } catch (e) {
    $("stats").innerHTML = `<p class="form-msg err">${esc(e.message)}</p>`;
  }
}

// ---------- products ----------
let PRODUCTS = [];
async function loadProducts() {
  const qs = new URLSearchParams({ limit: "500" });
  if ($("pq").value.trim()) qs.set("q", $("pq").value.trim());
  if ($("pdept").value) qs.set("dept", $("pdept").value);
  if ($("psub").value) qs.set("sub", $("psub").value);
  if ($("pvis").value) qs.set("visible", $("pvis").value);
  try {
    const r = await api("/api/admin/products?" + qs, { auth: true });
    PRODUCTS = r.items;
    $("pcount").textContent = `${r.total} product${r.total === 1 ? "" : "s"}`;
    $("ptable").innerHTML = PRODUCTS.map((p, i) => `<tr class="${p.visible ? "" : "hiddenrow"}">
      <td><div class="thumb-s">${productThumb(p.public)}</div></td>
      <td><b>${esc(p.name)}</b>${p.colourway ? `<small>${esc(p.colourway)}</small>` : ""}<small>/${esc(p.slug)}</small></td>
      <td>${esc(deptName(p.department_id))}<small>${esc(p.sub_name || "—")}</small></td>
      <td><b>${inr(p.public.price)}</b>${p.public.mrp ? `<small><s>${inr(p.public.mrp)}</s> ${esc(p.public.tag || "")}</small>` : p.offer_label ? `<small>${esc(p.offer_label)}</small>` : ""}</td>
      <td><label class="sw" title="Shown in the shop"><input type="checkbox" data-t="visible" data-i="${i}" ${p.visible ? "checked" : ""} aria-label="Shown"><i></i></label></td>
      <td><label class="sw" title="In stock"><input type="checkbox" data-t="in_stock" data-i="${i}" ${p.in_stock ? "checked" : ""} aria-label="In stock"><i></i></label></td>
      <td><label class="sw" title="Deal of the week (only one)"><input type="checkbox" data-t="deal_of_the_week" data-i="${i}" ${p.deal_of_the_week ? "checked" : ""} aria-label="Deal of the week"><i></i></label></td>
      <td><button class="btn sm sec" data-edit="${i}">Edit</button></td></tr>`).join("") || `<tr><td colspan="8" class="muted" style="padding:30px;text-align:center">No products match.</td></tr>`;
    setHands($("ptable"));
    $("ptable").querySelectorAll("[data-t]").forEach((c) => (c.onchange = async () => {
      const p = PRODUCTS[+c.dataset.i];
      try {
        await api(`/api/admin/products/${p.id}`, { method: "PATCH", auth: true, body: { [c.dataset.t]: c.checked } });
        notify("Saved");
        if (c.dataset.t === "deal_of_the_week") loadProducts();
        else p[c.dataset.t] = c.checked, c.closest("tr").classList.toggle("hiddenrow", !p.visible);
      } catch (e) {
        c.checked = !c.checked;
        notify(e.message, "err");
      }
    }));
    $("ptable").querySelectorAll("[data-edit]").forEach((b) => (b.onclick = () => openEditor(PRODUCTS[+b.dataset.edit])));
  } catch (e) {
    $("ptable").innerHTML = `<tr><td colspan="8" class="form-msg err">${esc(e.message)}</td></tr>`;
  }
}
const reloadProducts = debounce(loadProducts, 300);
$("pq").oninput = reloadProducts;
$("pdept").onchange = () => { fillSubFilter(); loadProducts(); };
$("psub").onchange = loadProducts;
$("pvis").onchange = loadProducts;
$("pnew").onclick = () => openEditor(null);
async function newSub(department_id, name) {
  const { subcategory } = await api("/api/admin/subcategories", { method: "POST", auth: true, body: { department_id, name } });
  const s = { ...subcategory, product_count: 0 };
  SUBS.push(s);
  fillSubFilter();
  return s;
}
$("pbulk").onclick = () => openBulkAdd({ depts: DEPTS, subs: SUBS, dept: $("pdept").value || "sneakers", newSub, onDone: loadProducts });

// ---------- product editor ----------
const ed = $("editor"), edForm = $("edForm");
let editing = null, edColours = [];
const lines = (v) => String(v || "").split(/\n|;/).map((s) => s.trim()).filter(Boolean);
const csv = (v) => String(v || "").split(/[,;\n]/).map((s) => s.trim()).filter(Boolean);
const f = (name, label, html, cls = "c3", hint = "") => `<label class="fld ${cls}"><span>${label}${hint ? ` <small>${hint}</small>` : ""}</span>${html.replace("<NAME>", `name="${name}"`)}</label>`;
const input = (type = "text", extra = "") => `<input type="${type}" <NAME> ${extra}>`;
// A photo gallery field; the hidden input/textarea keeps the value the form sends.
const gal = (name, label, multi, hint = "") =>
  `<div class="fld c6"><span>${label}${hint ? ` <small>${hint}</small>` : ""}</span>${multi ? `<textarea name="${name}" hidden></textarea>` : `<input type="hidden" name="${name}">`}<div class="pgal" data-gal="${name}" data-multi="${multi ? 1 : ""}"></div></div>`;

function editorHTML(dept) {
  const subs = SUBS.filter((s) => s.department_id === dept);
  const styleOpts = STYLES[dept] || [];
  let h = "";
  h += f("department_id", "Department", `<select <NAME>>${DEPTS.map((d) => `<option value="${esc(d.id)}">${esc(d.name)}</option>`).join("")}</select>`, "c2");
  h += f("subcategory_id", dept === "sneakers" ? "Brand (sub-category)" : "Sub-category", `<select <NAME>><option value="">— none —</option>${subs.map((s) => `<option value="${s.id}">${esc(s.name)}</option>`).join("")}</select>`, "c2", `<button type="button" class="linkbtn" id="edNewSub">+ new</button>`);
  h += f("sort", "Order", input("number", 'min="0" step="1"'), "c2", "lower shows first");
  h += f("name", "Name", input("text", 'maxlength="140" required'), dept === "sneakers" ? "c3" : "c6");
  if (dept === "sneakers") h += f("colourway", "Colourway", input("text", 'maxlength="140"'), "c3");
  if (dept === "sneakers") h += f("brand", "Brand label", input("text", 'maxlength="60"'), "c3", "shown above the name");
  if (dept === "sneakers") h += f("condition", "Condition", input("text", 'maxlength="60" list="condList"') + `<datalist id="condList"><option>Brand new</option><option>Brand new · no box</option><option>Used · 9/10</option><option>Used · 8/10</option></datalist>`, "c3");
  if (dept === "watches") h += f("spec", "Spec line", input("text", 'maxlength="200" placeholder="40 mm steel · Automatic · 200 m"'), "c6");
  h += f("description", "Description", `<textarea <NAME> rows="3" maxlength="2000"></textarea>`, "c6");
  h += `<div class="ed-sec">Price & offers</div>`;
  h += f("price", "Price (₹)", input("number", 'min="0" step="1" required'), "c2", "before offers");
  h += f("offer_pct", "Discount %", input("number", 'min="0" max="90" step="1"'), "c2", "0 = none");
  h += f("offer_label", "Tag text", input("text", 'maxlength="40" placeholder="Hot deal"'), "c2", "optional");
  h += `<label class="check c3"><input type="checkbox" name="deal_of_the_week"> Deal of the week <small class="muted">(20% if no discount set)</small></label>`;
  h += `<label class="check c3"><input type="checkbox" name="in_stock"> In stock</label>`;
  h += `<label class="check c6"><input type="checkbox" name="visible"> Shown in the shop</label>`;
  h += `<div class="ed-sec">Options</div>`;
  h += f("sizes", dept === "watches" ? "Straps" : "Sizes", input("text", `placeholder="${dept === "sneakers" ? "6, 7, 8, 9, 10, 11, 12" : dept === "watches" ? "Leather, Steel, Rubber" : "S, M, L, XL"}"`), "c4", "comma separated; empty = no choice");
  if (dept !== "sneakers" && dept !== "watches") h += f("size_label", "Size label", input("text", 'maxlength="30" placeholder="Size"'), "c2");
  if (dept === "watches") h += f("case_colour", "Case colour", input("text", 'maxlength="7" placeholder="#C9CCD2"'), "c2", "hex");
  if (dept === "watches") h += f("strap_colour", "Strap colour", input("text", 'maxlength="7" placeholder="#3A2A1E"'), "c2", "hex");
  if (styleOpts.length) h += f("style", "Drawing style", `<select <NAME>>${styleOpts.map((s) => `<option>${s}</option>`).join("")}</select>`, "c2", "used when there's no photo");
  if (dept === "clothing") h += f("print_text", "Chest print", input("text", 'maxlength="40" placeholder="KNOCKOUT"'), "c2", "drawing only");
  if (dept !== "sneakers") h += `<div class="fld c6"><span>${dept === "watches" ? "Dials" : "Colours"} <small>the name is what customers pick</small></span><div class="col-rows" id="edCols"></div><button type="button" class="btn sm sec" id="edAddCol" style="align-self:flex-start">+ Add colour</button></div>`;
  h += `<div class="ed-sec">Photos <span class="muted" style="text-transform:none;letter-spacing:0">drop photos here or pick them; they're resized automatically. A new product's name is filled in from the first photo's file name.</span></div>`;
  if (dept === "sneakers") {
    h += gal("image", "Main photo", false, "the cut-out shown in the shop");
    h += gal("condition_photos", "Real photos of this exact pair", true, "shown in the product view");
  } else {
    h += gal("photos", dept === "clothing" ? "Front photos" : "Photos", true, "one per colour, in the same order as the colours above");
    if (dept === "clothing") h += gal("photos_back", "Back photos", true, "same order as the front photos");
  }
  h += `<div class="ed-sec">Advanced</div>`;
  h += f("slug", "Link name (slug)", input("text", 'maxlength="90" pattern="[a-z0-9-]*"'), "c6", "made from the name if empty; used in share links");
  return h;
}

function renderCols() {
  const box = $("edCols");
  if (!box) return;
  box.innerHTML = edColours.map((c, k) => `<div class="col-row"><input type="color" value="${/^#[0-9a-f]{6}$/i.test(c.c) ? c.c : "#888888"}" data-cc="${k}" aria-label="Pick colour"><input class="fld-in" value="${esc(c.n)}" data-cn="${k}" placeholder="Name, e.g. Forest" maxlength="60" aria-label="Colour name"><input class="fld-in" value="${esc(c.c)}" data-ch="${k}" placeholder="#1F4D35" maxlength="7" aria-label="Hex code"><button type="button" class="qbtn" data-cx="${k}" aria-label="Remove colour">✕</button></div>`).join("");
  box.querySelectorAll(".fld-in").forEach((i) => (i.style.cssText = "font:inherit;font-size:14px;border:1px solid var(--line);border-radius:10px;padding:9px 10px;background:var(--bg);color:var(--ink);min-width:0"));
  box.querySelectorAll("[data-cc]").forEach((i) => (i.oninput = () => { edColours[+i.dataset.cc].c = i.value; box.querySelector(`[data-ch="${i.dataset.cc}"]`).value = i.value; preview(); }));
  box.querySelectorAll("[data-ch]").forEach((i) => (i.oninput = () => { const v = i.value.trim(); edColours[+i.dataset.ch].c = v; if (/^#[0-9a-f]{6}$/i.test(v)) box.querySelector(`[data-cc="${i.dataset.ch}"]`).value = v; preview(); }));
  box.querySelectorAll("[data-cn]").forEach((i) => (i.oninput = () => (edColours[+i.dataset.cn].n = i.value)));
  box.querySelectorAll("[data-cx]").forEach((b) => (b.onclick = () => { edColours.splice(+b.dataset.cx, 1); renderCols(); preview(); }));
}

function formState() {
  const F = edForm.elements;
  const v = (n) => (F[n] ? F[n].value.trim() : undefined);
  const dept = v("department_id");
  const body = {
    department_id: dept,
    subcategory_id: v("subcategory_id") ? Number(v("subcategory_id")) : null,
    name: v("name"),
    brand: v("brand") || null,
    colourway: v("colourway") || null,
    description: v("description") || null,
    spec: v("spec") || null,
    price: Number(v("price") || 0),
    offer_pct: Number(v("offer_pct") || 0),
    offer_label: v("offer_label") || null,
    deal_of_the_week: !!F.deal_of_the_week?.checked,
    condition: v("condition") || null,
    sizes: csv(v("sizes")),
    size_label: v("size_label") || (dept === "watches" ? "Strap" : dept === "sneakers" ? "UK size" : null),
    colours: dept === "sneakers" ? [] : edColours.filter((c) => c.n.trim()).map((c) => ({ ...c, n: c.n.trim(), c: c.c.trim() })),
    style: v("style") || null,
    print_text: v("print_text") || null,
    case_colour: v("case_colour") || null,
    strap_colour: v("strap_colour") || null,
    image: v("image") || null,
    photos: lines(v("photos")),
    photos_back: lines(v("photos_back")),
    condition_photos: lines(v("condition_photos")),
    in_stock: !!F.in_stock?.checked,
    visible: !!F.visible?.checked,
    sort: Number(v("sort") || 0),
    slug: v("slug") || null,
  };
  return body;
}
function preview() {
  const b = formState();
  $("edPv").innerHTML = productThumb({ dept: b.department_id, image: b.image, photos: b.photos, colours: b.colours, style: b.style, caseColour: b.case_colour, strapColour: b.strap_colour, printText: b.print_text, sizes: b.sizes, name: b.name });
  setHands($("edPv"));
  const pct = b.deal_of_the_week ? b.offer_pct || 20 : b.offer_pct;
  $("edPvNote").innerHTML = b.price ? (pct ? `Sells at <b>${inr(Math.max(0, Math.round((b.price * (1 - pct / 100)) / 100) * 100 - 1))}</b> <s>${inr(b.price)}</s>` : `Sells at <b>${inr(b.price)}</b>`) : "Preview";
}

function fillEditor(p, dept) {
  $("edGrid").innerHTML = editorHTML(dept);
  const F = edForm.elements;
  const set = (n, v) => { if (F[n]) F[n].value = v ?? ""; };
  set("department_id", dept);
  const keys = ["subcategory_id", "sort", "name", "colourway", "brand", "condition", "spec", "description", "price", "offer_pct", "offer_label", "size_label", "case_colour", "strap_colour", "style", "print_text", "image", "slug"];
  keys.forEach((k) => set(k, p ? p[k] : ""));
  set("sizes", p ? (p.sizes || []).join(", ") : DEFAULT_SIZES[dept] ?? "");
  set("photos", p ? (p.photos || []).join("\n") : "");
  set("photos_back", p ? (p.photos_back || []).join("\n") : "");
  set("condition_photos", p ? (p.condition_photos || []).join("\n") : "");
  if (F.deal_of_the_week) F.deal_of_the_week.checked = !!p?.deal_of_the_week;
  F.in_stock.checked = p ? p.in_stock : true;
  F.visible.checked = p ? p.visible : true;
  if (!p) { set("sort", 0); set("offer_pct", 0); if (F.style) F.style.selectedIndex = 0; }
  edColours = p && Array.isArray(p.colours) && p.colours.length ? p.colours.map((c) => ({ ...c })) : dept === "sneakers" ? [] : [{ n: dept === "watches" ? "Black dial" : "Black", c: "#1C1D21" }];
  renderCols();
  F.department_id.onchange = () => { const keep = formState(); fillEditor({ ...(editing || {}), ...keep, subcategory_id: null, id: editing?.id }, F.department_id.value); };
  $("edAddCol")?.addEventListener("click", () => { edColours.push({ n: "", c: "#888888" }); renderCols(); });
  $("edNewSub").onclick = async () => {
    const name = prompt(`New ${dept === "sneakers" ? "brand" : "sub-category"} name for ${deptName(F.department_id.value)}:`);
    if (!name || !name.trim()) return;
    try {
      const { subcategory } = await api("/api/admin/subcategories", { method: "POST", auth: true, body: { department_id: F.department_id.value, name: name.trim() } });
      SUBS.push({ ...subcategory, product_count: 0 });
      F.subcategory_id.insertAdjacentHTML("beforeend", `<option value="${subcategory.id}">${esc(subcategory.name)}</option>`);
      F.subcategory_id.value = subcategory.id;
    } catch (e) { notify(e.message, "err"); }
  };
  edForm.querySelectorAll("[data-gal]").forEach((host) =>
    photoGallery(host, {
      input: F[host.dataset.gal],
      multi: !!host.dataset.multi,
      folder: () => F.department_id.value,
      onChange: preview,
      onFiles: (files) => autoFill(files[0]),
    })
  );
  edForm.oninput = debounce(preview, 150);
  preview();
}

// Fill in what we can from a new product's first photo: "aj1-high-pollen.jpg" → name "AJ1 High Pollen", brand Jordan.
function autoFill(file) {
  if (editing || !file) return;
  const F = edForm.elements;
  const name = nameFromFile(file.name);
  if (name && !F.name.value.trim()) F.name.value = name;
  if (F.department_id.value === "sneakers") {
    const fam = brandFamily(F.name.value || name);
    if (fam && F.brand && !F.brand.value.trim()) F.brand.value = fam;
    const sub = fam && SUBS.find((x) => x.department_id === "sneakers" && x.name.toLowerCase() === fam.toLowerCase());
    if (sub && F.subcategory_id && !F.subcategory_id.value) F.subcategory_id.value = sub.id;
  }
  $("edTitle").textContent = F.name.value.trim() || "New product";
  preview();
}

function openEditor(p) {
  editing = p;
  const dept = p?.department_id || $("pdept").value || "sneakers";
  $("edTitle").textContent = p ? p.name : "New product";
  $("edKicker").textContent = p ? `Edit · ${deptName(dept)}` : "Add a product";
  $("edDelete").hidden = !p;
  $("edMsg").textContent = "";
  fillEditor(p, dept);
  if (!p && $("psub").value && edForm.elements.subcategory_id) edForm.elements.subcategory_id.value = $("psub").value;
  ed.classList.add("open");
  setTimeout(() => edForm.elements.name.focus(), 50);
}
const closeEditor = () => ed.classList.remove("open");
$("edClose").onclick = closeEditor;
$("edCancel").onclick = closeEditor;
ed.addEventListener("click", (e) => { if (e.target === ed) closeEditor(); });
document.addEventListener("keydown", (e) => { if (e.key === "Escape" && ed.classList.contains("open")) closeEditor(); });
edForm.onsubmit = async (e) => {
  e.preventDefault();
  const body = formState();
  const msg = $("edMsg");
  if (!body.name) { msg.className = "form-msg err"; msg.textContent = "Name is required."; return; }
  const btn = $("edSave");
  btn.disabled = true;
  try {
    if (editing) await api(`/api/admin/products/${editing.id}`, { method: "PUT", auth: true, body });
    else await api("/api/admin/products", { method: "POST", auth: true, body });
    notify("Product saved");
    closeEditor();
    loadProducts();
  } catch (err) {
    msg.className = "form-msg err";
    msg.textContent = err.message;
  } finally {
    btn.disabled = false;
  }
};
$("edDelete").onclick = async () => {
  if (!editing || !confirm(`Delete “${editing.name}” for good? (To take it off the shop for now, switch off “Shown” instead.)`)) return;
  try {
    await api(`/api/admin/products/${editing.id}`, { method: "DELETE", auth: true });
    notify("Product deleted");
    closeEditor();
    loadProducts();
  } catch (e) { notify(e.message, "err"); }
};

// ---------- orders ----------
$("ostatus").innerHTML = `<option value="">All statuses</option>` + STATUSES.map((s) => `<option value="${s}">${esc(STATUS_LABEL[s])}</option>`).join("");
function orderRow(o) {
  const c = o.customer || {};
  const phone = String(c.phone || "").replace(/\D/g, "");
  const wa = phone.length >= 10 ? `https://wa.me/${phone.length === 10 ? "91" + phone : phone}?text=${encodeURIComponent(`Hi ${c.name || ""}, this is Knockout Kicks about your order ${o.order_number}.`)}` : "";
  return `<tr data-id="${esc(o.id)}">
    <td><b>${esc(o.order_number)}</b><small>${fmtDate(o.created_at)}</small><small>${o.user_id ? "Account" : "Guest"}</small></td>
    <td><b>${esc(c.name || "")}</b><small>${esc(c.phone || "")}${wa ? ` · <a href="${esc(wa)}" target="_blank" rel="noopener">WhatsApp</a>` : ""}</small><small>${esc([c.address_line1, c.address_line2, c.city, c.state, c.pincode].filter(Boolean).join(", "))}</small>${o.note ? `<small>Note: ${esc(o.note)}</small>` : ""}</td>
    <td>${(o.items || []).map((i) => `<small>${esc(i.name)}${i.size ? ` · ${esc(i.size)}` : ""}${i.colour ? ` · ${esc(i.colour)}` : ""}${i.qty > 1 ? ` × ${i.qty}` : ""}</small>`).join("")}</td>
    <td><b>${inr(o.subtotal)}</b></td>
    <td><select class="adm-sel" data-status aria-label="Status">${STATUSES.map((s) => `<option value="${s}" ${s === o.status ? "selected" : ""}>${esc(STATUS_LABEL[s])}</option>`).join("")}</select></td>
    <td><input class="adm-sel" data-note value="${esc(o.admin_note || "")}" placeholder="Courier, AWB, payment ref…" maxlength="1000" style="width:100%;min-width:160px"></td></tr>`;
}
function bindOrderRows(root) {
  root.querySelectorAll("tr[data-id]").forEach((tr) => {
    const id = tr.dataset.id;
    tr.querySelector("[data-status]").onchange = async (e) => {
      try { await api(`/api/admin/orders/${id}`, { method: "PUT", auth: true, body: { status: e.target.value } }); notify("Status updated"); } catch (err) { notify(err.message, "err"); }
    };
    const note = tr.querySelector("[data-note]");
    note.onchange = async () => {
      try { await api(`/api/admin/orders/${id}`, { method: "PUT", auth: true, body: { admin_note: note.value } }); notify("Note saved"); } catch (err) { notify(err.message, "err"); }
    };
  });
}
async function loadOrders() {
  const qs = new URLSearchParams({ limit: "300" });
  if ($("oq").value.trim()) qs.set("q", $("oq").value.trim());
  if ($("ostatus").value) qs.set("status", $("ostatus").value);
  try {
    const { items } = await api("/api/admin/orders?" + qs, { auth: true });
    $("otable").innerHTML = items.map(orderRow).join("") || `<tr><td colspan="6" class="muted" style="padding:30px;text-align:center">No orders.</td></tr>`;
    bindOrderRows($("otable"));
  } catch (e) { $("otable").innerHTML = `<tr><td colspan="6" class="form-msg err">${esc(e.message)}</td></tr>`; }
}
$("oq").oninput = debounce(loadOrders, 300);
$("ostatus").onchange = loadOrders;

// ---------- categories ----------
async function loadCats() {
  await loadDepts();
  $("cats").innerHTML = DEPTS.map((d) => `<div class="box panel" style="margin-bottom:16px"><h3>${esc(d.name)}</h3>
    <div class="tbl-wrap"><table class="tbl"><thead><tr><th>Name</th><th>Link name</th><th>Order</th><th>Shown</th><th>Products</th><th></th></tr></thead><tbody>
    ${SUBS.filter((s) => s.department_id === d.id).map((s) => `<tr data-sub="${s.id}"><td><input class="adm-sel" data-f="name" value="${esc(s.name)}" maxlength="60"></td><td><input class="adm-sel" data-f="slug" value="${esc(s.slug)}" maxlength="60" pattern="[a-z0-9-]*"></td>
      <td><input class="adm-sel" data-f="sort" type="number" min="0" value="${s.sort}" style="width:80px"></td><td><label class="sw"><input type="checkbox" data-f="visible" ${s.visible ? "checked" : ""} aria-label="Shown"><i></i></label></td>
      <td>${s.product_count}</td><td style="white-space:nowrap"><button class="btn sm" data-save>Save</button> <button class="btn sm sec" data-del>Delete</button></td></tr>`).join("")}
    </tbody></table></div>
    <form class="adm-bar" data-add="${esc(d.id)}" style="margin:12px 0 0"><input class="adm-sel" name="name" placeholder="New ${d.id === "sneakers" ? "brand" : "sub-category"}" maxlength="60" required><button class="btn sm">Add</button></form></div>`).join("");
  $("cats").querySelectorAll("tr[data-sub]").forEach((tr) => {
    const id = tr.dataset.sub;
    const val = () => ({ department_id: SUBS.find((s) => String(s.id) === id).department_id, name: tr.querySelector('[data-f="name"]').value, slug: tr.querySelector('[data-f="slug"]').value, sort: Number(tr.querySelector('[data-f="sort"]').value || 0), visible: tr.querySelector('[data-f="visible"]').checked });
    tr.querySelector("[data-save]").onclick = async () => { try { await api(`/api/admin/subcategories/${id}`, { method: "PUT", auth: true, body: val() }); notify("Saved"); } catch (e) { notify(e.message, "err"); } };
    tr.querySelector("[data-del]").onclick = async () => {
      if (!confirm("Delete this sub-category? Its products stay, just without a sub-category.")) return;
      try { await api(`/api/admin/subcategories/${id}`, { method: "DELETE", auth: true }); loadCats(); } catch (e) { notify(e.message, "err"); }
    };
  });
  $("cats").querySelectorAll("form[data-add]").forEach((fm) => (fm.onsubmit = async (e) => {
    e.preventDefault();
    try { await api("/api/admin/subcategories", { method: "POST", auth: true, body: { department_id: fm.dataset.add, name: fm.elements.name.value.trim() } }); loadCats(); } catch (err) { notify(err.message, "err"); }
  }));
}

// ---------- customers ----------
async function loadCustomers() {
  try {
    const { items } = await api("/api/admin/customers?" + new URLSearchParams({ q: $("cq").value.trim() }), { auth: true });
    $("ctable").innerHTML = items.map((c) => `<tr><td><b>${esc(c.full_name || "—")}</b><small>${esc(c.email || "")}${c.is_admin ? " · admin" : ""}</small></td><td>${esc(c.phone || "")}</td><td>${esc([c.city, c.state].filter(Boolean).join(", "))}</td><td>${c.orders}</td><td>${fmtDate(c.created_at)}</td></tr>`).join("") || `<tr><td colspan="5" class="muted" style="padding:30px;text-align:center">No customers yet.</td></tr>`;
  } catch (e) { $("ctable").innerHTML = `<tr><td colspan="5" class="form-msg err">${esc(e.message)}</td></tr>`; }
}
$("cq").oninput = debounce(loadCustomers, 300);

// ---------- settings + help ----------
const SETTINGS = [
  ["announcement", "Announcement bar (top of the shop)"],
  ["delivery_line", "Delivery line (under the announcement)"],
  ["order_whatsapp", "WhatsApp number that receives orders", "e.g. 919807217695"],
  ["whatsapp", "WhatsApp shown in the footer"],
  ["instagram", "Instagram handle"],
  ["email", "Contact email"],
  ["footer_tagline", "Footer tagline"],
  ["help_heading", "Footer help heading"],
  ["delivery_time", "Delivery time (product pages)"],
  ["payment_methods", "Payment methods (product pages)"],
];
async function loadSettings() {
  try {
    const { settings } = await api("/api/admin/settings", { auth: true });
    $("setFields").innerHTML = SETTINGS.map(([k, l, ph]) => `<label class="fld"><span>${esc(l)}</span><input name="${k}" value="${esc(settings[k] || "")}" placeholder="${esc(ph || "")}" maxlength="2000"></label>`).join("");
    loadHelp();
  } catch (e) { $("setFields").innerHTML = `<p class="form-msg err">${esc(e.message)}</p>`; }
}
$("setForm").onsubmit = async (e) => {
  e.preventDefault();
  const body = { settings: Object.fromEntries(SETTINGS.map(([k]) => [k, e.currentTarget.elements[k].value.trim()])) };
  try { await api("/api/admin/settings", { method: "PUT", auth: true, body }); $("setMsg").className = "form-msg ok"; $("setMsg").textContent = "Saved. The shop shows it within a minute."; } catch (err) { $("setMsg").className = "form-msg err"; $("setMsg").textContent = err.message; }
};
async function loadHelp() {
  const { items } = await api("/api/admin/help", { auth: true });
  $("helpList").innerHTML = items.map((h) => `<div class="box" data-h="${h.id}" style="padding:14px"><label class="fld"><span>Title</span><input data-f="title" value="${esc(h.title)}" maxlength="120"></label>
    <label class="fld"><span>Text <small>one paragraph per line; start a line with “Q:” for a question</small></span><textarea data-f="content" rows="5" maxlength="8000">${esc(h.content)}</textarea></label>
    <div class="adm-bar" style="margin:8px 0 0"><label class="fld" style="flex-direction:row;align-items:center;gap:8px"><span>Order</span><input data-f="sort" type="number" min="0" value="${h.sort}" style="width:80px"></label><label class="check"><input type="checkbox" data-f="visible" ${h.visible ? "checked" : ""}> Shown</label><button class="btn sm" data-save style="margin-left:auto">Save</button><button class="btn sm sec" data-del>Delete</button></div></div>`).join("") || `<p class="muted">No help pages yet.</p>`;
  $("helpList").querySelectorAll("[data-h]").forEach((b) => {
    const id = b.dataset.h, q = (f) => b.querySelector(`[data-f="${f}"]`);
    b.querySelector("[data-save]").onclick = async () => { try { await api(`/api/admin/help/${id}`, { method: "PUT", auth: true, body: { title: q("title").value, content: q("content").value, sort: Number(q("sort").value || 0), visible: q("visible").checked } }); notify("Saved"); } catch (e) { notify(e.message, "err"); } };
    b.querySelector("[data-del]").onclick = async () => { if (!confirm("Delete this help page?")) return; try { await api(`/api/admin/help/${id}`, { method: "DELETE", auth: true }); loadHelp(); } catch (e) { notify(e.message, "err"); } };
  });
}
$("helpAdd").onclick = async () => { try { await api("/api/admin/help", { method: "POST", auth: true, body: { title: "New help page", content: "", sort: 99 } }); loadHelp(); } catch (e) { notify(e.message, "err"); } };

// ---------- import ----------
async function loadImport() {
  if ($("impId").value) return;
  try { const { settings } = await api("/api/admin/settings", { auth: true }); $("impId").value = settings.google_sheet_id || ""; } catch {}
}
$("impForm").onsubmit = async (e) => {
  e.preventDefault();
  const msg = $("impMsg"), out = $("impOut"), btn = e.currentTarget.querySelector("button");
  btn.disabled = true; msg.className = "form-msg"; msg.textContent = "Importing… this can take a minute."; out.textContent = "";
  try {
    const { summary } = await api("/api/admin/import-sheet", { method: "POST", auth: true, timeout: 120000, body: { sheetId: $("impId").value.trim() || undefined, hideMissing: e.currentTarget.elements.hideMissing.checked } });
    msg.className = "form-msg ok";
    msg.textContent = "Done.";
    // the sheet names photos by file name: point those at the copies already in Supabase (Photos tab)
    try {
      const lib = await api("/api/admin/photos", { auth: true });
      const map = Object.fromEntries(lib.photos.filter((p) => p.folder === "catalog").map((p) => [p.name, p.url]));
      if (Object.keys(map).length && lib.githubRefs) {
        const { products } = await api("/api/admin/photos/relink", { method: "POST", auth: true, body: { map } });
        if (products) msg.textContent = `Done. ${products} product${products === 1 ? "" : "s"} linked to photos in Supabase.`;
      }
    } catch {}
    out.textContent = [
      ...Object.entries(summary.imported).map(([d, n]) => `${deptName(d)}: ${n} imported${summary.hidden[d] ? `, ${summary.hidden[d]} hidden (not in the sheet)` : ""}`),
      `Settings: ${summary.settings}`, `Help pages: ${summary.help}`, ...summary.notes,
    ].join("\n");
  } catch (err) { msg.className = "form-msg err"; msg.textContent = err.message; }
  finally { btn.disabled = false; }
};
