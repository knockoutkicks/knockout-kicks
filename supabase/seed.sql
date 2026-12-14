-- =====================================================================
-- KNOCKOUT KICKS · starter data
-- Run once after schema.sql (SQL Editor → paste → Run). Safe to re-run.
-- The sneakers here are SAMPLE listings with sample prices, so the site
-- has something to show on day one. Replace them with your real stock:
--   * Admin panel → "Import Google Sheet" (pulls your existing sheet), or
--   * Admin panel → Products → edit / add / hide.
-- =====================================================================

insert into public.departments (id, name, tagline, sort) values
  ('sneakers','Sneakers','Nike · Jordan · Adidas · NB',1),
  ('clothing','Clothing','Hoodies · Tees · Jackets',2),
  ('accessories','Accessories','Bags · Chains · Shades',3),
  ('watches','Watches','Divers · Dress · Chrono',4)
on conflict (id) do update set name=excluded.name, tagline=excluded.tagline, sort=excluded.sort;

insert into public.subcategories (department_id, name, slug, sort) values
  ('sneakers','Jordan','jordan',1),
  ('sneakers','Nike','nike',2),
  ('sneakers','Adidas','adidas',3),
  ('sneakers','Yeezy','yeezy',4),
  ('sneakers','New Balance','new-balance',5),
  ('sneakers','Asics','asics',6),
  ('sneakers','Onitsuka Tiger','onitsuka-tiger',7),
  ('clothing','Hoodies','hoodies',1),
  ('clothing','Tees','tees',2),
  ('clothing','Sweatshirts','sweatshirts',3),
  ('clothing','Jackets','jackets',4),
  ('accessories','Bags','bags',1),
  ('accessories','Bracelets','bracelets',2),
  ('accessories','Chains','chains',3),
  ('accessories','Wallets','wallets',4),
  ('accessories','Sunglasses','sunglasses',5),
  ('accessories','Perfumes','perfumes',6),
  ('watches','Diver','diver',1),
  ('watches','Field','field',2),
  ('watches','Dress','dress',3),
  ('watches','Chronograph','chronograph',4),
  ('watches','GMT','gmt',5),
  ('watches','Sport','sport',6)
on conflict (department_id, slug) do nothing;

