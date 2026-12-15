// Placing and viewing orders. Prices are always worked out here, never trusted from the browser.
import { Router } from "express";
import rateLimit from "express-rate-limit";
import { z } from "zod";
import { query, tx } from "../db.js";
import { badRequest, notFound, parse, wrap } from "../errors.js";
import { workersLimiterOptions } from "../limits.js";
import { optionalAuth, requireAuth } from "../auth.js";
import { currentDealId, isUuid, productsById, toPublic } from "../products.js";

const router = Router();

const orderLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 20,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { error: "Too many orders from this connection. Please try again in a while or message us on WhatsApp." },
  ...workersLimiterOptions(),
});

const Customer = z.object({
  name: z.string().trim().min(2, "Please enter your name").max(80),
  phone: z
    .string()
    .trim()
    .max(20)
    .refine((v) => v.replace(/\D/g, "").length >= 10, "Please enter a valid phone number"),
  email: z.string().trim().email().max(120).optional().or(z.literal("")),
  address_line1: z.string().trim().min(4, "Please enter your address").max(160),
  address_line2: z.string().trim().max(160).optional().default(""),
  city: z.string().trim().min(2, "Please enter your city").max(60),
  state: z.string().trim().min(2, "Please enter your state").max(60),
  pincode: z.string().trim().regex(/^\d{6}$/, "PIN code must be 6 digits"),
});

const OrderInput = z.object({
  items: z
    .array(
      z.object({
        productId: z.string().refine(isUuid, "bad product id"),
        size: z.string().max(40).optional().default(""),
        colour: z.string().max(60).optional().default(""),
        qty: z.coerce.number().int().min(1).max(10).optional().default(1),
      })
    )
    .min(1, "Your bag is empty.")
    .max(30),
  customer: Customer,
  note: z.string().trim().max(500).optional().default(""),
  saveToProfile: z.boolean().optional().default(false),
});

const inr = (n) => "₹" + Number(n).toLocaleString("en-IN");

function whatsappLink(number, order) {
  const lines = order.items.map(
    (it, k) =>
      `${k + 1}. ${it.name}${[it.brand, it.size && `Size ${it.size}`, it.colour].filter(Boolean).length ? ` (${[it.brand, it.size && `Size ${it.size}`, it.colour].filter(Boolean).join(" · ")})` : ""}${it.qty > 1 ? ` × ${it.qty}` : ""} - ${inr(it.unit_price * it.qty)}`
  );
  const c = order.customer;
  const msg = [
    `Hi Knockout Kicks! I just placed order ${order.order_number}:`,
    "",
    ...lines,
    "",
    `Total: ${inr(order.subtotal)}`,
    "",
    `Name: ${c.name}`,
    `Phone: ${c.phone}`,
    `Address: ${[c.address_line1, c.address_line2, c.city, c.state, c.pincode].filter(Boolean).join(", ")}`,
    order.note ? `Note: ${order.note}` : null,
    "",
    "Payment (UPI / Card / Bank transfer):",
  ].filter((l) => l !== null);
  const digits = String(number || "").replace(/\D/g, "");
  if (digits.length < 10) return null;
  const to = digits.length === 10 ? "91" + digits : digits;
  return `https://wa.me/${to}?text=${encodeURIComponent(msg.join("\n"))}`;
}

const publicOrder = (o) => ({
  id: o.id,
  orderNumber: o.order_number,
  status: o.status,
  items: o.items,
  subtotal: o.subtotal,
  customer: o.customer,
  note: o.note,
  createdAt: o.created_at,
  updatedAt: o.updated_at,
});

