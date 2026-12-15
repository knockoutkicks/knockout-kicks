# Knockout Kicks

Your store, now with customer accounts, order tracking, a wishlist, a saved bag, search in every category, and an admin panel. Everything runs on free plans.

```
frontend/   the website          → Cloudflare Pages (free)
images/     original product photos (resized copies are made for the website when Cloudflare builds it)
tools/      the photo-resizing build step
backend/    the API (Node.js)    → Render (free)
workers-backend/  OPTIONAL: the same API on Cloudflare Workers, switched off (see step 8)
supabase/   database + sign-in   → Supabase (free)
render.yaml Render setup file
```

**How it fits together:** customers open the site on Cloudflare. The site asks the backend on Render for products, search results and orders. The backend reads and writes your Supabase database. Supabase also handles sign-up and sign-in.

## What's new

- **Accounts** (Supabase Auth): sign up, sign in, forgot password, optional "Continue with Google".
- **Search in every department and sub-category**: each section (Sneakers, Clothing, Accessories, Watches) has its own search box, sub-category chips (Nike, Jordan, Hoodies, Chains, Diver…) and sorting. Results appear instantly and the backend search confirms them. The search box in the header searches the whole shop.
- **Bag** with quantities. It's saved on the device and, for signed-in customers, on their account, so it follows them to any phone or laptop.
- **Checkout** collects delivery details and saves the order with a number like `KK-1001`, then opens WhatsApp with the order filled in. Prices are always worked out on the server. If the server is down, customers can still send the order on WhatsApp.
- **My account** (`/account.html`): order history with status tracking (Placed → Confirmed → Shipped → Delivered), cancel before confirmation, wishlist, saved address, change password.
- **Wishlist** and **share** buttons on every product. Shared links open straight to the product (`/#p/dunk-low-unlv`).
- **Admin panel** (`/admin.html`): add, edit and hide products, drop in photos (resized automatically, name and brand filled in from the file name), add many products at once from photos, a photo library, mark sold out, set the deal of the week, manage sub-categories, update order status and notes, see customers, edit shop settings and help pages, and import your Google Sheet in one click.
- All the existing design and animations are kept: the orbit, rail, vitrine, dial and dark mode.

---

## Setup (about 30–40 minutes, once)

