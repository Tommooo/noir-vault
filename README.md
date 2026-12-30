# NOIR VAULT

Liquid Assets: a framed art print of a melting gold bar, in 20 mm matte-black wood.

Sizes: Small A4 (21 × 30 cm) £59, Large 50 × 70 cm £169. Large is the default. Framed to order with free tracked UK mainland delivery in 3–5 working days.

## Run

```bash
npm install
npm run build
npm start
```

Open [http://localhost:3000](http://localhost:3000). Development uses `npm run dev`. `npm start` needs a Unix shell; on Windows use `npx next start --port 3000`.

Responsive AVIF and WebP files live in `public/images/liquid/`. To rebuild them from the exact artwork sources:

```bash
node scripts/build-images.mjs
```

## Daylight storefront

The page opens on a live gold bar in the dark. Scrolling melts it, follows one drop into the pool, then pulls back to show it was the framed print on a sunlit wall. The rest is a plain page: close-ups, both sizes at true scale, and a closing buy block.

- `src/lib/film.ts` holds the whole move in numbers: every scroll position is a pure function of progress. `film-scene.ts` and `gold-*.ts` draw it with plain WebGL2 and no 3D library.
- `src/components/GoldFilm.tsx` pins the stage with CSS, feeds it the scroll position and lowers the sharpness if a device cannot keep up. Without WebGL, or with reduced motion, it shows still pictures.
- `src/components/WallView.tsx` opens the phone's camera and shows the print on the visitor's wall at true size. Its files in `public/wall` come from `../artwork/wall_view.py`.
- `SELLER_NAME` and `SELLER_ADDRESS` fill in Contact, Terms and the order email. Set them before the shop sells. They are read when the site is built.
- `scripts/build-images.mjs` makes the photos from `../artwork`. `scripts/capture-stills.mjs` photographs the running site for the still first screen, link preview and icons.
- With Reduce Motion, no WebGL2 or no JavaScript, the HTML print stays on the wall and the page scrolls normally.

## Shop pages and helpers

- `/wall` tries the print on paint colours or the visitor's own photo, which never leaves their device. `/hanging`, `/what-size-art-above-a-sofa`, `/gifts`, `/office`, `/wallpaper` and `/orders` are plain pages.
- `TurnView.tsx` turns the frame using 37 pictures from `../artwork/turn.py`. `film-sound.ts` makes the film's sound in the browser, only after a tap.
- `scripts/build-extras.mjs` makes the room pictures, turntable, wallpapers and 404 bar from `../artwork`. `../artwork/film-video.cjs` records the film to video, and `../artwork/box-card.cjs` makes the card for the box.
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

`POST /api/checkout` accepts `{ "items": [{ "artworkId", "size", "finish", "quantity" }] }`, looks up the print, size, and finish on the server, prices in GBP pence, and returns `{ "url" }` for Stripe Checkout. Sizes are `a4` and `50x70`. If `size` is omitted, checkout defaults to 50×70 cm. SKUs are `NV-liquid-assets-a4-matte-black` and `NV-liquid-assets-50x70-matte-black`.

Without the key, checkout returns 503 and the bag explains that Stripe is not configured. `sk_test_` and `rk_test_` keys are reported as Stripe test mode. `sk_live_` and `rk_live_` keys are reported as live mode. Checkout Sessions disable Adaptive Pricing so totals stay in GBP, and line items include the Liquid Assets artwork image. `GET /api/health` returns `{ "ok": true }` for Render health checks.

Customer order confirmation does not expose a fulfilment CSV. Internal workshop export helpers, if used, stay off the public storefront.
