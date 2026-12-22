# NOIR VAULT

Millionaire Loading is the framed print in the vault: an archival shadow-box artwork in 20 mm matte-black wood.

Sizes: Small A4 (21 × 30 cm) £59, Large 50 × 70 cm £169. Large is the default. UK delivery is free. Framed to order in 3–5 days.

## Run

```bash
npm install
npm run build
npm start
```

Open [http://localhost:3000](http://localhost:3000). Development uses `npm run dev`.

Responsive AVIF and WebP files live in `public/images/v5/`, including the photoreal `$100` bill sprites. To rebuild them from the exact artwork and bill sources:

```bash
node scripts/build-images.mjs
```

## Tests

```bash
npm run build
npm start
npm test
```

## Stripe

Copy `.env.example` to `.env.local` and set `STRIPE_SECRET_KEY`.

`POST /api/checkout` accepts `{ "items": [{ "artworkId", "size", "finish", "quantity" }] }`, looks up the print, size, and finish on the server, prices in GBP pence, and returns `{ "url" }` for Stripe Checkout. Sizes are `a4` and `50x70`. If `size` is omitted, checkout defaults to 50×70 cm. SKUs are `NV-millionaire-loading-a4-matte-black` and `NV-millionaire-loading-50x70-matte-black`.

Without the key, checkout returns 503 and the bag explains that Stripe is not configured. Test keys are reported as Stripe test mode. No payment is taken until a key is present.

Customer order confirmation does not expose a fulfilment CSV. Internal workshop export helpers, if used, stay off the public storefront.
