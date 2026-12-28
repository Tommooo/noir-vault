# NOIR VAULT

Millionaire Loading is the framed print in the vault: an archival shadow-box artwork in 20 mm matte-black wood.

Sizes: Small A4 (21 × 30 cm) £59, Large 50 × 70 cm £169. Large is the default. Framed to order with free tracked UK mainland delivery in 3–5 working days.

## Run

```bash
npm install
npm run build
npm start
```

Open [http://localhost:3000](http://localhost:3000). Development uses `npm run dev`.

Responsive AVIF and WebP files live in `public/images/v5/`. To rebuild them from the exact artwork sources:

```bash
node scripts/build-images.mjs
```

## Obsidian Gallery

The storefront opens on the closed Noir Vault door. One swipe or tap plays a 2-second 1080p 60fps opening: the wheel spins, the door swings, and photographic $100 bills burst out before a seamless reveal of the framed Millionaire Loading print. Native scrolling then continues into the storefront. The page sits on a continuous `#0B0B0C` ground. There is no pinned split-door ScrollTrigger. WebGL is off. Reduce Motion skips the vault and lands on the framed print.

The opening video lives at `public/videos/vault-open.mp4`. Rebuild it from the v12 1080p sequence with `node scripts/build-vault-video.mjs`.

## Tests

```bash
npx playwright install --with-deps chromium webkit
npm run build
npm test
```

Playwright starts the production server and runs the storefront checks on WebKit at 390 × 844 and 430 × 932 and Chromium at 1440 × 900. Run without a Stripe key to exercise the unavailable checkout state. Successful redirects are mocked.

## Stripe

Copy `.env.example` to `.env.local` and set `STRIPE_SECRET_KEY`.

`POST /api/checkout` accepts `{ "items": [{ "artworkId", "size", "finish", "quantity" }] }`, looks up the print, size, and finish on the server, prices in GBP pence, and returns `{ "url" }` for Stripe Checkout. Sizes are `a4` and `50x70`. If `size` is omitted, checkout defaults to 50×70 cm. SKUs are `NV-millionaire-loading-a4-matte-black` and `NV-millionaire-loading-50x70-matte-black`.

Without the key, checkout returns 503 and the bag explains that Stripe is not configured. `sk_test_` and `rk_test_` keys are reported as Stripe test mode. `sk_live_` and `rk_live_` keys are reported as live mode. Checkout Sessions disable Adaptive Pricing so totals stay in GBP, and line items include the Millionaire Loading artwork image. `GET /api/health` returns `{ "ok": true }` for Render health checks.

Customer order confirmation does not expose a fulfilment CSV. Internal workshop export helpers, if used, stay off the public storefront.
