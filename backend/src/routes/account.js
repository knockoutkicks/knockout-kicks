// Signed-in customer: profile, saved bag, wishlist.
import { Router } from "express";
import { z } from "zod";
import { query, tx } from "../db.js";
import { badRequest, parse, wrap } from "../errors.js";
import { requireAuth } from "../auth.js";
import { currentDealId, isUuid, productsById, toPublic } from "../products.js";

const router = Router();

async function ensureProfile(user) {
  await query(`insert into public.profiles (id) values ($1) on conflict (id) do nothing`, [user.id]);
  const { rows } = await query(
    `select full_name, phone, address_line1, address_line2, city, state, pincode, is_admin from public.profiles where id = $1`,
    [user.id]
  );
  return rows[0];
}

router.get(
  "/me",
  requireAuth,
  wrap(async (req, res) => {
    const profile = await ensureProfile(req.user);
    res.json({ user: req.user, profile });
  })
);

const opt = (max) => z.string().trim().max(max).optional().nullable().transform((v) => (v ? v : null));
export const ProfileInput = z.object({
  full_name: opt(80),
  phone: z
    .string()
    .trim()
    .max(20)
    .regex(/^[+0-9 ()-]*$/, "Phone can only contain digits, spaces and + - ( )")
    .optional()
    .nullable()
    .transform((v) => (v ? v : null)),
  address_line1: opt(160),
  address_line2: opt(160),
  city: opt(60),
  state: opt(60),
  pincode: z
    .string()
    .trim()
    .regex(/^(\d{6})?$/, "PIN code must be 6 digits")
    .optional()
    .nullable()
    .transform((v) => (v ? v : null)),
});

router.put(
  "/me",
  requireAuth,
  wrap(async (req, res) => {
    const p = parse(ProfileInput, req.body || {});
    await ensureProfile(req.user);
    const { rows } = await query(
      `update public.profiles set full_name=$2, phone=$3, address_line1=$4, address_line2=$5, city=$6, state=$7, pincode=$8
       where id=$1 returning full_name, phone, address_line1, address_line2, city, state, pincode, is_admin`,
      [req.user.id, p.full_name, p.phone, p.address_line1, p.address_line2, p.city, p.state, p.pincode]
    );
    res.json({ user: req.user, profile: rows[0] });
  })
);

// ---------- bag ----------
const CartItem = z.object({
  productId: z.string().refine(isUuid, "bad product id"),
  size: z.string().max(40).optional().default(""),
  colour: z.string().max(60).optional().default(""),
  qty: z.coerce.number().int().min(1).max(10).optional().default(1),
});
const CartInput = z.object({ items: z.array(CartItem).max(50) });

async function readCart(userId) {
  const { rows } = await query(
    `select product_id, size, colour, qty from public.cart_items where user_id = $1 order by added_at`,
    [userId]
  );
  const [map, dealId] = await Promise.all([productsById(rows.map((r) => r.product_id)), currentDealId()]);
  return rows
    .filter((r) => map.has(r.product_id))
    .map((r) => ({
      productId: r.product_id,
      size: r.size,
      colour: r.colour,
      qty: r.qty,
      product: toPublic(map.get(r.product_id), dealId),
    }));
}

router.get(
  "/cart",
  requireAuth,
  wrap(async (req, res) => res.json({ items: await readCart(req.user.id) }))
);

// Replace the whole saved bag (the browser sends its bag after each change).
router.put(
  "/cart",
  requireAuth,
  wrap(async (req, res) => {
    const { items } = parse(CartInput, req.body || {});
    // merge duplicate lines
    const merged = new Map();
    for (const it of items) {
      const k = `${it.productId}|${it.size}|${it.colour}`;
      const prev = merged.get(k);
      merged.set(k, { ...it, qty: Math.min(10, (prev?.qty || 0) + it.qty) });
    }
    const lines = [...merged.values()];
    const known = await productsById([...new Set(lines.map((l) => l.productId))]);
    const valid = lines.filter((l) => known.has(l.productId));
    await tx(async (c) => {
      await c.query(`delete from public.cart_items where user_id = $1`, [req.user.id]);
      for (const l of valid) {
        await c.query(
          `insert into public.cart_items (user_id, product_id, size, colour, qty) values ($1,$2,$3,$4,$5)`,
          [req.user.id, l.productId, l.size, l.colour, l.qty]
        );
      }
    });
    res.json({ items: await readCart(req.user.id) });
  })
);

// ---------- wishlist ----------
router.get(
  "/wishlist",
  requireAuth,
  wrap(async (req, res) => {
    const { rows } = await query(
      `select product_id from public.wishlist_items where user_id = $1 order by created_at desc`,
      [req.user.id]
    );
    const [map, dealId] = await Promise.all([productsById(rows.map((r) => r.product_id)), currentDealId()]);
    res.json({
      items: rows.filter((r) => map.has(r.product_id)).map((r) => toPublic(map.get(r.product_id), dealId)),
    });
  })
);

router.put(
  "/wishlist/:productId",
  requireAuth,
  wrap(async (req, res) => {
    const id = req.params.productId;
    if (!isUuid(id)) throw badRequest("bad product id");
    const known = await productsById([id]);
    if (!known.size) throw badRequest("That product isn't available.");
    await query(
      `insert into public.wishlist_items (user_id, product_id) values ($1,$2) on conflict do nothing`,
      [req.user.id, id]
    );
    res.json({ ok: true });
  })
);

router.delete(
  "/wishlist/:productId",
  requireAuth,
  wrap(async (req, res) => {
    const id = req.params.productId;
    if (!isUuid(id)) throw badRequest("bad product id");
    await query(`delete from public.wishlist_items where user_id=$1 and product_id=$2`, [req.user.id, id]);
    res.json({ ok: true });
  })
);

export default router;
