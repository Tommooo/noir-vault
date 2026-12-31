# NOIR VAULT

Nice Try: a framed art print of Benjamin Franklin, engraved the way a banknote is, behind glass that has just stopped a bullet. The bullet, the cracks and the dust are all printed. The real front is clear acrylic and arrives whole, and the site must always make that plain.

Sizes: Small A4 (21 × 30 cm) £59, Large 50 × 70 cm £169. Large is the default. Framed to order with free tracked UK mainland delivery in 3–5 working days.

## Run

```bash
npm install
npm run build
npm start
```

Open [http://localhost:3000](http://localhost:3000). Development uses `npm run dev`. `npm start` needs a Unix shell; on Windows use `npx next start --port 3000`.

Responsive AVIF and WebP files live in `public/images/print/`. To rebuild them from the artwork next to this folder:

```bash
node scripts/build-pictures.mjs          # everything, or name jobs: poster rooms wall glass sofa fronts stills shared wallpapers
python scripts/build-font.py             # the typefaces, cut to the letters used here
node scripts/check-contrast.mjs          # measures the words over the live glass, from real pixels
```

## The shop page

The page is the sheet of glass, drawn live. A shot lands as you arrive; click or tap and it cracks there too, up to five more times. Scrolling moves in on the bullet, then an eye, then the glass shrinks into its frame on a concrete wall. Below that: what you get, both sizes over one sofa, questions, and a last chance to order. Copper is the bullet, and the only other things in that colour are the buy buttons.

- `src/lib/glass/engine.ts` draws the print and the glass over it. `journey.ts` holds the camera stops and what the shop says back to each hit. `wall.ts` says where the print hangs in the wall photos; measure it again if those are ever re-rendered, or the glass will miss its frame.
- `src/components/Glass.tsx` runs the ride. It only draws while something moves, and stops when scrolled away. A slow graphics chip gets fewer dots, not fewer frames. Without WebGL the still picture stays; with Reduce Motion the camera cuts between stops and the shot has already landed.
- The poster is made in `../artwork/nice`: `engrave.py` cuts the lines, `cracks.py` and `glass.py` make the glass, `rooms.sh` renders the rooms, `grade_rooms.py` pulls them into black and bone, with no colour (the `-noir` pictures), `pack.py` packs the pieces the live glass uses.
- Restart the shop after adding pictures: Next.js only serves files that were there when it started.
- Colours are at the top of `globals.css`. `.cut` is the banknote lettering on headings.
- Bodoni Moda is only for the logo and the poster’s own name. Everything else is Mona Sans. Both are cut down. Their licences are in `src/fonts`.
- No longer used, and safe to remove: `scripts/build-preview.mjs` (the link preview now comes from `build-pictures.mjs shared`), `LoadBar.tsx`, `Stack.tsx`, `stack-art.json`, `Dive.tsx`, `TurnView.tsx`, `film.ts`, `flight.ts`, `flight-data.json`, `michroma.woff2`, `Vault.tsx`, `src/lib/vault`, `tests/unit/vault.test.ts`, the `full-disclosure` files in `public/wall` and `public/downloads`, the picture folders `craft`, `ml`, `real`, `stack`, `turn`, `v5` and `xray`, and in `images/print` the `desk`, `corner`, `sofa` and `bed` pictures without `-noir` in the name (`desk-800.webp` is still used by a test). Keep `liquid`: the wall page uses its sofa and wall.
- `src/components/WallView.tsx` opens the phone's camera and shows the print on the visitor's wall at true size. Its files in `public/wall` come from `../artwork/ml/wall_view.py`.
- `SELLER_NAME` and `SELLER_ADDRESS` fill in Contact, Terms and the order email. Set them before the shop sells. They are read when the site is built.

## Shop pages and helpers

- `/wall` tries the print on paint colours or the visitor's own photo, which never leaves their device. `/hanging`, `/what-size-art-above-a-sofa`, `/gifts`, `/office`, `/wallpaper` and `/orders` are plain pages.
- `/feed.xml` is the Google Shopping feed.
- `Counters.tsx` posts anonymous steps (view, wall, size, buy, paid) and page speed to `/api/step`, which writes one log line each. No cookies, and it stays quiet when the browser sends Global Privacy Control.

## Orders and email

Stripe calls `POST /api/stripe/webhook` when an order is paid. Use a snapshot destination with `checkout.session.completed` and `checkout.session.async_payment_succeeded`. The shop then emails the buyer and, at `ORDER_ALERT_TO`, the shop itself, through Resend. A failed email returns 500 so Stripe tries again, and a fixed key per order stops doubles.

`/orders` finds an order by number and email. Add `tracking` to the payment's metadata in Stripe and the buyer sees it there.

Every setting is explained in `.env.example`.

## Hosting

`render.yaml` describes the live service in Frankfurt. Once `NEXT_PUBLIC_SITE_URL` is the shop's own domain, the old onrender.com addresses redirect to it, except `/api`.

`.github/workflows/checks.yml` runs the code and browser checks, including a weight limit for the first screen and an accessibility check. `shop-is-up.yml` opens the shop every 12 minutes in the day, which also keeps a free server awake.

## Tests

```bash
npx playwright install --with-deps chromium webkit
npm run build
npm test
```

Playwright starts the production server and runs the storefront checks on WebKit at 390 × 844 and 430 × 932 and Chromium at 1440 × 900. Run without a Stripe key to exercise the unavailable checkout state. Successful redirects are mocked.

## Stripe

Copy `.env.example` to `.env.local` and set `STRIPE_SECRET_KEY`.

`POST /api/checkout` accepts `{ "items": [{ "artworkId", "size", "finish", "quantity" }] }`, looks up the print, size, and finish on the server, prices in GBP pence, and returns `{ "url" }` for Stripe Checkout. Sizes are `a4` and `50x70`. If `size` is omitted, checkout defaults to 50×70 cm. SKUs are `NV-nice-try-a4-matte-black` and `NV-nice-try-50x70-matte-black`.

Without the key, checkout returns 503 and the bag explains that Stripe is not configured. `sk_test_` and `rk_test_` keys are reported as Stripe test mode. `sk_live_` and `rk_live_` keys are reported as live mode. Checkout Sessions disable Adaptive Pricing so totals stay in GBP, and line items include the Nice Try artwork image. `GET /api/health` returns `{ "ok": true }` for Render health checks.

Customer order confirmation does not expose a fulfilment CSV. Internal workshop export helpers, if used, stay off the public storefront.