insert into public.products (slug, department_id, subcategory_id, name, brand, colourway, description, spec, price, offer_pct, offer_label, deal_of_the_week, condition, sizes, size_label, colours, style, print_text, case_colour, strap_colour, image, sort) values
  ('air-jordan-1-retro-high-og-dark-mocha', 'sneakers', (select id from public.subcategories where department_id='sneakers' and slug='jordan'), 'Air Jordan 1 Retro High OG', 'Jordan', 'Dark Mocha', 'Sample listing. Replace with your real stock from the admin panel.', null, 34999, 0, 'Hot deal', false, 'Brand new', array['6','7','8','9','10','11','12']::text[], 'UK size', '[]'::jsonb, null, null, null, null, 'aj1-high-dark-mocha.webp', 1),
  ('air-jordan-1-retro-high-og-black-toe', 'sneakers', (select id from public.subcategories where department_id='sneakers' and slug='jordan'), 'Air Jordan 1 Retro High OG', 'Jordan', 'Black Toe', 'Sample listing. Replace with your real stock from the admin panel.', null, 32999, 0, null, false, 'Brand new', array['6','7','8','9','10','11','12']::text[], 'UK size', '[]'::jsonb, null, null, null, null, 'aj1-high-black-toe.webp', 2),
  ('air-jordan-4-retro-fire-red', 'sneakers', (select id from public.subcategories where department_id='sneakers' and slug='jordan'), 'Air Jordan 4 Retro', 'Jordan', 'Fire Red', 'Sample listing. Replace with your real stock from the admin panel.', null, 27999, 10, null, false, 'Brand new', array['6','7','8','9','10','11','12']::text[], 'UK size', '[]'::jsonb, null, null, null, null, 'aj4-fire.webp', 3),
  ('dunk-low-reverse-unc', 'sneakers', (select id from public.subcategories where department_id='sneakers' and slug='nike'), 'Dunk Low', 'Nike', 'Reverse UNC', 'Sample listing. Replace with your real stock from the admin panel.', null, 12999, 0, null, false, 'Brand new', array['6','7','8','9','10','11','12']::text[], 'UK size', '[]'::jsonb, null, null, null, null, 'nike-dunk-low-reverse-unc.webp', 4),
  ('dunk-low-unlv', 'sneakers', (select id from public.subcategories where department_id='sneakers' and slug='nike'), 'Dunk Low', 'Nike', 'UNLV', 'Sample listing. Replace with your real stock from the admin panel.', null, 10999, 20, null, true, 'Brand new', array['6','7','8','9','10','11','12']::text[], 'UK size', '[]'::jsonb, null, null, null, null, 'dunk-unlv.webp', 5),
  ('sb-dunk-low-street-hawker', 'sneakers', (select id from public.subcategories where department_id='sneakers' and slug='nike'), 'SB Dunk Low', 'Nike', 'Street Hawker', 'Sample listing. Replace with your real stock from the admin panel.', null, 59999, 0, null, false, 'Brand new', array['6','7','8','9','10','11','12']::text[], 'UK size', '[]'::jsonb, null, null, null, null, 'sb-dunk-low-street-hawker.webp', 6),
  ('air-max-1-x-clot-kiss-of-death', 'sneakers', (select id from public.subcategories where department_id='sneakers' and slug='nike'), 'Air Max 1 x CLOT', 'Nike', 'Kiss of Death', 'Sample listing. Replace with your real stock from the admin panel.', null, 21999, 0, 'Lowest price', false, 'Brand new', array['6','7','8','9','10','11','12']::text[], 'UK size', '[]'::jsonb, null, null, null, null, 'air-max-1-clot-kiss-of-death.webp', 7),
  ('yeezy-boost-350-v2-cream', 'sneakers', (select id from public.subcategories where department_id='sneakers' and slug='yeezy'), 'Yeezy Boost 350 V2', 'Yeezy', 'Cream', 'Sample listing. Replace with your real stock from the admin panel.', null, 22999, 0, null, false, 'Brand new', array['6','7','8','9','10','11','12']::text[], 'UK size', '[]'::jsonb, null, null, null, null, 'yeezy-350-cream.webp', 8),
  ('yeezy-boost-700-wave-runner', 'sneakers', (select id from public.subcategories where department_id='sneakers' and slug='yeezy'), 'Yeezy Boost 700', 'Yeezy', 'Wave Runner', 'Sample listing. Replace with your real stock from the admin panel.', null, 29999, 15, null, false, 'Brand new', array['6','7','8','9','10','11','12']::text[], 'UK size', '[]'::jsonb, null, null, null, null, 'yeezy-700-waverunner.webp', 9),
  ('forum-low-x-bad-bunny-white', 'sneakers', (select id from public.subcategories where department_id='sneakers' and slug='adidas'), 'Forum Low x Bad Bunny', 'Adidas', 'White', 'Sample listing. Replace with your real stock from the admin panel.', null, 19999, 0, null, false, 'Brand new', array['6','7','8','9','10','11','12']::text[], 'UK size', '[]'::jsonb, null, null, null, null, 'adidas-x-bad-bunny-forum-low-white.webp', 10),
  ('550-burgundy', 'sneakers', (select id from public.subcategories where department_id='sneakers' and slug='new-balance'), '550', 'New Balance', 'Burgundy', 'Sample listing. Replace with your real stock from the admin panel.', null, 11999, 0, null, false, 'Brand new', array['6','7','8','9','10','11','12']::text[], 'UK size', '[]'::jsonb, null, null, null, null, 'nb-550-burgundy.webp', 11),
  ('2002r-magnet', 'sneakers', (select id from public.subcategories where department_id='sneakers' and slug='new-balance'), '2002R', 'New Balance', 'Magnet', 'Sample listing. Replace with your real stock from the admin panel.', null, 13999, 0, null, false, 'Brand new', array['6','7','8','9','10','11','12']::text[], 'UK size', '[]'::jsonb, null, null, null, null, 'nb-2002-magnet.webp', 12),
  ('heavyweight-hoodie', 'clothing', (select id from public.subcategories where department_id='clothing' and slug='hoodies'), 'Heavyweight Hoodie', null, null, '450 GSM brushed fleece, dropped shoulders and a double-layer hood.', null, 3499, 0, null, false, null, array['S','M','L','XL']::text[], 'Size', '[{"n":"Forest","c":"#1F4D35","trim":"#1A402C","print":"KNOCKOUT","sub":"ORIGINAL","ink":"#EFE8D6"},{"n":"Melange Grey","c":"#B6B8BC"},{"n":"Black","c":"#1C1D21"}]'::jsonb, 'hoodie', null, null, null, null, 1),
  ('boxy-tee', 'clothing', (select id from public.subcategories where department_id='clothing' and slug='tees'), 'Boxy Tee', null, null, 'Heavy 240 GSM cotton, boxy fit, ribbed crew neck.', null, 1799, 0, null, false, null, array['S','M','L','XL']::text[], 'Size', '[{"n":"Black","c":"#1E1F23","print":"ROUND 1","ink":"#E9E9E9"},{"n":"Bone","c":"#EDEAE2","print":"ROUND 1","ink":"#1E1F23"},{"n":"Sand","c":"#D9CBAE"}]'::jsonb, 'tee', null, null, null, null, 2),
  ('crewneck-sweatshirt', 'clothing', (select id from public.subcategories where department_id='clothing' and slug='sweatshirts'), 'Crewneck Sweatshirt', null, null, 'Loopback cotton fleece with ribbed cuffs and hem.', null, 2999, 0, null, false, null, array['S','M','L','XL']::text[], 'Size', '[{"n":"Cream","c":"#E4D9C2","print":"KO","ink":"#1F2740"},{"n":"Navy","c":"#1F2740"},{"n":"Grey","c":"#A9ABB0"}]'::jsonb, 'sweat', null, null, null, null, 3),
  ('zip-through-hoodie', 'clothing', (select id from public.subcategories where department_id='clothing' and slug='hoodies'), 'Zip-Through Hoodie', null, null, 'Full zip, metal hardware, split kangaroo pockets.', null, 3799, 0, null, false, null, array['S','M','L','XL']::text[], 'Size', '[{"n":"Charcoal","c":"#3A3B40"},{"n":"Ash","c":"#C7C8CB"}]'::jsonb, 'zip', null, null, null, null, 4),
  ('coach-jacket', 'clothing', (select id from public.subcategories where department_id='clothing' and slug='jackets'), 'Coach Jacket', null, null, 'Water-resistant shell, snap front, mesh lining.', null, 5499, 0, null, false, null, array['S','M','L','XL']::text[], 'Size', '[{"n":"Navy","c":"#1C2238","trim":"#151A2C"},{"n":"Black","c":"#17181B","trim":"#101114"}]'::jsonb, 'jacket', null, null, null, null, 5),
  ('main-event-hoodie', 'clothing', (select id from public.subcategories where department_id='clothing' and slug='hoodies'), 'Main Event Hoodie', null, null, 'Oversized graphic hoodie with a puff-print chest.', null, 3999, 0, null, false, null, array['S','M','L','XL']::text[], 'Size', '[{"n":"Grey","c":"#AEB0B4","print":"MAIN EVENT","ink":"#1C1D21"},{"n":"Black","c":"#1C1D21","print":"MAIN EVENT","ink":"#D3262E"}]'::jsonb, 'hoodie', null, null, null, null, 6),
  ('structured-top-handle-bag', 'accessories', (select id from public.subcategories where department_id='accessories' and slug='bags'), 'Structured Top-Handle Bag', null, null, null, null, 12999, 0, null, false, null, '{}'::text[], null, '[{"n":"Black","c":"#1C1C1E"},{"n":"Tan","c":"#A8703F"},{"n":"Burgundy","c":"#5E1F2A"}]'::jsonb, 'tophandle', null, null, null, null, 1),
  ('mini-crossbody', 'accessories', (select id from public.subcategories where department_id='accessories' and slug='bags'), 'Mini Crossbody', null, null, null, null, 8999, 0, null, false, null, '{}'::text[], null, '[{"n":"Cream","c":"#E7DDC8"},{"n":"Black","c":"#1C1C1E"}]'::jsonb, 'crossbody', null, null, null, null, 2),
  ('weekender-tote', 'accessories', (select id from public.subcategories where department_id='accessories' and slug='bags'), 'Weekender Tote', null, null, null, null, 10999, 0, null, false, null, '{}'::text[], null, '[{"n":"Tan","c":"#B07C4A"},{"n":"Olive","c":"#59603F"}]'::jsonb, 'tote', null, null, null, null, 3),
  ('cuban-link-bracelet', 'accessories', (select id from public.subcategories where department_id='accessories' and slug='bracelets'), 'Cuban Link Bracelet', null, null, null, null, 3499, 0, null, false, null, array['S','M','L']::text[], 'Wrist size', '[{"n":"Gold","c":"#D4AF37"},{"n":"Silver","c":"#C8CCD2"}]'::jsonb, 'cuban', null, null, null, null, 4),
  ('stone-bead-bracelet', 'accessories', (select id from public.subcategories where department_id='accessories' and slug='bracelets'), 'Stone Bead Bracelet', null, null, null, null, 1999, 0, null, false, null, array['S','M','L']::text[], 'Wrist size', '[{"n":"Onyx","c":"#232326"},{"n":"Tiger Eye","c":"#9A6A2E"}]'::jsonb, 'beaded', null, null, null, null, 5),
  ('open-cuff', 'accessories', (select id from public.subcategories where department_id='accessories' and slug='bracelets'), 'Open Cuff', null, null, null, null, 2999, 0, null, false, null, '{}'::text[], null, '[{"n":"Gold","c":"#D4AF37"},{"n":"Silver","c":"#C8CCD2"}]'::jsonb, 'cuff', null, null, null, null, 6),
  ('cuban-link-chain', 'accessories', (select id from public.subcategories where department_id='accessories' and slug='chains'), 'Cuban Link Chain', null, null, null, null, 4999, 0, null, false, null, array['18"','20"','22"']::text[], 'Length', '[{"n":"Gold","c":"#D4AF37"},{"n":"Silver","c":"#C8CCD2"}]'::jsonb, 'cubanchain', null, null, null, null, 7),
  ('rope-chain', 'accessories', (select id from public.subcategories where department_id='accessories' and slug='chains'), 'Rope Chain', null, null, null, null, 3999, 0, null, false, null, array['18"','20"','22"']::text[], 'Length', '[{"n":"Gold","c":"#D4AF37"},{"n":"Silver","c":"#C8CCD2"}]'::jsonb, 'rope', null, null, null, null, 8),
  ('coin-pendant-chain', 'accessories', (select id from public.subcategories where department_id='accessories' and slug='chains'), 'Coin Pendant Chain', null, null, null, null, 4499, 0, null, false, null, array['20"','22"']::text[], 'Length', '[{"n":"Gold","c":"#D4AF37"},{"n":"Silver","c":"#C8CCD2"}]'::jsonb, 'pendant', null, null, null, null, 9),
  ('bifold-leather-wallet', 'accessories', (select id from public.subcategories where department_id='accessories' and slug='wallets'), 'Bifold Leather Wallet', null, null, null, null, 2499, 0, null, false, null, '{}'::text[], null, '[{"n":"Black","c":"#1E1E20"},{"n":"Brown","c":"#6B4226"}]'::jsonb, 'bifold', null, null, null, null, 10),
  ('slim-card-holder', 'accessories', (select id from public.subcategories where department_id='accessories' and slug='wallets'), 'Slim Card Holder', null, null, null, null, 1499, 0, null, false, null, '{}'::text[], null, '[{"n":"Black","c":"#1E1E20"},{"n":"Tan","c":"#B07C4A"}]'::jsonb, 'card', null, null, null, null, 11),
  ('zip-around-wallet', 'accessories', (select id from public.subcategories where department_id='accessories' and slug='wallets'), 'Zip-Around Wallet', null, null, null, null, 2999, 0, null, false, null, '{}'::text[], null, '[{"n":"Black","c":"#1E1E20"},{"n":"Burgundy","c":"#5E1F2A"}]'::jsonb, 'zipw', null, null, null, null, 12),
  ('square-acetate-sunglasses', 'accessories', (select id from public.subcategories where department_id='accessories' and slug='sunglasses'), 'Square Acetate Sunglasses', null, null, null, null, 3499, 0, null, false, null, '{}'::text[], null, '[{"n":"Black","c":"#151517","lens":"#24272C"},{"n":"Tortoise","c":"#6B3F1D","lens":"#3A2B1C"}]'::jsonb, 'square', null, null, null, null, 13),
  ('aviator-sunglasses', 'accessories', (select id from public.subcategories where department_id='accessories' and slug='sunglasses'), 'Aviator Sunglasses', null, null, null, null, 3999, 0, null, false, null, '{}'::text[], null, '[{"n":"Gold / Green","c":"#C9A54A","lens":"#2E4A35"},{"n":"Silver / Grey","c":"#BFC3C9","lens":"#3A3D44"}]'::jsonb, 'aviator', null, null, null, null, 14),
  ('oud-noir-eau-de-parfum', 'accessories', (select id from public.subcategories where department_id='accessories' and slug='perfumes'), 'Oud Noir Eau de Parfum', null, null, null, null, 5999, 0, null, false, null, array['50 ml','100 ml']::text[], 'Size', '[{"n":"Oud Noir","c":"#B9822E","cap":"#1A1A1C"},{"n":"Amber Gold","c":"#D9A441","cap":"#C9A54A"}]'::jsonb, 'perfrect', null, null, null, null, 15),
  ('rose-smoke-eau-de-parfum', 'accessories', (select id from public.subcategories where department_id='accessories' and slug='perfumes'), 'Rose Smoke Eau de Parfum', null, null, null, null, 4999, 0, null, false, null, array['50 ml','100 ml']::text[], 'Size', '[{"n":"Rose Smoke","c":"#D9959C","cap":"#C9A54A"},{"n":"Velvet Plum","c":"#6E2E4A","cap":"#1A1A1C"}]'::jsonb, 'perfround', null, null, null, null, 16),
  ('aqua-sport-eau-de-toilette', 'accessories', (select id from public.subcategories where department_id='accessories' and slug='perfumes'), 'Aqua Sport Eau de Toilette', null, null, null, null, 3999, 0, null, false, null, array['100 ml']::text[], 'Size', '[{"n":"Aqua","c":"#6FAFC6","cap":"#C8CCD2"},{"n":"Smoke","c":"#4A4E57","cap":"#C8CCD2"}]'::jsonb, 'perftall', null, null, null, null, 17),
  ('oval-retro-sunglasses', 'accessories', (select id from public.subcategories where department_id='accessories' and slug='sunglasses'), 'Oval Retro Sunglasses', null, null, null, null, 2999, 0, null, false, null, '{}'::text[], null, '[{"n":"Black","c":"#151517","lens":"#2A2C30"},{"n":"Clear","c":"#D9D6CF","lens":"#4A3F35"}]'::jsonb, 'oval', null, null, null, null, 18),
  ('diver-automatic', 'watches', (select id from public.subcategories where department_id='watches' and slug='diver'), 'Diver Automatic', null, null, null, '40 mm steel · Automatic · 200 m', 24999, 0, null, false, null, array['Steel','Rubber']::text[], 'Strap', '[{"n":"Black dial","c":"#141518"}]'::jsonb, 'diver', null, '#C9CCD2', null, null, 1),
  ('field-automatic', 'watches', (select id from public.subcategories where department_id='watches' and slug='field'), 'Field Automatic', null, null, null, '38 mm steel · Automatic · 100 m', 18999, 0, null, false, null, array['Leather','Steel']::text[], 'Strap', '[{"n":"Olive dial","c":"#3F4A2E"},{"n":"Black dial","c":"#17181B"}]'::jsonb, 'plain', null, '#BFC3C9', '#8A5A32', null, 2),
  ('classic-dress', 'watches', (select id from public.subcategories where department_id='watches' and slug='dress'), 'Classic Dress', null, null, null, '39 mm gold-tone · Quartz · 30 m', 21999, 0, null, false, null, array['Leather']::text[], 'Strap', '[{"n":"Silver dial","c":"#E8E8E4","ix":"#2A2A2A"}]'::jsonb, 'plain', null, '#D4AF37', '#4A2C1A', null, 3),
  ('racing-chronograph', 'watches', (select id from public.subcategories where department_id='watches' and slug='chronograph'), 'Racing Chronograph', null, null, null, '41 mm steel · Chronograph · 100 m', 27999, 0, null, false, null, array['Leather','Steel']::text[], 'Strap', '[{"n":"Panda dial","c":"#ECECEA","ix":"#1A1A1A","sub":"#1A1A1A"}]'::jsonb, 'chrono', null, '#C9CCD2', '#1C1C1E', null, 4),
  ('gmt-traveller', 'watches', (select id from public.subcategories where department_id='watches' and slug='gmt'), 'GMT Traveller', null, null, null, '40 mm steel · GMT · 100 m', 29999, 0, null, false, null, array['Steel']::text[], 'Strap', '[{"n":"Black dial","c":"#141518"}]'::jsonb, 'gmt', null, '#C9CCD2', null, null, 5),
  ('stealth-sport', 'watches', (select id from public.subcategories where department_id='watches' and slug='sport'), 'Stealth Sport', null, null, null, '42 mm black steel · Automatic · 100 m', 16999, 0, null, false, null, array['Rubber','Leather']::text[], 'Strap', '[{"n":"Black dial","c":"#0E0F11","ix":"#CFCFCF"}]'::jsonb, 'plain', null, '#2A2B2F', '#1C1C1E', null, 6),
  ('ocean-blue', 'watches', (select id from public.subcategories where department_id='watches' and slug='sport'), 'Ocean Blue', null, null, null, '39 mm steel · Automatic · 100 m', 22999, 0, null, false, null, array['Steel','Leather']::text[], 'Strap', '[{"n":"Blue dial","c":"#1E3F78"},{"n":"Green dial","c":"#1F4D3A"}]'::jsonb, 'plain', null, '#C9CCD2', '#22324F', null, 7),
  ('salmon-dress', 'watches', (select id from public.subcategories where department_id='watches' and slug='dress'), 'Salmon Dress', null, null, null, '38 mm steel · Quartz · 50 m', 19999, 0, null, false, null, array['Leather']::text[], 'Strap', '[{"n":"Salmon dial","c":"#E8B9A0","ix":"#2A2A2A"}]'::jsonb, 'plain', null, '#C9CCD2', '#2A1E16', null, 8)
