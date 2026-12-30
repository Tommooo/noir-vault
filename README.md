# NOIR VAULT

Full Disclosure: a framed art print of a locked vault full of cash, coloured the way an airport scanner would see it, in 20 mm matte-black wood. The artwork is drawn in 3D; it is not a real X-ray, and the site must never say it is.

Sizes: Small A4 (21 × 30 cm) £59, Large 50 × 70 cm £169. Large is the default. Framed to order with free tracked UK mainland delivery in 3–5 working days.

## Run

```bash
npm install
npm run build
npm start
```

Open [http://localhost:3000](http://localhost:3000). Development uses `npm run dev`. `npm start` needs a Unix shell; on Windows use `npx next start --port 3000`.

Responsive AVIF and WebP files live in `public/images/xray/`. To rebuild them from the artwork next to this folder:

```bash
node scripts/build-pictures.mjs          # everything, or name jobs: poster rooms sofa fronts stills shared wallpapers
python scripts/build-font.py             # the text typeface, cut to the letters used here
node scripts/check-contrast.mjs          # measures the words over the live X-ray, from real pixels
```

## The shop page

The page opens on the X-ray itself, drawn live. Scrolling flies round it: locked, loaded, declared (a list of what is inside; tap one to go to it), then framed on a wall. Below that: a bedroom, what turns up at the door, both sizes over one sofa, questions, and a last chance to order. Scanners colour paper orange and metal blue, so the money is orange, and so is anything you buy with.

- `src/lib/vault/` is the X-ray. `shapes.ts` and `scene.ts` model the vault, `worker.ts` builds it off the main thread, `xray.ts` draws it, and `journey.ts` holds the camera stops and the list of contents.
- `src/components/Vault.tsx` runs the ride. It only draws while something moves or a clock ticks, and stops when scrolled away. A slow graphics chip gets fewer dots, not fewer frames. Without WebGL the still picture stays; with Reduce Motion the camera cuts between stops.
- The poster is the same model, drawn bigger: `node art.cjs <long edge in pixels>` in `../artwork/quiet`. The rooms come from `rooms.sh` there.
- Restart the shop after adding pictures: Next.js only serves files that were there when it started.
- Colours are at the top of `globals.css`; `.night` turns them round for a dark section.
- All lettering is Mona Sans, cut down. Its licence is in `src/fonts`.
- No longer used, and safe to remove: `scripts/build-preview.mjs` (the link preview now comes from `build-pictures.mjs shared`), `LoadBar.tsx`, `Stack.tsx`, `stack-art.json`, `Dive.tsx`, `TurnView.tsx`, `film.ts`, `flight.ts`, `flight-data.json`, `michroma.woff2`, and the picture folders `craft`, `ml`, `real`, `stack`, `turn` and `v5`. Keep `liquid`: the wall page uses its sofa and wall.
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

`POST /api/checkout` accepts `{ "items": [{ "artworkId", "size", "finish", "quantity" }] }`, looks up the print, size, and finish on the server, prices in GBP pence, and returns `{ "url" }` for Stripe Checkout. Sizes are `a4` and `50x70`. If `size` is omitted, checkout defaults to 50×70 cm. SKUs are `NV-full-disclosure-a4-matte-black` and `NV-full-disclosure-50x70-matte-black`.

Without the key, checkout returns 503 and the bag explains that Stripe is not configured. `sk_test_` and `rk_test_` keys are reported as Stripe test mode. `sk_live_` and `rk_live_` keys are reported as live mode. Checkout Sessions disable Adaptive Pricing so totals stay in GBP, and line items include the Full Disclosure artwork image. `GET /api/health` returns `{ "ok": true }` for Render health checks.

Customer order confirmation does not expose a fulfilment CSV. Internal workshop export helpers, if used, stay off the public storefront.
