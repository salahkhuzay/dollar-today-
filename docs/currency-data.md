# Dollar Today — Data integration

## Currency data API

The public site reads only from `/api/rates`. It never calls an upstream provider from the browser.

### Server environment variables

Set these in Vercel Project Settings → Environment Variables (Production and Preview as appropriate):

- `OPEN_EXCHANGE_RATES_APP_ID`: optional primary global rates provider. USD is the base.
- `SYPNOW_API_KEY`: optional Syria market/official provider. Do not use a SYPNow free key for a commercial/public production site; its free plan is restricted to testing and personal use.
- `SYP_MANUAL_MARKET_MID`: optional positive manual market USD/SYP mid-rate.
- `SYP_MANUAL_OFFICIAL_MID`: optional positive manual official USD/SYP rate.

Never commit API keys to this repository or expose them to client-side code.

### Caching and fallback

- Browser requests go to the same-origin `/api/rates` route.
- The route response is CDN-cached for 5 minutes.
- Open Exchange Rates upstream responses are cached for 1 hour.
- If the primary global provider is missing or fails, Frankfurter is used as a daily reference-rate fallback. It is not a live interbank/market quote.
- SYPNow market and official endpoints are isolated and cached for 2 hours (two calls per refresh cycle, at most about 720 upstream calls in a 30-day month).
- A manual Syria rate can be used if the API is unavailable. The API reports source and timestamp; manual values must be maintained by an authorized operator.
- Invalid, zero, or missing rates are rejected. Provider failures do not create fabricated prices.

### Important limitations

- No upstream keys are configured in the Vercel project yet. Global rates can use Frankfurter without a key; Syria rates remain unavailable until a permitted source/key or manual values are configured.
- The API returns both old/new SYP source metadata where available; SYPNow currently reports the new Syrian pound denomination. Verify the unit before display.
- Frankfurter publishes reference rates daily, so the UI must not label its fallback as live.
