// Shop owner tools. Every route here needs a signed-in user whose profile has is_admin = true.
import { Router } from "express";
import multer from "multer";
import { z } from "zod";
import { config } from "../config.js";
import { query, tx } from "../db.js";
import { badRequest, notFound, parse, wrap } from "../errors.js";
import { requireAdmin } from "../auth.js";
import { PRODUCT_COLUMNS, currentDealId, isUuid, searchTerms, slugify, toPublic } from "../products.js";
import { clearCatalogCache } from "./catalog.js";
import { importFromSheet } from "../importer.js";

const router = Router();
router.use("/admin", requireAdmin);

const ORDER_STATUSES = ["pending", "confirmed", "paid", "shipped", "delivered", "cancelled"];
const escapeLike = (s) => s.replace(/[\\%_]/g, (c) => "\\" + c);

// ---------- dashboard ----------
router.get(
  "/admin/stats",
  wrap(async (_req, res) => {
    const [p, o, c, recent] = await Promise.all([
      query(`select department_id, count(*)::int as total, count(*) filter (where visible)::int as visible,
               count(*) filter (where not in_stock)::int as sold_out
             from public.products group by department_id`),
      query(`select status, count(*)::int as n, coalesce(sum(subtotal),0)::bigint as value from public.orders group by status`),
      query(`select count(*)::int as n from public.profiles`),
      query(`select coalesce(sum(subtotal),0)::bigint as value, count(*)::int as n from public.orders
             where status <> 'cancelled' and created_at > now() - interval '30 days'`),
    ]);
    res.json({ products: p.rows, orders: o.rows, customers: c.rows[0].n, last30Days: recent.rows[0] });
  })
);

