// Copies products, settings and help pages from the old Google Sheet into Supabase.
// Used by the admin panel button and by `npm run import-sheet`.
import { tx } from "./db.js";
import { slugify } from "./products.js";

export function parseCSV(t) {
  const rows = [];
  let row = [], f = "", q = false;
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (q) {
      if (c === '"') {
        if (t[i + 1] === '"') { f += '"'; i++; } else q = false;
      } else f += c;
    } else if (c === '"') q = true;
    else if (c === ",") { row.push(f); f = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && t[i + 1] === "\n") i++;
      row.push(f); rows.push(row); row = []; f = "";
    } else f += c;
  }
  if (f !== "" || row.length) { row.push(f); rows.push(row); }
  return rows;
}

export function csvToObjects(text) {
  const rows = parseCSV(text);
  if (!rows.length) return [];
  const head = rows[0].map((h) => h.trim().toLowerCase().replace(/\s+/g, "_"));
  return rows
    .slice(1)
    .filter((r) => r.some((c) => String(c).trim()))
    .map((r) => Object.fromEntries(head.map((h, i) => [h, String(r[i] ?? "").trim()])));
}

/** Download one tab of a Google Sheet that is shared as "Anyone with the link: Viewer". */
export async function fetchSheetTab(sheetId, name) {
  const url = `https://docs.google.com/spreadsheets/d/${encodeURIComponent(sheetId)}/gviz/tq?tqx=out:csv&headers=1&sheet=${encodeURIComponent(name)}`;
  const r = await fetch(url, { signal: AbortSignal.timeout(15_000) });
  if (!r.ok) throw new Error(`Google Sheet tab "${name}" returned ${r.status}. Is the sheet shared as "Anyone with the link"?`);
  return r.text();
}

