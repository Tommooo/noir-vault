# NOIR VAULT

Six framed photographic editions, printed from archival sources and framed to order in the UK. The storefront is a static gallery: real photographs, a CSS 20 mm matte-black frame, and a wall preview that scales with the chosen size.

Sizes: A3 £89, A2 £139, 50×70 cm £169, A1 £189, 70×100 cm £249, A0 £349. Not every edition is offered in every size; the shop only lists sizes the source photograph can print cleanly. Default finish is Matte Black. Natural Oak and Smoked Walnut are marked coming soon.

UK tracked courier is free over £80.

## Run

```bash
npm install
npm run build
npm start
```

Open [http://localhost:3000](http://localhost:3000). Development uses `npm run dev`.

Responsive AVIF and WebP files live in `public/images/v4/`. To rebuild them from the print crops:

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

`POST /api/checkout` accepts `{ "items": [{ "artworkId", "size", "finish", "quantity" }] }`, looks up the edition, size, and finish on the server, prices in GBP pence, and returns `{ "url" }` for Stripe Checkout. Distinct sizes of the same edition stay as separate line items. Coming-soon finishes are rejected.

Without the key, checkout returns 503 and the bag explains that Stripe is not configured. Test keys are reported as Stripe test mode. No payment is taken until a key is present.

Customer order confirmation does not expose a fulfilment CSV. Internal workshop export helpers, if used, stay off the public storefront.
