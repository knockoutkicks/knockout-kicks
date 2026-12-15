// Photo tools for the admin panel.
// - Photos are shrunk in the browser before upload (1200 px for product pages, 480 px for cards),
//   so a 10 MB phone photo becomes ~100 KB and the shop stays light on phones.
// - Gallery fields: drop or pick several photos, reorder, remove, or choose from the library.
// - Photos tab: move the shop's GitHub photos into Supabase Storage, and browse/delete the library.
// - "Add from photos": create many products at once, with names filled in from the file names.
import { api } from "./api.js";
import { esc, inr, notify, src } from "./ui.js";

export const PHOTO_ACCEPT = "image/*";
const FULL_BOX = 1200;
const SMALL_BOX = 480;

// ---------- shrinking ----------
async function decode(file) {
  try {
    return await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    const url = URL.createObjectURL(file);
    try {
      const img = new Image();
      img.src = url;
      await img.decode();
      return img;
    } catch {
      throw new Error(`“${file.name}” can't be opened in this browser. Save it as JPG or PNG and try again.`);
    } finally {
      URL.revokeObjectURL(url);
    }
  }
}
const dims = (img) => [img.width || img.naturalWidth, img.height || img.naturalHeight];
// Halve the size in steps: one big jump makes thin lines (laces, logos) jagged.
function fit(img, box) {
  let [w, h] = dims(img);
  const k = Math.min(1, box / Math.max(w, h));
  const tw = Math.max(1, Math.round(w * k)), th = Math.max(1, Math.round(h * k));
  let source = img;
  while (w / 2 > tw * 1.2) {
    w = Math.round(w / 2); h = Math.round(h / 2);
    const c = Object.assign(document.createElement("canvas"), { width: w, height: h });
    const x = c.getContext("2d"); x.imageSmoothingQuality = "high"; x.drawImage(source, 0, 0, w, h);
    source = c;
  }
  const c = Object.assign(document.createElement("canvas"), { width: tw, height: th });
  const x = c.getContext("2d"); x.imageSmoothingQuality = "high"; x.drawImage(source, 0, 0, tw, th);
  return c;
}
function hasAlpha(c) {
  const d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data;
  for (let i = 3; i < d.length; i += 28) if (d[i] < 250) return true;
  return false;
}
const toBlob = (c, type, q) => new Promise((ok) => c.toBlob(ok, type, q));
async function encode(c, alpha, q) {
  const webp = await toBlob(c, "image/webp", q);
  if (webp && webp.type === "image/webp") return webp;
  // Safari can't make WebP: keep see-through backgrounds as PNG, everything else as JPEG
  return alpha ? toBlob(c, "image/png") : toBlob(c, "image/jpeg", 0.86);
}
/** File → { full, small } blobs */
export async function shrinkPhoto(file) {
  const img = await decode(file);
  try {
    const full = fit(img, FULL_BOX);
    const small = fit(full, SMALL_BOX);
    const alpha = hasAlpha(small);
    return { full: await encode(full, alpha, 0.82), small: await encode(small, alpha, 0.74) };
  } finally {
    img.close?.();
  }
}

/** Upload a photo (File, or ready-made {full, small}) → its public URL */
export async function uploadPhoto(file, folder, { name, upsert, fileName } = {}) {
  const { full, small } = file instanceof Blob ? await shrinkPhoto(file) : file;
  const ext = { "image/webp": "webp", "image/png": "png", "image/jpeg": "jpg", "image/avif": "avif", "image/gif": "gif" }[full.type] || "webp";
  const base = String(fileName || file.name || "photo").replace(/\.[^.]+$/, "");
  const fd = new FormData();
  fd.append("folder", folder || "products"); // text fields go before the files
  if (name) fd.append("name", name);
  if (upsert) fd.append("upsert", "1");
  fd.append("file", full, `${base}.${ext}`);
  if (small) fd.append("small", small, `${base}.${ext}`);
  const { url } = await api("/api/admin/upload", { method: "POST", auth: true, form: fd, timeout: 90000 });
  return url;
}

// Run fn over items, a few at a time.
async function each(items, n, fn) {
  let i = 0;
  await Promise.all(Array.from({ length: Math.min(n, items.length) }, async () => { while (i < items.length) { const k = i++; await fn(items[k], k); } }));
}

