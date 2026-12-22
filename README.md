# NOIR VAULT / Collection 01 · six studies

Six framed photographic editions. Hand-framed in the UK. The storefront is mobile-first, with a wall studio for daylight, gallery dusk, and a 20 mm frame close-up.

Sizes: A3 £89, A2 £139, 50×70 cm £169, A1 £189, 70×100 cm £249, A0 £349. Default size is 50×70 cm. Default finish is Matte Black. Natural Oak and Smoked Walnut are offered in the shop and need eFrame trade confirmation before live fulfilment.

UK tracked courier is free over £80.

## Run

```bash
npm install
npm run build
npm start
```

Open [http://localhost:3000](http://localhost:3000). Development uses `npm run dev`.

## Tests

```bash
npm run build
npm start
npm test
```

## Stripe

Copy `.env.example` to `.env.local` and set `STRIPE_SECRET_KEY`.

`POST /api/checkout` accepts `{ "items": [{ "artworkId", "size", "finish", "quantity" }] }`, looks up the edition, size, and finish on the server, prices in GBP pence, and returns `{ "url" }` for Stripe Checkout. Distinct finishes or sizes of the same edition stay as separate line items. LED wall lighting is visual only and is never sent to Stripe.

Without the key, checkout returns 503 and the bag explains that Stripe is not configured. Test keys are reported as Stripe test mode. No payment is taken until a key is present.

## eFrame UK

After a paid session, `GET /api/orders/eframe-csv?session_id=cs_…` returns the white-label sheet: SKU, print size in millimetres, frame finish, no mount, Clarity+ acrylic, and the ship-to address. LED lighting is not included. The shop does not submit the order to eFrame.