// ---------- value helpers (same rules as the old site) ----------
const num = (v) => Math.round(+String(v ?? "").replace(/[^0-9.]/g, "") || 0);
const yes = (v) => /^(y|yes|true|1)$/i.test(String(v ?? "").trim());
const isShown = (r) => !r.show || !/^(n|no|false|0|hide)$/i.test(r.show.trim());
const list = (v) => String(v ?? "").split(/[,;\n]/).map((s) => s.trim()).filter(Boolean);
const photos = (v) => String(v ?? "").split(/[;\n]/).map((s) => s.trim().replace(/^images\//, "")).filter(Boolean);
const one = (v) => photos(v)[0] || null;
const text = (v) => (String(v ?? "").trim() || null);
function colours(v) {
  return String(v ?? "")
    .split(/[;\n]/)
    .map((s) => s.trim())
    .filter(Boolean)
    .map((s) => {
      const m = s.match(/^(.*?)\s*(#[0-9a-f]{6}|#[0-9a-f]{3})\s*$/i);
      return m ? { n: (m[1] || m[2]).trim(), c: m[2] } : { n: s, c: "#8A8D93" };
    });
}
const WATCH_SUB = { diver: "Diver", gmt: "GMT", chrono: "Chronograph", plain: "Classic" };
// Sneakers are grouped by brand family (Jordan, Nike, Yeezy…) even when the sheet's
// brand column holds a model line like "AIR JORDAN 1 HIGH OG".
export function brandFamily(v) {
  const t = String(v || "").toLowerCase();
  if (t.includes("yeezy")) return "Yeezy";
  if (t.includes("jordan") || t.includes("jumpman")) return "Jordan";
  if (t.includes("adidas")) return "Adidas";
  if (t.includes("new balance")) return "New Balance";
  if (t.includes("asics")) return "Asics";
  if (t.includes("onitsuka")) return "Onitsuka Tiger";
  if (t.includes("puma")) return "Puma";
  if (t.includes("converse")) return "Converse";
  if (t.includes("nike") || t.includes("dunk") || t.includes("air max") || t.includes("air force")) return "Nike";
  const w = String(v || "").trim().split(/\s+/)[0] || "Other";
  return w.charAt(0).toUpperCase() + w.slice(1).toLowerCase();
}

// Each tab → product rows
const MAP = {
  Sneakers: {
    dept: "sneakers",
    keep: (r) => r.name && r.image,
    row: (r) => ({
      sub: brandFamily(r.brand || r.name),
      name: r.name,
      brand: text(r.brand),
      colourway: text(r.colourway),
      description: text(r.description),
      price: num(r.price),
      offer_pct: Math.min(90, num(r.offer_pct)),
      offer_label: text(r.offer_label),
      deal_of_the_week: yes(r.deal_of_the_week),
      condition: text(r.condition),
      sizes: r.sizes ? list(r.sizes) : ["6", "7", "8", "9", "10", "11", "12"],
      size_label: "UK size",
      image: one(r.image),
      condition_photos: photos(r.condition_photos),
    }),
  },
  Clothing: {
    dept: "clothing",
    keep: (r) => r.name,
    row: (r) => ({
      sub: r.category || "Clothing",
      name: r.name,
      description: text(r.description),
      price: num(r.price),
      sizes: list(r.sizes || "S, M, L, XL"),
      size_label: "Size",
      colours: colours(r.colours).length ? colours(r.colours) : [{ n: "Black", c: "#1C1D21" }],
      style: (r.style || "hoodie").toLowerCase(),
      print_text: text(r.print_text),
      photos: photos(r.photo_front),
      photos_back: photos(r.photo_back),
      offer_pct: Math.min(90, num(r.offer_pct)),
      offer_label: text(r.offer_label),
    }),
  },
  Accessories: {
    dept: "accessories",
    keep: (r) => r.name,
    row: (r) => ({
      sub: r.category || "Accessories",
      name: r.name,
      description: text(r.description),
      price: num(r.price),
      sizes: list(r.sizes),
      size_label: text(r.size_label) || "Size",
      colours: colours(r.colours).length ? colours(r.colours) : [{ n: "Black", c: "#1C1C1E" }],
      style: (r.style || "tophandle").toLowerCase(),
      photos: photos(r.photos),
      offer_pct: Math.min(90, num(r.offer_pct)),
      offer_label: text(r.offer_label),
    }),
  },
  Watches: {
    dept: "watches",
    keep: (r) => r.name,
    row: (r) => {
      const st = (r.style || "plain").toLowerCase();
      return {
        sub: r.category || WATCH_SUB[st] || "Classic",
        name: r.name,
        spec: text(r.spec),
        description: text(r.description) || "Movement, case and strap details.",
        price: num(r.price),
        sizes: list(r.straps || "Leather"),
        size_label: "Strap",
        colours: colours(r.dials).length ? colours(r.dials) : [{ n: "Black dial", c: "#141518" }],
        style: st,
        case_colour: text(r.case_colour) || "#C9CCD2",
        strap_colour: text(r.strap_colour) || "#3A2A1E",
        photos: photos(r.photos),
        offer_pct: Math.min(90, num(r.offer_pct)),
        offer_label: text(r.offer_label),
      };
    },
  },
};
const REQUIRED = { Sneakers: ["name", "image"], Clothing: ["name"], Accessories: ["name"], Watches: ["name"], Settings: ["key"], Help: ["title"] };

/**
 * @param {{sheetId?:string, hideMissing?:boolean, fetchTab?:(name:string)=>Promise<string>}} o
 * hideMissing: products in a department that are not in the sheet any more get hidden (not deleted).
 */
export async function importFromSheet({ sheetId, hideMissing = true, fetchTab } = {}) {
  const get = fetchTab || ((name) => fetchSheetTab(sheetId, name));
  const tabs = ["Sneakers", "Clothing", "Accessories", "Watches", "Settings", "Help"];
  const texts = {};
  const notes = [];
  const seen = new Set();
  for (const t of tabs) {
    try {
      const body = await get(t);
      // Google returns the FIRST tab when a tab name doesn't exist, so a repeat means "missing".
      if (seen.has(body)) { notes.push(`Tab "${t}" not found, skipped.`); continue; }
      seen.add(body);
      const rows = csvToObjects(body);
      if (rows.length && !REQUIRED[t].every((k) => k in rows[0])) {
        notes.push(`Tab "${t}" is missing column(s) ${REQUIRED[t].filter((k) => !(k in rows[0])).join(", ")}, skipped.`);
        continue;
      }
      texts[t] = rows;
    } catch (e) {
      notes.push(`Tab "${t}": ${e.message}`);
    }
  }
  if (!Object.keys(texts).length) throw new Error(`Nothing could be read from the sheet. ${notes.join(" ")}`);

  return tx(async (c) => {
    const summary = { imported: {}, hidden: {}, settings: 0, help: 0, notes };
    const { rows: existing } = await c.query(`select slug, department_id from public.products`);
    const slugDept = new Map(existing.map((r) => [r.slug, r.department_id]));
    const subIds = new Map();
    async function subId(dept, name) {
      const slug = slugify(name);
      const key = `${dept}/${slug}`;
      if (subIds.has(key)) return subIds.get(key);
      await c.query(
        `insert into public.subcategories (department_id, name, slug, sort)
         values ($1,$2,$3,(select coalesce(max(sort),0)+1 from public.subcategories where department_id=$1))
         on conflict (department_id, slug) do nothing`,
        [dept, name.trim(), slug]
      );
      const { rows } = await c.query(`select id from public.subcategories where department_id=$1 and slug=$2`, [dept, slug]);
      subIds.set(key, rows[0].id);
      return rows[0].id;
    }

    for (const [tab, m] of Object.entries(MAP)) {
      const rows = (texts[tab] || []).filter(isShown).filter(m.keep);
      if (!rows.length) continue;
      const used = new Set();
      let dealTaken = false;
      for (const [i, r] of rows.entries()) {
        const p = m.row(r);
        if (p.deal_of_the_week) { if (dealTaken) p.deal_of_the_week = false; dealTaken = true; }
        const base = slugify(`${p.name} ${p.colourway || ""}`);
        let slug = base, n = 2;
        while (used.has(slug) || (slugDept.has(slug) && slugDept.get(slug) !== m.dept)) slug = `${base}-${n++}`;
        used.add(slug);
        slugDept.set(slug, m.dept);
        const sub = await subId(m.dept, p.sub);
        await c.query(
          `insert into public.products (slug, department_id, subcategory_id, name, brand, colourway, description, spec, price, offer_pct,
             offer_label, deal_of_the_week, condition, sizes, size_label, colours, style, print_text, case_colour, strap_colour,
             image, photos, photos_back, condition_photos, visible, sort)
           values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24,true,$25)
           on conflict (slug) do update set subcategory_id=excluded.subcategory_id, name=excluded.name, brand=excluded.brand,
             colourway=excluded.colourway, description=excluded.description, spec=excluded.spec, price=excluded.price,
             offer_pct=excluded.offer_pct, offer_label=excluded.offer_label, deal_of_the_week=excluded.deal_of_the_week,
             condition=excluded.condition, sizes=excluded.sizes, size_label=excluded.size_label, colours=excluded.colours,
             style=excluded.style, print_text=excluded.print_text, case_colour=excluded.case_colour, strap_colour=excluded.strap_colour,
             image=excluded.image, photos=excluded.photos, photos_back=excluded.photos_back, condition_photos=excluded.condition_photos,
             visible=true, sort=excluded.sort`,
          [slug, m.dept, sub, p.name, p.brand ?? null, p.colourway ?? null, p.description ?? null, p.spec ?? null, p.price,
           p.offer_pct || 0, p.offer_label ?? null, !!p.deal_of_the_week, p.condition ?? null, p.sizes || [], p.size_label ?? null,
           JSON.stringify(p.colours || []), p.style ?? null, p.print_text ?? null, p.case_colour ?? null, p.strap_colour ?? null,
           p.image ?? null, p.photos || [], p.photos_back || [], p.condition_photos || [], i + 1]
        );
      }
      summary.imported[m.dept] = rows.length;
      if (dealTaken) {
        // only one deal of the week across the shop: the one from the sheet wins
        await c.query(`update public.products set deal_of_the_week=false where deal_of_the_week and not (slug = any($1))`, [[...used]]);
      }
      if (hideMissing) {
        const r = await c.query(
          `update public.products set visible=false where department_id=$1 and visible and not (slug = any($2))`,
          [m.dept, [...used]]
        );
        summary.hidden[m.dept] = r.rowCount;
      }
    }

    // drop sub-categories that no longer have any products (e.g. old samples)
    await c.query(
      `delete from public.subcategories s where s.department_id = any($1)
         and not exists (select 1 from public.products p where p.subcategory_id = s.id)`,
      [Object.keys(summary.imported)]
    );

    for (const r of texts.Settings || []) {
      const key = String(r.key || "").trim().toLowerCase();
      if (!/^[a-z0-9_]{1,40}$/.test(key)) continue;
      await c.query(
        `insert into public.settings (key, value) values ($1,$2) on conflict (key) do update set value=excluded.value, updated_at=now()`,
        [key, String(r.value ?? "")]
      );
      summary.settings++;
    }

    const help = (texts.Help || []).filter(isShown).filter((r) => r.title);
    if (help.length) {
      await c.query(`delete from public.help_pages`);
      for (const [i, r] of help.entries()) {
        await c.query(`insert into public.help_pages (title, content, sort) values ($1,$2,$3)`, [
          r.title, String(r.content || "").replace(/\\n/g, "\n"), i + 1,
        ]);
      }
      summary.help = help.length;
    }
    return summary;
  });
}
