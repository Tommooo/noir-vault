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

At the top of the storefront, the two existing bill sprites fill a `100dvh` curtain. The scroll distance is `84svh` so Safari toolbar changes leave the product target in place. Tapping **Scroll to reveal** moves to the same target as scrolling. The opening is reversible and stays scroll-linked with Reduce Motion enabled. After the reveal, CSS alone animates the edge lanes.

## Tests

```bash
npx playwright install --with-deps chromium webkit
npm run build
npm test
```

Playwright starts the production server and runs the storefront checks on WebKit at 390 × 844 and 430 × 932 (both 3×) and Chromium at 1440 × 900. The opening test saves screenshots at zero scroll, 40% of the reveal and the product in each project’s `test-results` folder. Mobile checks also cover shorter Safari viewports and simulated safe areas. Run without a Stripe key to exercise the unavailable checkout state. Successful redirects are mocked.

For a repeatable on-device scroll check, open the production build on an iPhone. Run [scroll-check.js](tests/manual/scroll-check.js) in Safari Web Inspector with the page in the foreground and the bag closed. It reports frame timing separately for the curtain and the shopping sections in both directions. Repeat with Reduce Motion on. In the Rendering Frames timeline, record a manual swipe with the Safari toolbar expanding and collapsing. Check that the hero buttons and all four craft cards leave the top edge, and that the frosted bar appears between the two sets of purchase controls.

## Stripe

Copy `.env.example` to `.env.local` and set `STRIPE_SECRET_KEY`.

`POST /api/checkout` accepts `{ "items": [{ "artworkId", "size", "finish", "quantity" }] }`, looks up the print, size, and finish on the server, prices in GBP pence, and returns `{ "url" }` for Stripe Checkout. Sizes are `a4` and `50x70`. If `size` is omitted, checkout defaults to 50×70 cm. SKUs are `NV-millionaire-loading-a4-matte-black` and `NV-millionaire-loading-50x70-matte-black`.

Without the key, checkout returns 503 and the bag explains that Stripe is not configured. Test keys are reported as Stripe test mode. No payment is taken until a key is present.

Customer order confirmation does not expose a fulfilment CSV. Internal workshop export helpers, if used, stay off the public storefront.
