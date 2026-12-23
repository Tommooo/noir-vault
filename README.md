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

Responsive AVIF and WebP files live in `public/images/v5/`, including the photoreal `$100` bill sprites exported at native source resolution for Retina screens. The storefront rains those sprites with GPU `translate3d` keyframes. To rebuild them from the exact artwork and bill sources:

```bash
node scripts/build-images.mjs
```

## Vault opening

The opening uses a `260svh` scroll track. The first fifth turns the wheel and releases the bolts. The door swings on its left hinge, then the original bill sprites pour out of the vault. The last 15% fades into the product. Tapping **Scroll to unlock** plays the same sequence and a swipe or wheel input immediately returns control to the shopper. Scrolling back reverses the opening, including with Reduce Motion enabled.

The door, wheel, lighting passes and chamber are pre-rendered WebP layers in `public/images/v10/`. A single animation frame callback updates transforms and opacity. The product wrapper drops its transform at the handoff and the existing CSS rain continues in the side lanes.

## Tests

```bash
npx playwright install --with-deps chromium webkit
npm run build
npm test
```

Playwright starts the production server and runs the storefront checks on WebKit at 390 × 844 and 430 × 932 (both 3×) and Chromium at 1440 × 900. The opening test saves screenshots at 0%, 20%, 45%, 70%, 100% and after rewinding in each project’s `test-results` folder. Mobile checks also cover shorter Safari viewports and simulated safe areas. Run without a Stripe key to exercise the unavailable checkout state. Successful redirects are mocked.

For a repeatable on-device scroll check, open the production build on an iPhone. Run [scroll-check.js](tests/manual/scroll-check.js) in Safari Web Inspector with the page in the foreground and the bag closed. It reports frame timing separately for the curtain and the shopping sections in both directions. Repeat with Reduce Motion on. In the Rendering Frames timeline, record a manual swipe with the Safari toolbar expanding and collapsing. Check that the hero buttons and all four craft cards leave the top edge, and that the frosted bar appears between the two sets of purchase controls.

## Stripe

Copy `.env.example` to `.env.local` and set `STRIPE_SECRET_KEY`.

`POST /api/checkout` accepts `{ "items": [{ "artworkId", "size", "finish", "quantity" }] }`, looks up the print, size, and finish on the server, prices in GBP pence, and returns `{ "url" }` for Stripe Checkout. Sizes are `a4` and `50x70`. If `size` is omitted, checkout defaults to 50×70 cm. SKUs are `NV-millionaire-loading-a4-matte-black` and `NV-millionaire-loading-50x70-matte-black`.

Without the key, checkout returns 503 and the bag explains that Stripe is not configured. Test keys are reported as Stripe test mode. No payment is taken until a key is present.

Customer order confirmation does not expose a fulfilment CSV. Internal workshop export helpers, if used, stay off the public storefront.