on conflict (slug) do nothing;

insert into public.settings (key, value) values
  ('announcement','New drops every week · Free delivery across India on prepaid orders'),
  ('delivery_line','Free delivery across India on prepaid orders'),
  ('instagram','@knockoutkicks'),
  ('whatsapp','+91 98072 17695'),
  ('email','hello@knockoutkicks.in'),
  ('footer_tagline','Premium sneakers, clothing, accessories and watches, delivered across India.'),
  ('help_heading','Help'),
  ('order_whatsapp','919807217695'),
  ('delivery_time','7 to 12 days, anywhere in India'),
  ('payment_methods','UPI, card or bank transfer'),
  ('google_sheet_id','1cpj_y8Lq88cb9H2LSZPNgtD3evuCizuIeHrHKZxrdr4')
on conflict (key) do nothing;

insert into public.help_pages (title, content, sort)
select v.title, v.content, v.sort from (values
  ('Size guide (UK / EU / US)','All sneaker sizes on this site are UK sizes.
Approximate men''s conversions:
UK 6 = EU 40 = US 7
UK 7 = EU 41 = US 8
UK 8 = EU 42.5 = US 9
UK 9 = EU 44 = US 10
UK 10 = EU 45 = US 11
UK 11 = EU 46 = US 12
UK 12 = EU 47.5 = US 13
Sizing varies a little by brand. Not sure? Message us on WhatsApp before you order.',1),
  ('Shipping & delivery','Orders are confirmed with you on WhatsApp.
Delivery across India usually takes 7 to 12 days after confirmation.
Free delivery on prepaid orders.',2),
  ('FAQs','Q: How do I order?
Add items to your bag and tap Place order. We confirm stock, delivery and payment with you on WhatsApp.
Q: How can I pay?
UPI, card or bank transfer.
Q: How do I track my order?
Sign in and open My account → Orders to see its status.',3)
) as v(title, content, sort)
where not exists (select 1 from public.help_pages);