// ---------- details from a file name ----------
const UPPER = new Set(["aj1", "aj4", "aj3", "aj11", "sb", "og", "nb", "gs", "se", "sp", "qs", "x", "ii", "iii", "usa", "uk", "gmt", "pvd"]);
/** "aj1-high-pollen.webp" → "AJ1 High Pollen". Camera names (IMG_2034) → "" */
export function nameFromFile(fileName) {
  let b = baseName(fileName);
  b = b.replace(/[-_.]+/g, " ").replace(/\s+/g, " ").trim();
  if (!b || /^(img|dsc|dscn|dcim|pxl|photo|image|screenshot|whatsapp image|wa)\b[\s\d]*/i.test(b) || /^[\d\s]+$/.test(b)) return "";
  return b.split(" ").map((w) => (UPPER.has(w.toLowerCase()) ? w.toUpperCase() : w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())).join(" ");
}
/** File name without extension, upload stamp ("--mxo3abc"), copy marks ("(2)", " copy") or view words (front/back…) */
function baseName(fileName) {
  let b = String(fileName || "").split("/").pop();
  b = b.replace(/\.[a-z0-9]{2,5}$/i, "").replace(/\.(webp|jpe?g|png)$/i, "");
  b = b.replace(/--[a-z0-9]+$/i, "").replace(/\s*\(\d+\)$/, "").replace(/[-_ ]copy$/i, "");
  for (let i = 0; i < 2; i++) b = b.replace(/[-_ .]+(front|back|side|top|sole|box|view|detail)$/i, "");
  return b;
}
/** Group key for photos of the same product: "tee-front" and "tee-back" → "tee" */
const groupKey = (fileName) => baseName(fileName).toLowerCase().replace(/[-_ .]+/g, "-");
const isBack = (fileName) => /(^|[-_ .])back([-_ .]|\.[a-z]+$|$)/i.test(fileName);
/** Same rules as the Google Sheet import: Jordan, Nike, Yeezy… */
export function brandFamily(v) {
  const t = String(v || "").toLowerCase();
  if (t.includes("yeezy")) return "Yeezy";
  if (t.includes("jordan") || t.includes("jumpman") || /\baj\d/.test(t)) return "Jordan";
  if (t.includes("adidas") || t.includes("samba") || t.includes("gazelle") || t.includes("campus")) return "Adidas";
  if (t.includes("new balance") || /\bnb\b/.test(t)) return "New Balance";
  if (t.includes("asics")) return "Asics";
  if (t.includes("onitsuka")) return "Onitsuka Tiger";
  if (t.includes("puma")) return "Puma";
  if (t.includes("converse")) return "Converse";
  if (t.includes("nike") || t.includes("dunk") || t.includes("air max") || t.includes("air force") || /\bsb\b/.test(t)) return "Nike";
  return "";
}
export const DEFAULT_SIZES = { sneakers: "6, 7, 8, 9, 10, 11, 12", clothing: "S, M, L, XL", accessories: "", watches: "Leather" };

// ---------- gallery field ----------
const thumbTile = (ref, k, multi, n) => `<div class="ptile" data-k="${k}">
  <img src="${src(ref, "sm")}" alt="" loading="lazy" decoding="async">
  ${k === 0 && multi && n > 1 ? `<span class="pmain">Main</span>` : ""}
  <div class="pacts">${multi && n > 1 ? `<button type="button" data-mv="-1" aria-label="Move left" ${k === 0 ? "disabled" : ""}>←</button><button type="button" data-mv="1" aria-label="Move right" ${k === n - 1 ? "disabled" : ""}>→</button>` : ""}<button type="button" data-rm aria-label="Remove photo">✕</button></div>
</div>`;

/**
 * Turns a hidden input/textarea holding photo references into a photo gallery.
 * @param {HTMLElement} host  the .pgal element
 * @param {{input:HTMLInputElement|HTMLTextAreaElement, multi:boolean, folder:()=>string, onChange:()=>void, onFiles?:(files:File[])=>void}} o
 */