router.post(
  "/orders",
  orderLimiter,
  optionalAuth,
  wrap(async (req, res) => {
    const input = parse(OrderInput, req.body || {});
    const map = await productsById([...new Set(input.items.map((i) => i.productId))]);
    const dealId = await currentDealId();
    const items = input.items.map((it) => {
      const row = map.get(it.productId);
      if (!row) throw badRequest("Something in your bag is no longer available. Please remove it and try again.");
      const p = toPublic(row, dealId);
      if (!p.inStock) throw badRequest(`${p.name} is sold out. Please remove it from your bag.`);
      if (p.sizes.length && !p.sizes.includes(it.size)) throw badRequest(`Please pick a size for ${p.name}.`);
      if (p.colours.length && it.colour && !p.colours.some((c) => c.n === it.colour))
        throw badRequest(`That colour of ${p.name} isn't available.`);
      return {
        product_id: p.id,
        slug: p.slug,
        name: p.name,
        brand: p.brand || p.subName || null,
        dept: p.dept,
        size: it.size || null,
        colour: it.colour || (p.colours.length === 1 ? p.colours[0].n : null) || p.colourway || null,
        qty: it.qty,
        unit_price: p.price,
        mrp: p.mrp,
        image: p.image || p.photos[0] || null,
      };
    });
    const subtotal = items.reduce((s, it) => s + it.unit_price * it.qty, 0);
    const customer = { ...input.customer, email: input.customer.email || req.user?.email || "" };

    const order = await tx(async (c) => {
      const { rows } = await c.query(
        `insert into public.orders (user_id, items, subtotal, customer, note) values ($1,$2,$3,$4,$5) returning *`,
        [req.user?.id || null, JSON.stringify(items), subtotal, JSON.stringify(customer), input.note || null]
      );
      if (req.user) {
        await c.query(`delete from public.cart_items where user_id = $1`, [req.user.id]);
        if (input.saveToProfile) {
          const k = input.customer;
          await c.query(
            `insert into public.profiles (id, full_name, phone, address_line1, address_line2, city, state, pincode)
             values ($1,$2,$3,$4,$5,$6,$7,$8)
             on conflict (id) do update set full_name=excluded.full_name, phone=excluded.phone, address_line1=excluded.address_line1,
               address_line2=excluded.address_line2, city=excluded.city, state=excluded.state, pincode=excluded.pincode`,
            [req.user.id, k.name, k.phone, k.address_line1, k.address_line2 || null, k.city, k.state, k.pincode]
          );
        }
      }
      return rows[0];
    });

    const { rows: s } = await query(`select value from public.settings where key = 'order_whatsapp'`);
    res.status(201).json({ order: publicOrder(order), whatsappUrl: whatsappLink(s[0]?.value, order) });
  })
);

router.get(
  "/orders",
  requireAuth,
  wrap(async (req, res) => {
    const { rows } = await query(
      `select * from public.orders where user_id = $1 order by created_at desc limit 100`,
      [req.user.id]
    );
    res.json({ items: rows.map(publicOrder) });
  })
);

router.get(
  "/orders/:id",
  requireAuth,
  wrap(async (req, res) => {
    if (!isUuid(req.params.id)) throw notFound("Order not found.");
    const { rows } = await query(`select * from public.orders where id = $1 and user_id = $2`, [req.params.id, req.user.id]);
    if (!rows[0]) throw notFound("Order not found.");
    const { rows: s } = await query(`select value from public.settings where key = 'order_whatsapp'`);
    res.json({ order: publicOrder(rows[0]), whatsappUrl: whatsappLink(s[0]?.value, rows[0]) });
  })
);

// Customers can cancel an order until it has been confirmed.
router.post(
  "/orders/:id/cancel",
  requireAuth,
  wrap(async (req, res) => {
    if (!isUuid(req.params.id)) throw notFound("Order not found.");
    const { rows } = await query(
      `update public.orders set status = 'cancelled' where id = $1 and user_id = $2 and status = 'pending' returning *`,
      [req.params.id, req.user.id]
    );
    if (!rows[0]) throw badRequest("This order can't be cancelled online any more. Message us on WhatsApp.");
    res.json({ order: publicOrder(rows[0]) });
  })
);

export default router;