// ---------- products ----------
const photoRef = z
  .string()
  .trim()
  .max(500)
  .regex(/^(https:\/\/[^\s<>"'`]+|[A-Za-z0-9][A-Za-z0-9._ /-]*)$/, "Use a file name from /images or a full https:// link");
const optText = (max) => z.string().trim().max(max).optional().nullable().transform((v) => (v ? v : null));
const hex = z.string().trim().regex(/^#[0-9a-fA-F]{3}([0-9a-fA-F]{3})?$/, "Colour must be a hex code like #1C1D21");
const ProductInput = z.object({
  slug: z.string().trim().max(90).regex(/^[a-z0-9-]*$/, "Slug: lowercase letters, numbers and dashes").optional().nullable(),
  department_id: z.string().regex(/^[a-z0-9-]+$/),
  subcategory_id: z.coerce.number().int().positive().optional().nullable(),
  name: z.string().trim().min(1, "Name is required").max(140),
  brand: optText(60),
  colourway: optText(140),
  description: optText(2000),
  spec: optText(200),
  price: z.coerce.number().int().min(0).max(10_000_000),
  offer_pct: z.coerce.number().int().min(0).max(90).optional().default(0),
  offer_label: optText(40),
  deal_of_the_week: z.boolean().optional().default(false),
  condition: optText(60),
  sizes: z.array(z.string().trim().min(1).max(40)).max(40).optional().default([]),
  size_label: optText(30),
  colours: z
    .array(
      z
        .object({ n: z.string().trim().min(1).max(60), c: hex })
        .catchall(z.union([z.string().max(60), z.number(), z.boolean()]))
    )
    .max(20)
    .optional()
    .default([]),
  style: optText(30),
  print_text: optText(40),
  case_colour: hex.optional().nullable().or(z.literal("")).transform((v) => v || null),
  strap_colour: hex.optional().nullable().or(z.literal("")).transform((v) => v || null),
  image: photoRef.optional().nullable().or(z.literal("")).transform((v) => v || null),
  photos: z.array(photoRef).max(20).optional().default([]),
  photos_back: z.array(photoRef).max(20).optional().default([]),
  condition_photos: z.array(photoRef).max(20).optional().default([]),
  in_stock: z.boolean().optional().default(true),
  visible: z.boolean().optional().default(true),
  sort: z.coerce.number().int().min(0).max(100000).optional().default(0),
});
const COLS = [
  "slug", "department_id", "subcategory_id", "name", "brand", "colourway", "description", "spec", "price", "offer_pct",
  "offer_label", "deal_of_the_week", "condition", "sizes", "size_label", "colours", "style", "print_text", "case_colour",
  "strap_colour", "image", "photos", "photos_back", "condition_photos", "in_stock", "visible", "sort",
];
const values = (p) => COLS.map((k) => (k === "colours" ? JSON.stringify(p[k]) : p[k]));

async function uniqueSlug(c, wanted, exceptId) {
  const base = slugify(wanted);
  for (let n = 1; n < 500; n++) {
    const s = n === 1 ? base : `${base}-${n}`;
    const { rows } = await c.query(`select id from public.products where slug=$1 and ($2::uuid is null or id <> $2)`, [s, exceptId || null]);
    if (!rows.length) return s;
  }
  throw badRequest("Could not make a unique slug.");
}

async function checkSub(c, p) {
  if (!p.subcategory_id) return;
  const { rows } = await c.query(`select department_id from public.subcategories where id=$1`, [p.subcategory_id]);
  if (!rows[0] || rows[0].department_id !== p.department_id) throw badRequest("Sub-category doesn't belong to that department.");
}

const adminProduct = (r, dealId) => ({ ...r, public: toPublic(r, dealId) });

router.get(
  "/admin/products",
  wrap(async (req, res) => {
    const where = ["true"];
    const args = [];
    const add = (v) => (args.push(v), `$${args.length}`);
    if (req.query.dept) where.push(`p.department_id = ${add(String(req.query.dept))}`);
    if (req.query.sub) where.push(`p.subcategory_id = ${add(Number(req.query.sub))}`);
    if (req.query.visible === "1") where.push(`p.visible`);
    if (req.query.visible === "0") where.push(`not p.visible`);
    for (const t of searchTerms(req.query.q)) {
      const l = add(`%${escapeLike(t)}%`);
      where.push(`(p.search_text ilike ${l} or p.slug ilike ${l} or lower(coalesce(s.name,'')) ilike ${l})`);
    }
    const limit = Math.min(Number(req.query.limit) || 200, 500);
    const offset = Math.max(Number(req.query.offset) || 0, 0);
    const base = `from public.products p left join public.subcategories s on s.id=p.subcategory_id where ${where.join(" and ")}`;
    const [list, count, dealId] = await Promise.all([
      query(`select ${PRODUCT_COLUMNS} ${base} order by p.department_id, p.sort, p.created_at limit ${limit} offset ${offset}`, args),
      query(`select count(*)::int n ${base}`, args),
      currentDealId(),
    ]);
    res.json({ items: list.rows.map((r) => adminProduct(r, dealId)), total: count.rows[0].n });
  })
);

router.get(
  "/admin/products/:id",
  wrap(async (req, res) => {
    if (!isUuid(req.params.id)) throw notFound();
    const { rows } = await query(
      `select ${PRODUCT_COLUMNS} from public.products p left join public.subcategories s on s.id=p.subcategory_id where p.id=$1`,
      [req.params.id]
    );
    if (!rows[0]) throw notFound("Product not found.");
    res.json({ product: adminProduct(rows[0], await currentDealId()) });
  })
);

async function saveProduct(id, body) {
  const p = parse(ProductInput, body || {});
  return tx(async (c) => {
    await checkSub(c, p);
    p.slug = await uniqueSlug(c, p.slug || `${p.name} ${p.colourway || ""}`, id);
    if (p.deal_of_the_week) await c.query(`update public.products set deal_of_the_week=false where deal_of_the_week and ($1::uuid is null or id <> $1)`, [id || null]);
    let rows;
    if (id) {
      ({ rows } = await c.query(
        `update public.products set ${COLS.map((k, i) => `${k}=$${i + 2}`).join(", ")} where id=$1 returning id`,
        [id, ...values(p)]
      ));
      if (!rows[0]) throw notFound("Product not found.");
    } else {
      ({ rows } = await c.query(
        `insert into public.products (${COLS.join(", ")}) values (${COLS.map((_, i) => `$${i + 1}`).join(", ")}) returning id`,
        values(p)
      ));
    }
    return rows[0].id;
  });
}

router.post(
  "/admin/products",
  wrap(async (req, res) => {
    const id = await saveProduct(null, req.body);
    clearCatalogCache();
    res.status(201).json({ id });
  })
);

router.put(
  "/admin/products/:id",
  wrap(async (req, res) => {
    if (!isUuid(req.params.id)) throw notFound();
    const id = await saveProduct(req.params.id, req.body);
    clearCatalogCache();
    res.json({ id });
  })
);

// Quick switches from the product list
const Toggle = z
  .object({ visible: z.boolean(), in_stock: z.boolean(), deal_of_the_week: z.boolean(), sort: z.coerce.number().int().min(0) })
  .partial();
router.patch(
  "/admin/products/:id",
  wrap(async (req, res) => {
    if (!isUuid(req.params.id)) throw notFound();
    const t = parse(Toggle, req.body || {});
    const keys = Object.keys(t);
    if (!keys.length) throw badRequest("Nothing to change.");
    await tx(async (c) => {
      if (t.deal_of_the_week) await c.query(`update public.products set deal_of_the_week=false where id <> $1`, [req.params.id]);
      const { rowCount } = await c.query(
        `update public.products set ${keys.map((k, i) => `${k}=$${i + 2}`).join(", ")} where id=$1`,
        [req.params.id, ...keys.map((k) => t[k])]
      );
      if (!rowCount) throw notFound("Product not found.");
    });
    clearCatalogCache();
    res.json({ ok: true });
  })
);

router.delete(
  "/admin/products/:id",
  wrap(async (req, res) => {
    if (!isUuid(req.params.id)) throw notFound();
    const { rowCount } = await query(`delete from public.products where id=$1`, [req.params.id]);
    if (!rowCount) throw notFound("Product not found.");
    clearCatalogCache();
    res.json({ ok: true });
  })
);

// ---------- photo upload → Supabase Storage ----------
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, cb) =>
    /^image\/(jpeg|png|webp|avif|gif)$/.test(file.mimetype) ? cb(null, true) : cb(badRequest("Photos must be JPG, PNG, WebP, AVIF or GIF.")),
});
router.post(
  "/admin/upload",
  upload.single("file"),
  wrap(async (req, res) => {
    if (!req.file) throw badRequest("No photo received.");
    if (!config.supabaseServiceKey) throw badRequest("Uploads need SUPABASE_SERVICE_ROLE_KEY on the server.");
    const ext = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/avif": "avif", "image/gif": "gif" }[req.file.mimetype];
    const folder = /^[a-z0-9-]{1,30}$/.test(String(req.body.folder || "")) ? req.body.folder : "products";
    const name = slugify(String(req.file.originalname || "photo").replace(/\.[^.]+$/, "")).slice(0, 50);
    const path = `${folder}/${Date.now().toString(36)}-${name}.${ext}`;
    const r = await fetch(`${config.supabaseUrl}/storage/v1/object/${config.storageBucket}/${path}`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${config.supabaseServiceKey}`,
        apikey: config.supabaseServiceKey,
        "Content-Type": req.file.mimetype,
        "Cache-Control": "max-age=31536000",
        "x-upsert": "false",
      },
      body: req.file.buffer,
    });
    if (!r.ok) throw badRequest(`Upload failed (${r.status}): ${(await r.text()).slice(0, 200)}`);
    res.status(201).json({ url: `${config.supabaseUrl}/storage/v1/object/public/${config.storageBucket}/${path}` });
  })
);

// ---------- departments & sub-categories ----------
router.get(
  "/admin/departments",
  wrap(async (_req, res) => {
    const [d, s] = await Promise.all([
      query(`select * from public.departments order by sort, name`),
      query(`select s.*, (select count(*)::int from public.products p where p.subcategory_id=s.id) as product_count
             from public.subcategories s order by department_id, sort, name`),
    ]);
    res.json({ departments: d.rows, subcategories: s.rows });
  })
);

const SubInput = z.object({
  department_id: z.string().regex(/^[a-z0-9-]+$/),
  name: z.string().trim().min(1).max(60),
  slug: z.string().trim().max(60).regex(/^[a-z0-9-]*$/).optional().nullable(),
  sort: z.coerce.number().int().min(0).max(10000).optional().default(0),
  visible: z.boolean().optional().default(true),
});
router.post(
  "/admin/subcategories",
  wrap(async (req, res) => {
    const s = parse(SubInput, req.body || {});
    try {
      const { rows } = await query(
        `insert into public.subcategories (department_id, name, slug, sort, visible) values ($1,$2,$3,$4,$5) returning *`,
        [s.department_id, s.name, s.slug || slugify(s.name), s.sort, s.visible]
      );
      clearCatalogCache();
      res.status(201).json({ subcategory: rows[0] });
    } catch (e) {
      if (e.code === "23505") throw badRequest("That sub-category already exists in this department.");
      if (e.code === "23503") throw badRequest("Unknown department.");
      throw e;
    }
  })
);
router.put(
  "/admin/subcategories/:id",
  wrap(async (req, res) => {
    const s = parse(SubInput, req.body || {});
    try {
      const { rows } = await query(
        `update public.subcategories set name=$2, slug=$3, sort=$4, visible=$5 where id=$1 returning *`,
        [Number(req.params.id), s.name, s.slug || slugify(s.name), s.sort, s.visible]
      );
      if (!rows[0]) throw notFound();
      clearCatalogCache();
      res.json({ subcategory: rows[0] });
    } catch (e) {
      if (e.code === "23505") throw badRequest("Another sub-category already uses that name.");
      throw e;
    }
  })
);
router.delete(
  "/admin/subcategories/:id",
  wrap(async (req, res) => {
    await query(`delete from public.subcategories where id=$1`, [Number(req.params.id)]);
    clearCatalogCache();
    res.json({ ok: true });
  })
);

// ---------- orders ----------
router.get(
  "/admin/orders",
  wrap(async (req, res) => {
    const where = ["true"];
    const args = [];
    const add = (v) => (args.push(v), `$${args.length}`);
    if (ORDER_STATUSES.includes(String(req.query.status))) where.push(`o.status = ${add(String(req.query.status))}`);
    const q = String(req.query.q || "").trim();
    if (q) {
      const l = add(`%${escapeLike(q.toLowerCase())}%`);
      where.push(`(lower(o.order_number) like ${l} or lower(o.customer->>'name') like ${l} or o.customer->>'phone' like ${l} or lower(coalesce(o.customer->>'email','')) like ${l})`);
    }
    const limit = Math.min(Number(req.query.limit) || 100, 300);
    const { rows } = await query(
      `select o.* from public.orders o where ${where.join(" and ")} order by o.created_at desc limit ${limit}`,
      args
    );
    res.json({ items: rows });
  })
);
const OrderUpdate = z.object({
  status: z.enum(ORDER_STATUSES).optional(),
  admin_note: z.string().trim().max(1000).optional().nullable(),
});
router.put(
  "/admin/orders/:id",
  wrap(async (req, res) => {
    if (!isUuid(req.params.id)) throw notFound();
    const u = parse(OrderUpdate, req.body || {});
    const { rows } = await query(
      `update public.orders set status=coalesce($2,status), admin_note=case when $3::boolean then $4 else admin_note end
       where id=$1 returning *`,
      [req.params.id, u.status ?? null, "admin_note" in u, u.admin_note ?? null]
    );
    if (!rows[0]) throw notFound("Order not found.");
    res.json({ order: rows[0] });
  })
);

// ---------- customers ----------
router.get(
  "/admin/customers",
  wrap(async (req, res) => {
    const q = String(req.query.q || "").trim().toLowerCase();
    const { rows } = await query(
      `select p.id, u.email, p.full_name, p.phone, p.city, p.state, p.is_admin, p.created_at,
              (select count(*)::int from public.orders o where o.user_id = p.id) as orders
       from public.profiles p left join auth.users u on u.id = p.id
       where ($1 = '' or lower(coalesce(u.email,'')||' '||coalesce(p.full_name,'')||' '||coalesce(p.phone,'')) like $2)
       order by p.created_at desc limit 300`,
      [q, `%${escapeLike(q)}%`]
    );
    res.json({ items: rows });
  })
);

// ---------- settings ----------
router.get(
  "/admin/settings",
  wrap(async (_req, res) => {
    const { rows } = await query(`select key, value from public.settings order by key`);
    res.json({ settings: Object.fromEntries(rows.map((r) => [r.key, r.value])) });
  })
);
const SettingsInput = z.object({
  settings: z.record(z.string().regex(/^[a-z0-9_]{1,40}$/, "Setting names: lowercase letters, numbers, _"), z.string().max(2000).nullable()),
});
router.put(
  "/admin/settings",
  wrap(async (req, res) => {
    const { settings } = parse(SettingsInput, req.body || {});
    await tx(async (c) => {
      for (const [k, v] of Object.entries(settings)) {
        if (v === null) await c.query(`delete from public.settings where key=$1`, [k]);
        else await c.query(`insert into public.settings (key, value) values ($1,$2) on conflict (key) do update set value=excluded.value, updated_at=now()`, [k, v]);
      }
    });
    clearCatalogCache();
    res.json({ ok: true });
  })
);

// ---------- help pages ----------
const HelpInput = z.object({
  title: z.string().trim().min(1).max(120),
  content: z.string().max(8000).optional().default(""),
  sort: z.coerce.number().int().min(0).max(10000).optional().default(0),
  visible: z.boolean().optional().default(true),
});
router.get(
  "/admin/help",
  wrap(async (_req, res) => res.json({ items: (await query(`select * from public.help_pages order by sort, id`)).rows }))
);
router.post(
  "/admin/help",
  wrap(async (req, res) => {
    const h = parse(HelpInput, req.body || {});
    const { rows } = await query(`insert into public.help_pages (title, content, sort, visible) values ($1,$2,$3,$4) returning *`, [h.title, h.content, h.sort, h.visible]);
    clearCatalogCache();
    res.status(201).json({ item: rows[0] });
  })
);
router.put(
  "/admin/help/:id",
  wrap(async (req, res) => {
    const h = parse(HelpInput, req.body || {});
    const { rows } = await query(`update public.help_pages set title=$2, content=$3, sort=$4, visible=$5 where id=$1 returning *`, [Number(req.params.id), h.title, h.content, h.sort, h.visible]);
    if (!rows[0]) throw notFound();
    clearCatalogCache();
    res.json({ item: rows[0] });
  })
);
router.delete(
  "/admin/help/:id",
  wrap(async (req, res) => {
    await query(`delete from public.help_pages where id=$1`, [Number(req.params.id)]);
    clearCatalogCache();
    res.json({ ok: true });
  })
);

// ---------- Google Sheet import ----------
const ImportInput = z.object({
  sheetId: z.string().trim().regex(/^[A-Za-z0-9_-]{20,80}$/, "That doesn't look like a Google Sheet ID").optional(),
  hideMissing: z.boolean().optional().default(true),
});
router.post(
  "/admin/import-sheet",
  wrap(async (req, res) => {
    const o = parse(ImportInput, req.body || {});
    let sheetId = o.sheetId;
    if (!sheetId) {
      const { rows } = await query(`select value from public.settings where key='google_sheet_id'`);
      sheetId = rows[0]?.value;
    }
    if (!sheetId) throw badRequest("Enter your Google Sheet ID.");
    try {
      const summary = await importFromSheet({ sheetId, hideMissing: o.hideMissing });
      await query(`insert into public.settings (key, value) values ('google_sheet_id',$1) on conflict (key) do update set value=excluded.value`, [sheetId]);
      clearCatalogCache();
      res.json({ summary });
    } catch (e) {
      throw badRequest(e.message);
    }
  })
);

export default router;
