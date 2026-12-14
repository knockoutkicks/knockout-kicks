// Public shop data: everything the storefront needs, plus search.
import { Router } from "express";
import { z } from "zod";
import { query } from "../db.js";
import { notFound, parse, wrap } from "../errors.js";
import { PRODUCT_COLUMNS, currentDealId, searchProducts, toPublic } from "../products.js";

const router = Router();

// Whole catalogue is small, so it's built once and kept in memory for a short while.
let cache = { at: 0, body: null };
const CACHE_MS = 30_000;
export const clearCatalogCache = () => (cache = { at: 0, body: null });

async function buildCatalog() {
  const [depts, subs, prods, settings, help, dealId] = await Promise.all([
    query(`select id, name, tagline from public.departments where visible order by sort, name`),
    query(`select s.id, s.department_id, s.slug, s.name,
                  (select count(*)::int from public.products p where p.subcategory_id = s.id and p.visible) as count
           from public.subcategories s where s.visible order by s.department_id, s.sort, s.name`),
    query(`select ${PRODUCT_COLUMNS} from public.products p left join public.subcategories s on s.id = p.subcategory_id
           where p.visible order by p.department_id, p.sort, p.created_at`),
    query(`select key, value from public.settings`),
    query(`select id, title, content from public.help_pages where visible order by sort, id`),
    currentDealId(),
  ]);
  return {
    departments: depts.rows.map((d) => ({
      ...d,
      subcategories: subs.rows
        .filter((s) => s.department_id === d.id && s.count > 0)
        .map(({ id, slug, name, count }) => ({ id, slug, name, count })),
    })),
    products: prods.rows.map((r) => toPublic(r, dealId)),
    settings: Object.fromEntries(settings.rows.map((r) => [r.key, r.value])),
    help: help.rows,
    generatedAt: new Date().toISOString(),
  };
}

router.get(
  "/catalog",
  wrap(async (_req, res) => {
    if (!cache.body || Date.now() - cache.at > CACHE_MS) cache = { at: Date.now(), body: await buildCatalog() };
    res.set("Cache-Control", "public, max-age=30, stale-while-revalidate=300");
    res.json(cache.body);
  })
);

const SearchQuery = z.object({
  q: z.string().max(120).optional(),
  dept: z.string().regex(/^[a-z0-9-]+$/).max(40).optional(),
  sub: z.string().regex(/^[a-z0-9-]+$/).max(60).optional(),
  sort: z.enum(["featured", "newest", "price_asc", "price_desc", "name"]).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
  offset: z.coerce.number().int().min(0).max(10_000).optional(),
  in_stock: z.enum(["1", "true", "0", "false"]).optional(),
});

// GET /api/products?dept=sneakers&sub=nike&q=dunk%20low&sort=price_asc
router.get(
  "/products",
  wrap(async (req, res) => {
    const o = parse(SearchQuery, req.query);
    const out = await searchProducts({ ...o, inStock: o.in_stock === "1" || o.in_stock === "true" });
    res.set("Cache-Control", "public, max-age=15");
    res.json(out);
  })
);

router.get(
  "/products/:slug",
  wrap(async (req, res) => {
    const slug = String(req.params.slug).toLowerCase();
    if (!/^[a-z0-9-]{1,120}$/.test(slug)) throw notFound("Product not found.");
    const { rows } = await query(
      `select ${PRODUCT_COLUMNS} from public.products p left join public.subcategories s on s.id = p.subcategory_id
       where p.visible and p.slug = $1`,
      [slug]
    );
    if (!rows[0]) throw notFound("Product not found.");
    const dealId = await currentDealId();
    const related = await query(
      `select ${PRODUCT_COLUMNS} from public.products p left join public.subcategories s on s.id = p.subcategory_id
       where p.visible and p.id <> $1 and p.department_id = $2
       order by (p.subcategory_id is not distinct from $3) desc, p.sort limit 4`,
      [rows[0].id, rows[0].department_id, rows[0].subcategory_id]
    );
    res.json({ product: toPublic(rows[0], dealId), related: related.rows.map((r) => toPublic(r, dealId)) });
  })
);

export default router;