You need free accounts on GitHub (you have one), [Supabase](https://supabase.com), [Render](https://render.com) and [Cloudflare](https://dash.cloudflare.com).

### 1. Supabase: database and sign-in

1. Supabase → **New project**. Name it `knockoutkicks` and pick region **South Asia (Mumbai)**. Save the database password somewhere safe.
2. Open **SQL Editor** → **New query**. Paste all of [`supabase/schema.sql`](supabase/schema.sql) and press **Run**.
3. Run a second new query with all of [`supabase/seed.sql`](supabase/seed.sql). This adds the departments, sub-categories, settings, help pages and some **sample** products, so the site isn't empty while you set up. Step 6 replaces them with your real stock.
4. **Authentication → URL Configuration**:
   - **Site URL:** your Cloudflare address from step 3, e.g. `https://knockoutkicks.pages.dev`. You can come back and fill this in after step 3.
   - **Redirect URLs:** add `https://knockoutkicks.pages.dev/**`. If you later add your own domain, add it here too.
5. **Emails (important).** Supabase's built-in email sender only sends **2 emails per hour**, and only to members of your Supabase team. So real customers won't get confirmation or password-reset emails until you do one of these:
   - **Quickest:** **Authentication → Sign In / Providers → Email** → turn **off** "Confirm email". Customers can then sign up and sign in straight away.
   - **Proper fix (also needed for "Forgot password"):** set up free SMTP, for example [Brevo](https://www.brevo.com) (300 emails/day free), under **Authentication → Emails → SMTP Settings**. Then raise the limit under **Authentication → Rate Limits**.
6. Copy these values. You'll need them in the next steps:
   - **Project Settings → Data API → Project URL**: `https://xxxx.supabase.co`
   - **Project Settings → API Keys**: the **anon / publishable** key (safe to make public) and the **service_role / secret** key (**never** put this in the frontend).
   - Top bar **Connect** → **Transaction pooler** → the connection string (port `6543`). Put your database password in place of `[YOUR-PASSWORD]`.

### 2. Render: backend

1. Push this branch to GitHub (see "Putting it on GitHub" at the end).
2. Render → **New → Blueprint** → pick the `knockout-kicks` repo. Render reads `render.yaml` and creates a free web service called `knockoutkicks-api`.
   (Or do it by hand: **New → Web Service**, Root Directory `backend`, Build `npm install`, Start `npm start`, Instance type **Free**.)
3. Fill in the environment variables it asks for:

   | Name | Value |
   |---|---|
   | `DATABASE_URL` | the Transaction pooler string from 1.6 |
   | `SUPABASE_URL` | `https://xxxx.supabase.co` |
   | `SUPABASE_ANON_KEY` | anon / publishable key |
   | `SUPABASE_SERVICE_ROLE_KEY` | service_role / secret key (used for photo uploads) |
   | `SUPABASE_JWT_SECRET` | optional: Project Settings → JWT Keys → legacy secret |
   | `ALLOWED_ORIGINS` | `https://knockoutkicks.pages.dev,https://*.knockoutkicks.pages.dev` |

4. After it deploys, open `https://knockoutkicks-api.onrender.com/health`. It should show `{"ok":true,…,"db":true}`. Write down this address. If Render gave the service a different name, use that address everywhere below.

### 3. Cloudflare Pages: website

1. Edit [`frontend/js/config.js`](frontend/js/config.js):
   ```js
   API_URL: "https://knockoutkicks-api.onrender.com",
   SUPABASE_URL: "https://xxxx.supabase.co",
   SUPABASE_ANON_KEY: "your anon / publishable key",
   ```
   Commit and push.
2. Cloudflare dashboard → **Workers & Pages → Create → Pages → Connect to Git** → pick the repo.
   - Framework preset: **None**
   - Build command: `cd tools && npm install --no-audit --no-fund && node build-images.mjs` (makes phone-friendly copies of the photos in the top-level `images/` folder: 1200 px and 480 px wide. The originals are 4,000+ px and crash phone browsers.)
   - Build output directory: `frontend`
3. Deploy. Your shop is live at `https://<project-name>.pages.dev`. If the name isn't `knockoutkicks`, update `ALLOWED_ORIGINS` on Render and the URLs in step 1.4.
4. Every push to GitHub redeploys the site and the backend automatically.

### 4. Make yourself admin

1. On the live site, click the person icon → **Create account**, using your own email.
2. In Supabase → **SQL Editor**, run (with your email):
   ```sql
   update public.profiles set is_admin = true
   where id = (select id from auth.users where email = 'you@example.com');
   ```
3. Open `https://<your-site>/admin.html`.

### 5. Keep the free servers awake (recommended)

- A free Render service **sleeps after 15 minutes** with no visitors, and the next visit waits about a minute. The site shows the last saved catalogue meanwhile, with an "Opening the shop…" screen on a first visit.
- A free Supabase project **pauses after 7 days** without database activity.

Fix both at once: create a free job on [cron-job.org](https://cron-job.org) that opens `https://knockoutkicks-api.onrender.com/health` **every 10 minutes**. That page also queries the database. One always-on service uses about 744 hours a month, which fits inside Render's 750 free hours.

### 6. Bring in your real products

Admin panel → **Import Google Sheet** → **Import now**. Your existing sheet ID is already filled in. It reads the same tabs and columns as before (Sneakers, Clothing, Accessories, Watches, Settings, Help) and, by default, hides the sample products. Running it again updates products instead of making copies. After that, manage everything in the admin panel. The sheet is no longer needed.

Product photos: see 6b. The sheet's photo file names are linked to the copies in Supabase automatically after each import.

### 6b. Photos

All photos live in your Supabase photo storage (bucket `product-images`) and are managed in **Admin → Photos** and in each product.

- **Moving the GitHub photos (once).** Open **Admin → Photos** and press **Move photos now**. It copies the shop's photos from the website into Supabase (`catalog/` folder) and points every product at them. Nothing is deleted from GitHub, and it's safe to run again.
- **Adding a product.** In **Products → + New product**, drop photos onto a photo box, or press it to pick them. Each photo is shrunk in your browser to 1200 px plus a 480 px copy for cards, so a 10 MB phone photo uploads as about 100 KB. For a new product, the name is filled in from the first photo's file name (`aj1-high-pollen.jpg` becomes "AJ1 High Pollen"), along with the brand for sneakers. Use ← → to change the order (the first photo is the main one) and ✕ to remove one. **From library** reuses a photo that's already uploaded.
- **Many products at once.** Press **Products → + Add from photos**, choose a department and pick or drop photos. One product is made per photo, and `name-front.jpg` + `name-back.jpg` become one product. Check the names, set prices (or one price for all), then press **Create**. New sneaker brands are added as sub-categories automatically.
- **Library.** **Admin → Photos** lists every photo, shows which products use it and deletes unused ones. **Upload photos** adds photos without making a product.
- **Good to know:** on the free plan, Supabase serves photos with 5 GB of normal plus 5 GB of cached data transfer a month, and 1 GB of storage. The small copies (about 15–40 KB) keep this low, roughly tens of thousands of shop visits a month. Photos that are still file names (from the old `images/` folder) keep being served by Cloudflare, which has no limit.

### 7. Optional: Google sign-in

Supabase → **Authentication → Sign In / Providers → Google**. Follow their steps to create a Google OAuth client. Then set `GOOGLE_SIGN_IN: true` in `frontend/js/config.js`.

### 8. Optional, for later: move the backend to Cloudflare Workers

**Off right now.** The site uses Render. Use this if Render's free plan stops working for you. Nothing in `workers-backend/` runs until you do the steps below. Going back to Render is one line (step W5).

**How it works.** `workers-backend/` doesn't contain a second copy of the backend. It runs the very same code from `backend/src` on Cloudflare Workers, so any fix you make to the backend applies to both. Your database, sign-ins, photos and orders stay in Supabase, exactly as they are.

**Good to know before switching (Workers free plan):**
- No sleeping. Unlike Render, the first visit is instant, so the "Opening the shop…" wait goes away.
- Up to 100,000 requests a day on the free plan, which is far more than a small shop needs.
- Each request may use at most 10 ms of computer time on the free plan. Browsing, search, sign-in, the bag, orders and admin edits use about 2 ms, so they're fine. Two admin jobs are heavier and **may fail on the free plan**: the **Google Sheet import** (about 25 ms) and **photo uploads**. If they fail, either:
  - run the import from your computer: `cd backend && npm run import-sheet` (see "Running it on your computer"), and upload photos in Supabase → **Storage → product-images**, then paste the photo's address into the product; or
  - switch to the Workers Paid plan (USD 5 a month), which allows 30 seconds per request.
- After an admin change, other visitors may see the old catalogue for up to 30 seconds.

#### W1. Create the Worker from your GitHub repo
1. Cloudflare dashboard → **Workers & Pages → Create → Workers → Import a repository**. Pick `knockout-kicks`.
2. Project name: `knockoutkicks-api`.
3. Open **Advanced settings**:
   - **Root directory:** `workers-backend`
   - **Production branch:** `fullstack-supabase` (the branch your site is built from)
   - **Build command:** leave empty
   - **Deploy command:** `npx wrangler deploy`
4. Select **Deploy**. When it finishes, copy the Worker's address. It looks like `https://knockoutkicks-api.<your-name>.workers.dev`.

Opening `<that address>/health` now says "Database not configured". That's expected until step W2.

#### W2. Add the two secrets
Worker → **Settings → Variables and Secrets → Add**. Choose type **Secret** for both:

| Name | Value |
|---|---|
| `DATABASE_URL` | the same value as on Render (Supabase "Transaction pooler" string, with `@` in the password written as `%40`) |
| `SUPABASE_SERVICE_ROLE_KEY` | the same value as on Render (needed for photo uploads) |

Save. Then open `<worker address>/health`. It should show `{"ok":true,…,"db":true}`.

The other settings (Supabase URL, allowed sites, anon key) are already in `workers-backend/wrangler.toml`.

#### W3. Optional but recommended: Hyperdrive (faster database)
Without Hyperdrive, every request opens a new connection to Supabase in Sydney, which adds a little delay. Hyperdrive keeps connections open for you. It's free, with up to 100,000 database queries a day.
1. Supabase → **Connect** → copy the **Direct connection** string and put your password in it. If Hyperdrive later says it can't reach the database, use the **Session pooler** string (port 5432) instead.
2. Cloudflare dashboard → **Storage & Databases → Hyperdrive → Create configuration**. Name it `knockoutkicks-db`, paste the string and select **Create**. Copy its **ID**.
3. On GitHub, edit `workers-backend/wrangler.toml`. Remove the `#` from the three `[[hyperdrive]]` lines and paste the ID. Commit.

The Worker redeploys by itself and uses Hyperdrive from then on. Keep `DATABASE_URL` set as a backup.

#### W4. Switch the website to Workers
On GitHub, edit `frontend/js/config.js`:
```js
BACKEND: "workers",
WORKERS_API_URL: "https://knockoutkicks-api.<your-name>.workers.dev",
```
Commit. Cloudflare Pages republishes the site in about a minute. The site's security rules already allow `*.workers.dev` addresses. Close and reopen the site to check that the products load, then place a test order.

You can then stop paying attention to Render. Optionally suspend the service there (Render → service → **Settings → Suspend**) once you're happy.

#### W5. Switch back to Render
In `frontend/js/config.js`, set `BACKEND: "render"` and commit. Both backends use the same database, so nothing is lost either way.

#### Notes
- After W1, the Worker redeploys by itself on every commit to the `fullstack-supabase` branch. To limit that to backend changes, set Worker → **Settings → Build → Build watch paths** to `backend/*` and `workers-backend/*`. Render still needs **Manual Deploy**, as before.
- To try the Worker on your computer: `cd workers-backend && npm install`, copy `.dev.vars.example` to `.dev.vars` and fill it in, then run `npm run dev`. That starts the API at `http://localhost:8787`, so open `index.html?api=http://localhost:8787` once.
- See live errors: Worker → **Observability / Logs** in the dashboard, or `npm run logs`.

---

## Running it on your computer

```bash
cd backend
cp .env.example .env        # fill in the values from step 1
npm install
npm run dev                 # API on http://localhost:8080
```
Run `cd tools && npm install && node build-images.mjs` once, then serve the `frontend` folder with any static server (for example `npx serve frontend -l 5500`). Then open `http://localhost:5500/index.html?api=http://localhost:8080` once. That test address is remembered for the browser tab.

Import from the command line: `npm run import-sheet` (or `npm run import-sheet -- <SHEET_ID>`).

## API reference

| Method | Path | Who | What |
|---|---|---|---|
| GET | `/health` | anyone | server + database check |
| GET | `/api/catalog` | anyone | departments, sub-categories, products, settings, help |
| GET | `/api/products?dept=&sub=&q=&sort=&limit=&offset=` | anyone | search (sort: featured, newest, price_asc, price_desc, name) |
| GET | `/api/products/:slug` | anyone | one product + related |
| POST | `/api/orders` | anyone | place an order (guest or signed in) |
| GET | `/api/orders`, `/api/orders/:id` | customer | own orders |
| POST | `/api/orders/:id/cancel` | customer | cancel while still pending |
| GET/PUT | `/api/me` | customer | profile and address |
| GET/PUT | `/api/cart` | customer | saved bag |
| GET, PUT/DELETE `/:productId` | `/api/wishlist` | customer | wishlist |
| * | `/api/admin/...` | admin | products, upload, departments, sub-categories, orders, customers, settings, help, import-sheet, stats |

## Security notes

- The browser only ever has the public anon key. The service_role key and database password live only on Render.
- Row Level Security is on for every table. Customers can read only their own profile, bag, wishlist and orders. Only the backend writes.
- Customers can't make themselves admin. Order prices are recalculated on the server. Sold-out items, wrong sizes and wrong colours are rejected.
- The API only accepts browser requests from the sites in `ALLOWED_ORIGINS`, and it's rate-limited (orders: 20 per hour per connection).
- `frontend/_headers` sets a strict Content-Security-Policy. If you move the backend to your own domain (e.g. `api.knockoutkicks.in`), add it to `connect-src` there.
- Free Supabase has no automatic backups. Export now and then: Supabase → Database → Backups, or `pg_dump` with the connection string.

## Putting it on GitHub

Your photos stay in the repo's top-level `images/` folder. The old single `index.html` at the top level is replaced by `frontend/index.html` plus the `css/` and `js/` folders; you can delete the old one. Then commit and push. If you'd rather review first, push to a new branch and open a pull request. Render and Cloudflare redeploy on every push to the branch they watch.