export function photoGallery(host, o) {
  const get = () => String(o.input.value || "").split(/\n/).map((s) => s.trim()).filter(Boolean);
  const set = (list) => { o.input.value = (o.multi ? list : list.slice(-1)).join("\n"); paint(); o.onChange?.(); };
  let busy = 0;
  function paint() {
    const list = get();
    host.innerHTML = list.map((r, k) => thumbTile(r, k, o.multi, list.length)).join("") +
      Array.from({ length: busy }, () => `<div class="ptile up"><span class="spin dark"></span></div>`).join("") +
      `<label class="ptile add"><input type="file" accept="${PHOTO_ACCEPT}" ${o.multi ? "multiple" : ""} hidden><b>+</b><span>${o.multi ? "Add photos" : list.length ? "Replace" : "Add photo"}</span><small>or drop here</small></label>
       <button type="button" class="ptile lib"><b>▦</b><span>From library</span></button>`;
    host.querySelector("input[type=file]").onchange = (e) => { add([...e.target.files]); e.target.value = ""; };
    host.querySelector(".lib").onclick = async () => { const urls = await pickFromLibrary({ multi: o.multi }); if (urls.length) set(o.multi ? [...get(), ...urls] : urls); };
    host.querySelectorAll("[data-rm]").forEach((b) => (b.onclick = () => { const l = get(); l.splice(+b.closest(".ptile").dataset.k, 1); set(l); }));
    host.querySelectorAll("[data-mv]").forEach((b) => (b.onclick = () => {
      const l = get(), k = +b.closest(".ptile").dataset.k, j = k + +b.dataset.mv;
      [l[k], l[j]] = [l[j], l[k]]; set(l);
    }));
  }
  async function add(files) {
    files = files.filter((f) => /^image\//.test(f.type) || /\.(heic|heif|jpe?g|png|webp|avif|gif)$/i.test(f.name));
    if (!files.length) return;
    if (!o.multi) files = files.slice(0, 1);
    o.onFiles?.(files);
    busy += files.length; paint();
    const done = [];
    await each(files, 3, async (f, k) => {
      try { done[k] = await uploadPhoto(f, o.folder()); }
      catch (e) { notify(e.message, "err"); }
      finally { busy--; }
    });
    const urls = done.filter(Boolean);
    if (urls.length) { set(o.multi ? [...get(), ...urls] : urls); notify(urls.length === 1 ? "Photo added" : `${urls.length} photos added`); }
    else paint();
  }
  // drag and drop anywhere on the gallery
  host.addEventListener("dragover", (e) => { if ([...(e.dataTransfer?.types || [])].includes("Files")) { e.preventDefault(); host.classList.add("drop"); } });
  host.addEventListener("dragleave", (e) => { if (!host.contains(e.relatedTarget)) host.classList.remove("drop"); });
  host.addEventListener("drop", (e) => { e.preventDefault(); host.classList.remove("drop"); add([...(e.dataTransfer?.files || [])]); });
  paint();
  return { refresh: paint, add };
}

// ---------- library ----------
let LIB = null;
async function library(force) {
  if (!LIB || force) LIB = await api("/api/admin/photos", { auth: true });
  return LIB;
}
const kb = (n) => (n > 1e6 ? (n / 1e6).toFixed(1) + " MB" : Math.max(1, Math.round(n / 1e3)) + " KB");
const prettyFile = (n) => nameFromFile(n) || n;

function overlay(html, cls = "") {
  const el = document.createElement("div");
  el.className = "pmodal " + cls;
  el.innerHTML = `<div class="pmodal-card panel" role="dialog" aria-modal="true">${html}</div>`;
  document.body.appendChild(el);
  requestAnimationFrame(() => el.classList.add("open"));
  const close = () => { el.classList.remove("open"); setTimeout(() => el.remove(), 200); };
  el.addEventListener("click", (e) => { if (e.target === el) close(); });
  return { el, close };
}

/** Lets the admin choose photos from the library. Resolves to a list of URLs (empty if cancelled). */
export function pickFromLibrary({ multi = true } = {}) {
  return new Promise((resolve) => {
    const { el, close: shut } = overlay(`
      <div class="pm-head"><div><span class="label">Photo library</span><h3>Choose ${multi ? "photos" : "a photo"}</h3></div><button type="button" class="qv-close" style="position:static" data-x>Close ✕</button></div>
      <div class="adm-bar"><label class="bsearch"><input type="search" placeholder="Search by name" aria-label="Search photos" data-q></label>
        <label class="check"><input type="checkbox" data-unused> Unused only</label><span class="muted" data-n></span></div>
      <div class="pgrid" data-grid><div class="center-note"><span class="spin dark"></span></div></div>
      <div class="pm-foot"><button type="button" class="btn sec" data-x>Cancel</button><button type="button" class="btn" data-ok disabled>Add</button></div>`);
    const picked = new Set();
    let all = [];
    const finish = (urls) => { shut(); resolve(urls); };
    el.querySelectorAll("[data-x]").forEach((b) => (b.onclick = () => finish([])));
    const ok = el.querySelector("[data-ok]");
    ok.onclick = () => finish([...picked]);
    const grid = el.querySelector("[data-grid]");
    function paint() {
      const q = el.querySelector("[data-q]").value.trim().toLowerCase(), unused = el.querySelector("[data-unused]").checked;
      const list = all.filter((p) => (!q || p.name.toLowerCase().includes(q)) && (!unused || !p.used));
      el.querySelector("[data-n]").textContent = `${list.length} photo${list.length === 1 ? "" : "s"}`;
      grid.innerHTML = list.map((p) => `<button type="button" class="pcell${picked.has(p.url) ? " on" : ""}" data-u="${esc(p.url)}"><img src="${src(p.url, "sm")}" alt="" loading="lazy"><span>${esc(prettyFile(p.name))}</span><small>${p.used ? `in ${p.used} product${p.used === 1 ? "" : "s"}` : "unused"} · ${esc(p.folder)}</small></button>`).join("")
        || `<p class="muted" style="grid-column:1/-1">No photos here yet. Upload some in the Photos tab, or straight into a product.</p>`;
      grid.querySelectorAll("[data-u]").forEach((b) => (b.onclick = () => {
        const u = b.dataset.u;
        if (!multi) { picked.clear(); grid.querySelectorAll(".pcell.on").forEach((x) => x.classList.remove("on")); }
        picked.has(u) ? picked.delete(u) : picked.add(u);
        b.classList.toggle("on", picked.has(u));
        ok.disabled = !picked.size;
        ok.textContent = picked.size > 1 ? `Add ${picked.size} photos` : "Add";
      }));
    }
    el.querySelector("[data-q]").oninput = paint;
    el.querySelector("[data-unused]").onchange = paint;
    library().then((r) => { all = r.photos; paint(); }).catch((e) => { grid.innerHTML = `<p class="form-msg err">${esc(e.message)}</p>`; });
  });
}

// ---------- Photos tab ----------
export async function loadPhotosTab(box) {
  box.innerHTML = `<div class="center-note"><span class="spin dark"></span></div>`;
  let r;
  try { r = await library(true); }
  catch (e) { box.innerHTML = `<p class="form-msg err">${esc(e.message)}</p>`; return; }
  const moveCard = r.githubRefs
    ? `<div class="box panel pmove"><h3>Move the shop's photos into Supabase</h3>
        <p class="hint">${r.githubProducts} photo link${r.githubProducts === 1 ? "" : "s"} in your products still point at the photos in GitHub. This copies all the shop's photos (already resized) into your Supabase photo storage and points the products at them, so from now on everything is managed here. Nothing is deleted from GitHub. Safe to run again.</p>
        <button class="btn" type="button" data-move>Move photos now</button><div class="pbar" hidden><i></i></div><div class="form-msg" data-mmsg></div></div>`
    : `<div class="box panel pmove done"><h3>✓ All product photos are in Supabase</h3><p class="hint">Add or change photos from any product, from the library below, or with “Add from photos”.</p></div>`;
  box.innerHTML = `${moveCard}
    <div class="box panel" style="margin-top:16px">
      <div class="pm-head"><div><h3 style="margin:0">Photo library</h3><p class="hint" style="margin:4px 0 0">${r.photos.length} photo${r.photos.length === 1 ? "" : "s"} · used ones can't be deleted</p></div>
        <label class="btn sec" style="cursor:pointer">Upload photos<input type="file" accept="${PHOTO_ACCEPT}" multiple hidden data-up></label></div>
      <div class="adm-bar" style="margin-top:12px"><label class="bsearch"><input type="search" placeholder="Search by name" aria-label="Search photos" data-q></label>
        <select class="adm-sel" data-f aria-label="Folder"><option value="">All folders</option>${[...new Set(r.photos.map((p) => p.folder))].map((f) => `<option>${esc(f)}</option>`).join("")}</select>
        <label class="check"><input type="checkbox" data-unused> Unused only</label></div>
      <div class="pgrid big" data-grid></div>
    </div>`;
  const grid = box.querySelector("[data-grid]");
  function paint() {
    const q = box.querySelector("[data-q]").value.trim().toLowerCase(), f = box.querySelector("[data-f]").value, unused = box.querySelector("[data-unused]").checked;
    const list = r.photos.filter((p) => (!q || p.name.toLowerCase().includes(q)) && (!f || p.folder === f) && (!unused || !p.used));
    grid.innerHTML = list.map((p) => `<div class="pcell"><img src="${src(p.url, "sm")}" alt="" loading="lazy"><span>${esc(prettyFile(p.name))}</span><small>${p.used ? `in ${p.used} product${p.used === 1 ? "" : "s"}` : "unused"} · ${kb(p.size)}</small>
      <div class="pc-acts"><button type="button" class="linkbtn" data-copy="${esc(p.url)}">Copy link</button>${p.used ? "" : `<button type="button" class="linkbtn danger" data-del="${esc(p.url)}">Delete</button>`}</div></div>`).join("")
      || `<p class="muted" style="grid-column:1/-1">No photos match.</p>`;
    grid.querySelectorAll("[data-copy]").forEach((b) => (b.onclick = async () => { try { await navigator.clipboard.writeText(b.dataset.copy); notify("Link copied"); } catch { prompt("Photo link:", b.dataset.copy); } }));
    grid.querySelectorAll("[data-del]").forEach((b) => (b.onclick = async () => {
      if (!confirm("Delete this photo for good?")) return;
      try { await api("/api/admin/photos?url=" + encodeURIComponent(b.dataset.del), { method: "DELETE", auth: true }); r.photos = r.photos.filter((p) => p.url !== b.dataset.del); paint(); notify("Photo deleted"); }
      catch (e) { notify(e.message, "err"); }
    }));
  }
  box.querySelector("[data-q]").oninput = paint;
  box.querySelector("[data-f]").onchange = paint;
  box.querySelector("[data-unused]").onchange = paint;
  box.querySelector("[data-up]").onchange = async (e) => {
    const files = [...e.target.files]; e.target.value = "";
    if (!files.length) return;
    notify(`Uploading ${files.length} photo${files.length === 1 ? "" : "s"}…`);
    let n = 0;
    await each(files, 3, async (f) => { try { await uploadPhoto(f, "products"); n++; } catch (err) { notify(err.message, "err"); } });
    notify(`${n} photo${n === 1 ? "" : "s"} uploaded`);
    loadPhotosTab(box);
  };
  paint();
  box.querySelector("[data-move]")?.addEventListener("click", (e) => moveGithubPhotos(box, e.target));
}

// Copy every photo from the website's /images folder (the 1200 px + 480 px copies made at build time)
// into Supabase Storage → catalog/<same name>, then point the products at them.
async function moveGithubPhotos(box, btn) {
  const msg = box.querySelector("[data-mmsg]"), bar = box.querySelector(".pbar"), fill = bar.firstElementChild;
  btn.disabled = true; bar.hidden = false; msg.className = "form-msg"; msg.textContent = "Getting the list of photos…";
  try {
    const { photos } = await fetch("images/manifest.json", { cache: "no-store" }).then((x) => { if (!x.ok) throw new Error("The photo list (images/manifest.json) isn't on the website yet. Wait for Cloudflare to finish publishing and try again."); return x.json(); });
    const map = {}, failed = [];
    let done = 0;
    await each(photos, 4, async (name) => {
      try {
        const [full, small] = await Promise.all([`images/${name}`, `images/sm/${name}`].map((u) => fetch(u).then((x) => { if (!x.ok) throw new Error(`${u}: ${x.status}`); return x.blob(); })));
        map[name] = await uploadPhoto({ full, small }, "catalog", { name, upsert: true, fileName: name });
      } catch (e) { failed.push(`${name} (${e.message})`); }
      done++;
      fill.style.width = `${Math.round((done / photos.length) * 100)}%`;
      msg.textContent = `Copied ${done - failed.length} of ${photos.length} photos…`;
    });
    msg.textContent = "Pointing the products at the new photos…";
    const { products } = await api("/api/admin/photos/relink", { method: "POST", auth: true, body: { map } });
    msg.className = failed.length ? "form-msg err" : "form-msg ok";
    msg.textContent = `Done: ${Object.keys(map).length} photos copied, ${products} product${products === 1 ? "" : "s"} updated.` + (failed.length ? ` ${failed.length} failed: ${failed.slice(0, 5).join(", ")}${failed.length > 5 ? "…" : ""}. Press the button again to retry them.` : "");
    notify("Photos moved to Supabase");
    if (!failed.length) setTimeout(() => loadPhotosTab(box), 1800);
    else btn.disabled = false;
  } catch (e) {
    msg.className = "form-msg err"; msg.textContent = e.message; btn.disabled = false;
  }
}

// ---------- Add from photos (many products at once) ----------
/**
 * @param {{depts:any[], subs:any[], dept?:string, onDone:()=>void, newSub:(dept:string,name:string)=>Promise<any>}} o
 */
export function openBulkAdd(o) {
  const { el, close } = overlay(`
    <div class="pm-head"><div><span class="label">Add products</span><h3>Add from photos</h3></div><button type="button" class="qv-close" style="position:static" data-x>Close ✕</button></div>
    <p class="hint" style="margin-top:0">Pick photos and one product is made per photo. Photos with the same name plus “front”, “back” or “side” (tee-front.jpg, tee-back.jpg) become one product. Names come from the file names, so check them, add prices, then press Create.</p>
    <div class="bulk-top">
      <label class="fld"><span>Department</span><select data-dept>${o.depts.map((d) => `<option value="${esc(d.id)}">${esc(d.name)}</option>`).join("")}</select></label>
      <label class="fld"><span>Price for all (₹)</span><input type="number" min="0" step="1" data-allprice placeholder="optional"></label>
      <label class="fld"><span>Discount % for all</span><input type="number" min="0" max="90" step="1" data-alloff placeholder="0"></label>
      <label class="fld"><span>Sizes for all</span><input data-allsizes></label>
    </div>
    <div class="bulk-drop" data-drop><label class="btn" style="cursor:pointer">Choose photos<input type="file" accept="${PHOTO_ACCEPT}" multiple hidden data-files></label><button type="button" class="btn sec" data-lib>From library</button><span class="muted">or drop photos here</span></div>
    <div class="bulk-rows" data-rows></div>
    <div class="pm-foot"><label class="check" style="margin-right:auto"><input type="checkbox" data-show checked> Show in the shop straight away</label><button type="button" class="btn sec" data-x>Cancel</button><button type="button" class="btn" data-go disabled>Create products</button></div>
    <div class="form-msg" data-msg></div>`, "wide");
  const $ = (s) => el.querySelector(s);
  if (o.dept) $("[data-dept]").value = o.dept;
  let rows = [];
  const dept = () => $("[data-dept]").value;
  const subsOf = (d) => o.subs.filter((s) => s.department_id === d);
  const subFor = (d, name) => {
    if (d !== "sneakers") return "";
    const fam = brandFamily(name);
    const hit = subsOf(d).find((s) => s.name.toLowerCase() === fam.toLowerCase());
    return hit ? String(hit.id) : fam ? "new:" + fam : "";
  };
  $("[data-allsizes]").value = DEFAULT_SIZES[dept()] ?? "";
  $("[data-dept]").onchange = () => {
    $("[data-allsizes]").value = DEFAULT_SIZES[dept()] ?? "";
    rows.forEach((r) => { r.sub = subFor(dept(), r.name); r.sizes = $("[data-allsizes]").value; });
    paint();
  };
  const close2 = () => { rows.forEach((r) => r.items.forEach((it) => it.preview && URL.revokeObjectURL(it.preview))); close(); };
  el.querySelectorAll("[data-x]").forEach((b) => (b.onclick = close2));

  function addItems(items) {
    // items: [{file?, url?, name}] → grouped into products
    for (const it of items) {
      const key = groupKey(it.name);
      let r = rows.find((x) => x.key === key && !x.done);
      if (!r) {
        const name = nameFromFile(it.name);
        r = { key, name, sub: subFor(dept(), name), price: $("[data-allprice]").value, off: $("[data-alloff]").value || "0", sizes: $("[data-allsizes]").value, items: [], status: "" };
        rows.push(r);
      }
      r.items.push({ ...it, back: isBack(it.name), preview: it.file ? URL.createObjectURL(it.file) : null });
    }
    paint();
  }
  const subOptions = (r) => {
    const list = subsOf(dept());
    const extra = r.sub.startsWith("new:") ? `<option value="${esc(r.sub)}" selected>${esc(r.sub.slice(4))} (new)</option>` : "";
    return `<option value="">— none —</option>${extra}${list.map((s) => `<option value="${s.id}" ${String(s.id) === r.sub ? "selected" : ""}>${esc(s.name)}</option>`).join("")}`;
  };
  function paint() {
    const box = $("[data-rows]");
    box.innerHTML = rows.length ? `<div class="bulk-head"><span>Photos</span><span>Name</span><span>${dept() === "sneakers" ? "Brand" : "Sub-category"}</span><span>Price ₹</span><span>Disc. %</span><span>${dept() === "watches" ? "Straps" : "Sizes"}</span><span></span></div>` + rows.map((r, k) => `<div class="bulk-row${r.done ? " done" : ""}" data-k="${k}">
      <div class="bulk-pics">${r.items.map((it) => `<img src="${it.preview || src(it.url, "sm")}" alt="" title="${esc(it.name)}${it.back ? " (back)" : ""}">`).join("")}</div>
      <input data-f="name" value="${esc(r.name)}" placeholder="Product name" aria-label="Name" ${r.done ? "disabled" : ""}>
      <select data-f="sub" aria-label="Sub-category" ${r.done ? "disabled" : ""}>${subOptions(r)}</select>
      <input data-f="price" type="number" min="0" step="1" value="${esc(r.price)}" placeholder="0" aria-label="Price" ${r.done ? "disabled" : ""}>
      <input data-f="off" type="number" min="0" max="90" step="1" value="${esc(r.off)}" aria-label="Discount %" ${r.done ? "disabled" : ""}>
      <input data-f="sizes" value="${esc(r.sizes)}" aria-label="Sizes" ${r.done ? "disabled" : ""}>
      <div class="bulk-st">${r.done ? "✓" : r.status === "busy" ? `<span class="spin dark"></span>` : `<button type="button" class="qbtn" data-rm aria-label="Remove">✕</button>`}</div>
      ${r.error ? `<div class="form-msg err bulk-err">${esc(r.error)}</div>` : ""}
    </div>`).join("") : "";
    box.querySelectorAll(".bulk-row").forEach((row) => {
      const r = rows[+row.dataset.k];
      row.querySelectorAll("[data-f]").forEach((i) => (i.oninput = i.onchange = () => {
        r[i.dataset.f] = i.value;
        if (i.dataset.f === "name" && dept() === "sneakers" && !r.subTouched) { r.sub = subFor(dept(), r.name); row.querySelector('[data-f="sub"]').innerHTML = subOptions(r); }
        if (i.dataset.f === "sub") r.subTouched = true;
        check();
      }));
      row.querySelector("[data-rm]")?.addEventListener("click", () => { rows.splice(+row.dataset.k, 1); paint(); });
    });
    check();
  }
  const todo = () => rows.filter((r) => !r.done);
  function check() {
    const n = todo().length;
    $("[data-go]").disabled = !n;
    $("[data-go]").textContent = n ? `Create ${n} product${n === 1 ? "" : "s"}` : "Create products";
  }
  ["allprice", "alloff", "allsizes"].forEach((f) => ($(`[data-${f}]`).oninput = () => {
    const key = { allprice: "price", alloff: "off", allsizes: "sizes" }[f], v = $(`[data-${f}]`).value;
    todo().forEach((r) => (r[key] = v));
    paint();
  }));
  const pick = (files) => addItems(files.filter((f) => /^image\//.test(f.type) || /\.(heic|heif|jpe?g|png|webp|avif|gif)$/i.test(f.name)).map((f) => ({ file: f, name: f.name })));
  $("[data-files]").onchange = (e) => { pick([...e.target.files]); e.target.value = ""; };
  $("[data-lib]").onclick = async () => { const urls = await pickFromLibrary({ multi: true }); addItems(urls.map((u) => ({ url: u, name: decodeURIComponent(u.split("/").pop()) }))); };
  const drop = $("[data-drop]");
  el.addEventListener("dragover", (e) => { if ([...(e.dataTransfer?.types || [])].includes("Files")) { e.preventDefault(); drop.classList.add("drop"); } });
  el.addEventListener("dragleave", (e) => { if (!el.contains(e.relatedTarget)) drop.classList.remove("drop"); });
  el.addEventListener("drop", (e) => { e.preventDefault(); drop.classList.remove("drop"); pick([...(e.dataTransfer?.files || [])]); });

  $("[data-go]").onclick = async () => {
    const list = todo();
    const bad = list.find((r) => !r.name.trim() || !(Number(r.price) > 0));
    const msg = $("[data-msg]");
    if (bad) { msg.className = "form-msg err"; msg.textContent = `Every product needs a name and a price${bad.name ? ` (check “${bad.name}”)` : ""}.`; return; }
    msg.textContent = "";
    $("[data-go]").disabled = true;
    const d = dept(), show = $("[data-show]").checked;
    let made = 0;
    for (const r of list) {
      r.status = "busy"; r.error = ""; paint();
      try {
        // a brand that doesn't exist yet is created once and reused
        if (r.sub.startsWith("new:")) {
          const name = r.sub.slice(4);
          const s = o.subs.find((x) => x.department_id === d && x.name.toLowerCase() === name.toLowerCase()) || (await o.newSub(d, name));
          rows.filter((x) => x.sub === r.sub).forEach((x) => (x.sub = String(s.id)));
        }
        const urls = [];
        await each(r.items, 3, async (it, k) => { urls[k] = it.url || (await uploadPhoto(it.file, d)); });
        const front = r.items.map((it, k) => (it.back ? null : urls[k])).filter(Boolean), back = r.items.map((it, k) => (it.back ? urls[k] : null)).filter(Boolean);
        const sizes = String(r.sizes || "").split(/[,;]/).map((s) => s.trim()).filter(Boolean);
        const sub = r.sub ? o.subs.find((s) => String(s.id) === r.sub) : null;
        const body = {
          department_id: d,
          subcategory_id: r.sub ? Number(r.sub) : null,
          name: r.name.trim(),
          price: Math.round(Number(r.price)),
          offer_pct: Math.min(90, Math.max(0, Math.round(Number(r.off) || 0))),
          sizes,
          size_label: d === "watches" ? "Strap" : d === "sneakers" ? "UK size" : sizes.length ? "Size" : null,
          brand: d === "sneakers" ? (sub?.name || brandFamily(r.name) || null) : null,
          in_stock: true,
          visible: show,
        };
        if (d === "sneakers") { const ordered = [...front, ...back]; body.image = ordered[0] || null; body.condition_photos = ordered.slice(1); }
        else { body.photos = front.length ? front : urls; if (d === "clothing") body.photos_back = front.length ? back : []; }
        // one "colour" so customers have something to pick; rename it in the product editor if there are more
        if (d !== "sneakers") body.colours = [{ n: "As pictured", c: "#8A8D93" }];
        await api("/api/admin/products", { method: "POST", auth: true, body });
        r.done = true; r.status = ""; made++;
      } catch (e) {
        r.status = ""; r.error = e.message;
      }
      paint();
    }
    const left = todo().length;
    msg.className = left ? "form-msg err" : "form-msg ok";
    msg.textContent = left ? `${made} created. ${left} couldn't be saved (see the red notes), fix them and press Create again.` : `${made} product${made === 1 ? "" : "s"} created${show ? " and shown in the shop" : ""}.`;
    LIB = null;
    o.onDone();
    if (!left) setTimeout(close2, 1400);
    else check();
  };
  return { close: close2 };
}
