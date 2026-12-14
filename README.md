# Storefront — Next.js e-commerce MVP

Next.js 16 (App Router, Cache Components) · TypeScript · Tailwind v4 + Base UI · **Redux Toolkit + RTK Query** ·
Firebase Google sign-in · MongoDB Atlas · Zod.

## Getting started

```bash
pnpm install
cp .env.example .env        # fill in MongoDB, Firebase, JWT secret (shared + secrets)
pnpm seed                   # sample catalog + promo codes (WELCOME10, FLAT200, SUMMER25)
pnpm dev
```

### Environment files

Next.js sets `NODE_ENV` itself (`development` for `pnpm dev`, `production` for `next build` / `next start` /
Vercel) and loads env files in this order (first match wins):

`process.env` (e.g. Vercel dashboard) → `.env.$(NODE_ENV).local` → `.env.local` → `.env.$(NODE_ENV)` → `.env`

| File | Committed | Holds |
|---|---|---|
| `.env` | no | shared settings and **all secrets** |
| `.env.development` | yes | `APP_URL=http://localhost:3000`, dev upload folder |
| `.env.production` | yes | `APP_URL=https://ecstore-front.vercel.app`, prod upload folder |
| `.env.*.local` | no | optional personal overrides |

`env.ts` validates everything on first use. In production it requires an `https` `APP_URL` (falls back to
Vercel's production domain if unset; Vercel **preview** deployments automatically use their own URL) and
refuses the placeholder JWT secret.

**Deploying to Vercel:** add the variables from `.env` in *Settings → Environment Variables* (Production), paste
values without quotes or `\$` escaping, and **don't set `NODE_ENV`** — Vercel/Next set it, and forcing it during
the install step makes pnpm skip devDependencies (Tailwind, TypeScript) and the build fails. Add your domain to
Firebase → Authentication → Settings → *Authorized domains*, and allow Vercel in MongoDB Atlas → Network Access.

- **MongoDB** must be a replica set (Atlas clusters are). Checkout and order cancellation use transactions.
- **Firebase**: enable the Google provider (Authentication → Sign-in method), add `localhost` and your domain
  to *Authorized domains*, and create a service-account key for the Admin SDK.
- **Admins**: put your Google email in `ADMIN_EMAILS`. The admin role is granted on your next sign-in. Removing an
  email does not demote the account; change `role` in the `users` collection to do that.

Scripts: `pnpm dev` · `pnpm build` · `pnpm lint` · `pnpm typecheck` · `pnpm seed`

## Project layout

```
app/                    routes (pages + app/api route handlers)
  api/auth/{session,refresh,logout,me}   session lifecycle
  api/{products,cart,checkout,orders,profile}
  api/admin/{products,orders,promotions} admin-only (server-enforced)
  api/webhooks/payment                   HMAC-verified gateway webhook skeleton
components/             ui/ (primitives), layout/, cart/, products/, checkout/, profile/, admin/
redux/
  store.ts              makeStore() factory (one store per tab, never module-level)
  StoreProvider.tsx     <Provider> + <AuthBootstrap>
  features/auth/        authSlice, authThunks (single-flight refresh), authChannel (cross-tab), useAuth
  features/ui/          cart drawer, toasts, recently viewed
  api/baseApi.ts        createApi + baseQueryWithReauth
  api/*Api.ts           injected endpoints: catalog, cart, orders, profile, admin
  listeners/            proactive refresh, cache purge on logout, error toasts, persistence
lib/
  server/               server-only: env, mongodb, tokens, session, auth guards, pricing, repos
  validation.ts         Zod schemas shared by forms and route handlers
  shop-config.ts        business rules (delivery fees, limits, statuses)
proxy.ts                optimistic redirect for /profile, /checkout, /admin
scripts/seed.mts         sample data
```

## Admin panel, roles & finance

The admin panel (`/admin`) has its own shell (sidebar + top bar) and doesn't use the storefront header/footer
(storefront routes live in the `app/(shop)` route group).

| Role | Can do |
|---|---|
| **Admin** | Everything: users & roles, finance, payments/refunds, promotions, catalog, orders |
| **Moderator** | Catalog (products, attributes, images) and order fulfilment. **No** user list, finance, promotions, or payment/refund actions |
| **Customer** | Storefront only |

- Permissions live in one map, `lib/permissions.ts`, used by both the server (`requirePermission`) and the UI.
  Every admin API re-reads the role from MongoDB, so role changes and disabled accounts take effect immediately.
- **Users** (`/admin/users`): filter by role/status, search, change roles, disable (signs the user out everywhere).
  Guard rails: you can't change your own account, `ADMIN_EMAILS` owners can't be demoted from the UI, and the last
  active admin can't be removed.
- **Finance** (`/admin/finance`): gross sales, orders, AOV, net collected, refunds, discounts, delivery fees with
  period-over-period change, cash-on-delivery receivables, daily chart, payment breakdowns, top products, promo cost,
  CSV export. Days are shop-local (Asia/Dhaka).
- **Ledger** (`/admin/finance/transactions`): append-only `transactions` collection. Marking an order paid writes a
  payment (+); a refund writes a refund (−). Both are written in the same DB transaction as the order change (and
  by the payment webhook), so reports always reconcile with orders. Payment transitions are validated
  (pending→paid/failed, failed→pending/paid, paid→refunded).

## Visitor analytics

First-party, privacy-friendly analytics for the storefront (admins only: **Admin → Analytics**).

- A tiny beacon (`components/analytics/PageviewTracker.tsx`) records each storefront page view — pathname only
  (no query strings), plus the external referrer host and `utm_source` on the first view. Admin and API routes,
  bots, and browsers sending Do-Not-Track / Global Privacy Control are ignored.
- **Location** comes from the hosting edge (Vercel `x-vercel-ip-*` headers, or Cloudflare `cf-ipcountry`) — no
  IP-lookup service. Coordinates are rounded (~11 km). Locally there are no geo headers, so views show as
  "unknown location".
- **No IP addresses are stored.** Unique visitors use a salted hash of (day, IP, user agent) that rotates daily,
  so people can't be followed across days. Page views expire after ~13 months (TTL index).
- Dashboard: visitors, page views, pages/visitor, countries, active now, world map (countries + cities), daily
  traffic, weekday × hour heat map (Bangladesh time), top pages, referrers, devices, browsers, OS.
- Preview with demo data: `pnpm seed-analytics` (synthetic rows tagged `demo: true`); remove them with
  `pnpm seed-analytics -- --clear`.

## Catalog attributes & images

- **Admin → Attributes** manages brands, categories (with subcategories), colours (with a hex swatch) and
  sizes (drag order via ↑/↓). The first visit imports whatever your existing products already use.
- Product editors pick from these lists, and **Generate variants** creates every colour × size combination
  with SKUs like `TEE-BLACK-M`, skipping combinations that already exist.
- **Renaming** an attribute updates every product and variant that uses it. **Deleting** is refused while it's
  in use; deactivate it instead (existing products keep it, new ones can't pick it). The server rejects
  products that use unknown or newly-assigned inactive attributes.
- **Images** upload straight from the browser to Cloudinary with a short-lived signature from
  `POST /api/admin/uploads/sign` (admin-only). The API secret never leaves the server, folder/format/size
  limits are fixed in the signature, and originals are capped at 2400px. Set the `CLOUDINARY_*` variables
  to enable it; pasting image URLs still works without it.

## Authentication & session security

```
Browser                                   Server                                  MongoDB
───────                                   ──────                                  ───────
Google popup (Firebase, in-memory only)
  └─ ID token ──── POST /api/auth/session ──▶ verifyIdToken(checkRevoked)
                                              provider == google.com, email verified,
                                              auth_time < 5 min
                                              upsert user, revoke old session ─────▶ users, sessions
                                              merge guest cart ────────────────────▶ carts
     ◀── { accessToken (10 min JWT), user }   Set-Cookie: refresh (HttpOnly) ◀──── sha256(secret) only
  Firebase signOut() — our session is now the only credential

Redux (memory) holds accessToken ── Authorization: Bearer ──▶ verify JWT (alg pinned, iss/aud/typ)
```

| Token | Where it lives | Lifetime | Protections |
|---|---|---|---|
| Access token (JWT HS256, `typ: at+jwt`) | **Redux memory only.** Never written to localStorage, sessionStorage or a cookie. Redacted in Redux DevTools. | 10 min | Sent as a Bearer header, so it can't be used for CSRF. Algorithm, issuer, audience and type are all pinned on verify. |
| Refresh token (`<sessionId>.<32 random bytes>`) | `HttpOnly; Secure; SameSite=Strict; Path=/api/auth` cookie | Sliding 7 days, absolute 30 days | Only its SHA-256 hash is stored. It **rotates on every use**. Replaying an old token **revokes the whole session**. |
| Guest cart id | `HttpOnly; SameSite=Lax; Path=/api` cookie | 30 days (TTL index) | Opaque random value, hashed in the database. No prices, items or personal data. |
| `sf_auth=1` hint | Readable cookie | Same as the session | Holds no secret. The proxy uses it to redirect guests, and the client uses it to skip a pointless refresh. It is never trusted for authorization. |

**How Redux Toolkit runs the session**

- `baseQueryWithReauth` runs before every request. It waits for the initial silent sign-in and for any refresh
  already in flight, then attaches the token. On a token 401 it runs **one shared refresh** and retries the
  request once. Ten parallel 401s cause one refresh call, not ten.
- `refreshSession()` is single-flight per store, keyed on `dispatch`. The boot, the reauth query, the timer and other
  tabs all reuse the same promise. This matters because firing parallel refreshes with one cookie would look like token theft.
- The listener middleware refreshes about 60 s **before** the token expires, and stops that timer on sign-out. A
  `visibilitychange` handler catches up when a throttled background tab wakes.
- On sign-out or session loss, `api.util.resetApiState()` clears every cached profile, order and admin list from memory.
- A `BroadcastChannel` syncs login and logout across tabs. It only ever sends event names, never tokens.
- When several tabs refresh at once, the server honours the previous refresh token for 20 s, issuing a new access
  token without rotating again. Only a replay **after** that window counts as reuse.

**Other server-side controls**

- **CSRF:** every unsafe request must have a same-origin `Origin` header (or a non-cross-site `Sec-Fetch-Site`).
  Auth endpoints also require an `X-Requested-With` header, which forces a CORS preflight that is never approved.
- **Admin checks** don't trust the JWT role claim. `requireAdmin` re-reads the role from MongoDB and confirms the
  session is still active, so a demotion or revocation takes effect immediately.
- **Sign-out from all devices** revokes every session for the user.
- **Rate limits:** login, refresh, cart, promo (anti-enumeration) and checkout are rate-limited. The limiter is
  in-memory, so swap in Redis/Upstash when running more than one instance.
- **Safe responses:** responses are built with explicit DTO mappers (hashes and internal fields never leak), and every
  private response is sent with `Cache-Control: private, no-store`.
- **Security headers:** `nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`, HSTS in
  production, and `COOP: same-origin-allow-popups` so the Google popup works.

## Commerce rules (server is the source of truth)

- **Prices:** prices are integer poisha, computed only in `lib/server/pricing.ts`. The client never sends a price
  or a discount.
- **Promotions:** percentage or fixed discount, maximum discount cap, minimum subtotal, product and category
  eligibility, start and end dates, active flag, and global and per-customer limits. **One code per order**, applied
  on top of sale prices.
- **Checkout** is idempotent through a unique `(userId, idempotencyKey)`. Inside one MongoDB transaction it:
  - decrements stock with conditional `stock >= qty` updates, so overselling is impossible;
  - enforces promo limits with a conditional `$inc`;
  - writes the order with product and price snapshots, so old orders stay accurate after catalog changes.
- **Cancelling an order** in admin puts the stock back.
- **Guest → user cart merge:** quantities are summed, then capped at 10 per line and at available stock. The user's
  existing promo code wins.
- **Payments:** Cash on Delivery works on its own. `api/webhooks/payment` verifies an HMAC over the raw body, de-dupes
  on event id and checks the amount. A browser landing on a success page never marks an order paid. Choose a
  gateway (for example SSLCommerz or bKash) after confirming merchant eligibility.

## Known follow-ups

- Content-Security-Policy with nonces (it needs dynamic rendering, so it was deferred).
- A shared rate-limit store for multi-instance deployments.
- Atlas Search for catalog search at scale. Search currently uses regex over name, brand, tags and SKU.
- Automated tests for pricing and checkout.
- Product reviews (optional in the MVP).
