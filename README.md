# NOIR VAULT

Millionaire Loading: a framed art print of a loading bar stuck at 63% over a pile of cash, in 20 mm matte-black wood.

Sizes: Small A4 (21 × 30 cm) £59, Large 50 × 70 cm £169. Large is the default. Framed to order with free tracked UK mainland delivery in 3–5 working days.

## Run

```bash
npm install
npm run build
npm start
```

Open [http://localhost:3000](http://localhost:3000). Development uses `npm run dev`. `npm start` needs a Unix shell; on Windows use `npx next start --port 3000`.

Responsive AVIF and WebP files live in `public/images/real/`. To rebuild them from the artwork next to this folder:

```bash
node scripts/build-pictures.mjs          # everything, or name jobs: poster rooms sofa turn fronts order pairs details wallpapers
python pack.py film tall                 # run in ../artwork/real: the flight itself (data, film wide|tall, stops wide|tall)
node scripts/build-preview.mjs           # link preview, taken from the running shop
python scripts/build-font.py             # the text typeface, cut to the letters used here
```

## The shop page

The print hangs on a dark wall. The lamp flicks on, the bar loads and sticks at 63%. Scrolling flies through the glass, past the cash, key, gold and gun, and lands on the small print of one note. Below that: what turns up at the door, four close-ups, both sizes over one sofa, three rooms, questions, and a loading bar that only an order fills.

- The flight is a real 3D scene, filmed once for wide screens and once for phones. `src/lib/flight.ts` works out where the camera is at any scroll position, from the numbers in `flight-data.json`. `src/lib/film.ts` redraws the two nearest pictures from exactly that spot, using a small map of how far away things are, so the motion never steps. `src/components/Dive.tsx` ties it to the scroll. No 3D or animation library.
- Every eighth picture is fetched once the page is quiet or the mouse moves. The rest only come for people who scroll, a little ahead of them. Data saver gets a quarter of them.
- Restart the shop after adding pictures: Next.js only serves files that were there when it started.
- The first screen is ordinary HTML and pictures, so it is there before any script runs. With Reduce Motion or no JavaScript the flight becomes six still pictures.
- `LoadBar.tsx` is the bar from the poster. Every bar on the site stops at 63%, except when someone buys.
- Colours: the whole site is black, lit by the print's own white. The colours are at the top of `globals.css`; `.night` paints a section black.
- Headings use Michroma, the lettering on the poster. Text is Mona Sans, cut down. Both licences are in `src/fonts`.
- `src/components/WallView.tsx` opens the phone's camera and shows the print on the visitor's wall at true size. Its files in `public/wall` come from `../artwork/ml/wall_view.py`.
- `SELLER_NAME` and `SELLER_ADDRESS` fill in Contact, Terms and the order email. Set them before the shop sells. They are read when the site is built.

## Shop pages and helpers

- `/wall` tries the print on paint colours or the visitor's own photo, which never leaves their device. `/hanging`, `/what-size-art-above-a-sofa`, `/gifts`, `/office`, `/wallpaper` and `/orders` are plain pages.
- `TurnView.tsx` turns the frame using 37 pictures rendered from `../artwork/real`.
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
