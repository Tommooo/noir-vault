# NOIR VAULT / Collection 01

Six framed photographic editions. Bodoni Moda and Manrope, a WebGL hero frame, a pinned gallery, and a wall studio scaled to a 240 cm sofa.

Sizes: A2 £139, 50×70cm £169, A1 £199, 60×90cm £219, 70×100cm £249. UK tracked courier is free over £80, so every edition qualifies.

## Run

```bash
npm install
npm run build
npm start
```

Open [http://localhost:3000](http://localhost:3000). Development uses `npm run dev`.

## Stripe

Copy `.env.example` to `.env.local` and set `STRIPE_SECRET_KEY`.

`POST /api/checkout` accepts `{ "items": [{ "artworkId", "size", "quantity" }] }`, looks up the edition and size on the server, prices in GBP pence, and returns `{ "url" }` for Stripe Checkout. Without the key it returns 503 and the bag shows that Stripe is not configured yet. No payment is taken.

## eFrame UK

After a paid session, `GET /api/orders/eframe-csv?session_id=cs_…` returns the white-label sheet: SKU, print size in millimetres, matte-black 20mm moulding, no mount, Clarity+ acrylic, and the ship-to address. The shop does not submit the order to eFrame.
