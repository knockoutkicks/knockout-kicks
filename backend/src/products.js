// Shared product logic: offer pricing, the public shape sent to browsers, and search.
import { query } from "./db.js";

// Same rounding the original site used: ₹14,999 − 20% → ₹11,999
export const cut = (v, pct) => Math.max(0, Math.round((v * (1 - pct / 100)) / 100) * 100 - 1);

export const PRODUCT_COLUMNS = `
  p.id, p.slug, p.department_id, p.subcategory_id, p.name, p.brand, p.colourway, p.description, p.spec,
  p.price, p.offer_pct, p.offer_label, p.deal_of_the_week, p.condition, p.sizes, p.size_label, p.colours,
  p.style, p.print_text, p.case_colour, p.strap_colour, p.image, p.photos, p.photos_back, p.condition_photos,
  p.in_stock, p.visible, p.sort, p.created_at, p.updated_at,
  s.slug as sub_slug, s.name as sub_name`;

// SQL version of the final selling price, for sorting by price.
const FINAL_PRICE_SQL = `(case
  when p.deal_of_the_week then greatest(0, round(p.price * (1 - coalesce(nullif(p.offer_pct,0),20) / 100.0) / 100) * 100 - 1)
  when p.offer_pct > 0   then greatest(0, round(p.price * (1 - p.offer_pct / 100.0) / 100) * 100 - 1)
  else p.price end)`;

/** Turn a database row into what the website needs. `dealId` = the one product running deal of the week. */
export function toPublic(r, dealId) {
  const isDeal = !!r.deal_of_the_week && (dealId === undefined || dealId === r.id);
  let price = r.price, mrp = null, tag = null, tagKind = null, offerPct = 0;
  if (isDeal) {
    offerPct = r.offer_pct || 20;
    mrp = r.price;
    price = cut(r.price, offerPct);
    tag = `Deal of the week · ${offerPct}% off`;
    tagKind = "deal";
  } else if (r.offer_pct > 0) {
    offerPct = r.offer_pct;
    mrp = r.price;
    price = cut(r.price, offerPct);
    tag = r.offer_label || `${offerPct}% off`;
    tagKind = "off";
  } else if (r.offer_label) {
    tag = r.offer_label;
    tagKind = "label";
  }
  return {
    id: r.id,
    slug: r.slug,
    dept: r.department_id,
    sub: r.sub_slug || null,
    subName: r.sub_name || null,
    name: r.name,
    brand: r.brand,
    colourway: r.colourway,
    description: r.description,
    spec: r.spec,
    price,
    mrp,
    offerPct,
    tag,
    tagKind,
    deal: isDeal,
    condition: r.condition,
    sizes: r.sizes || [],
    sizeLabel: r.size_label,
    colours: Array.isArray(r.colours) ? r.colours : [],
    style: r.style,
    printText: r.print_text,
    caseColour: r.case_colour,
    strapColour: r.strap_colour,
    image: r.image,
    photos: r.photos || [],
    photosBack: r.photos_back || [],
    conditionPhotos: r.condition_photos || [],
    inStock: r.in_stock,
  };
}

/** The single product that runs deal of the week (first by sort order). */
export async function currentDealId() {
  const { rows } = await query(
    `select id from public.products where visible and deal_of_the_week order by sort, created_at limit 1`
  );
  return rows[0]?.id ?? null;
}

const escapeLike = (s) => s.replace(/[\\%_]/g, (c) => "\\" + c);

/** Split a search box value into words; each word must appear somewhere in the product. */
export function searchTerms(q) {
  return String(q || "")
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .split(/[^a-z0-9#.+&'/-]+/i)
    .map((t) => t.replace(/^[^a-z0-9#]+|[^a-z0-9]+$/gi, ""))
    .filter(Boolean)
    .slice(0, 8);
}

const SORTS = {
  featured: `p.deal_of_the_week desc, p.sort, p.created_at`,
  newest: `p.created_at desc`,
  price_asc: `${FINAL_PRICE_SQL} asc, p.sort`,
  price_desc: `${FINAL_PRICE_SQL} desc, p.sort`,
  name: `p.name, p.colourway`,
};

/**
 * Search visible products.
 * @param {{dept?:string, sub?:string, q?:string, sort?:string, limit?:number, offset?:number, inStock?:boolean}} o
 */
export async function searchProducts(o = {}) {
  const where = ["p.visible"];
  const args = [];
  const add = (v) => (args.push(v), `$${args.length}`);
  if (o.dept) where.push(`p.department_id = ${add(o.dept)}`);
  if (o.sub) where.push(`s.slug = ${add(o.sub)}`);
  if (o.inStock) where.push(`p.in_stock`);
  for (const t of searchTerms(o.q)) {
    const like = add(`%${escapeLike(t)}%`);
    where.push(`(p.search_text ilike ${like} or lower(coalesce(s.name,'')) ilike ${like} or p.slug ilike ${like})`);
  }
  const order = SORTS[o.sort] || SORTS.featured;
  const limit = Math.min(Math.max(Number(o.limit) || 24, 1), 100);
  const offset = Math.max(Number(o.offset) || 0, 0);
  const base = `from public.products p left join public.subcategories s on s.id = p.subcategory_id where ${where.join(" and ")}`;
  const [list, count, dealId] = await Promise.all([
    query(`select ${PRODUCT_COLUMNS} ${base} order by ${order} limit ${limit} offset ${offset}`, args),
    query(`select count(*)::int as n ${base}`, args),
    currentDealId(),
  ]);
  return { items: list.rows.map((r) => toPublic(r, dealId)), total: count.rows[0].n, limit, offset };
}

/** Load products by id (visible only unless includeHidden). Returns a Map id → row. */
export async function productsById(ids, { includeHidden = false } = {}) {
  if (!ids.length) return new Map();
  const { rows } = await query(
    `select ${PRODUCT_COLUMNS} from public.products p left join public.subcategories s on s.id = p.subcategory_id
     where p.id = any($1::uuid[]) ${includeHidden ? "" : "and p.visible"}`,
    [ids]
  );
  return new Map(rows.map((r) => [r.id, r]));
}

export const isUuid = (s) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(s));

export function slugify(s) {
  return String(s || "")
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80) || "item";
}
