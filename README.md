# NOIR VAULT

Millionaire Loading is the single framed print in the vault: an archival shadow-box artwork in 20 mm matte-black wood, shown to scale on a dark gallery wall.

Sizes: A3 £89, A2 £139, 50×70 cm £169, A1 £199. Default size is 50×70 cm. UK delivery is free.

## Run

```bash
npm install
npm run build
npm start
```

Open [http://localhost:3000](http://localhost:3000). Development uses `npm run dev`.

Responsive AVIF and WebP files live in `public/images/v5/`. To rebuild them from the exact artwork:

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

`POST /api/checkout` accepts `{ "items": [{ "artworkId", "size", "finish", "quantity" }] }`, looks up the print, size, and finish on the server, prices in GBP pence, and returns `{ "url" }` for Stripe Checkout. Distinct sizes stay as separate line items.

Without the key, checkout returns 503 and the bag explains that Stripe is not configured. Test keys are reported as Stripe test mode. No payment is taken until a key is present.

Customer order confirmation does not expose a fulfilment CSV. Internal workshop export helpers, if used, stay off the public storefront.
