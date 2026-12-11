# Currency data integration

## Free providers
- Primary global currencies: Frankfurter (https://api.frankfurter.dev/v2/rates), USD base, daily reference rates.
- Global fallback: Fawaz Currency API static JSON on jsDelivr (https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/usd.json), updated daily, no API key.
- Syrian pound: Liraty (https://liraty.com/api/v1/latest?city=damascus). Its published terms allow use on websites and require visible attribution linking to Liraty. Market and official rates are separate. The returned unit is included in the response.
- Syrian city defaults to Damascus. Set SYRIA_CITY in Vercel to another supported city if required.

## Caching
- Frankfurter and the global fallback are cached for 24 hours.
- Liraty upstream response is cached for 60 seconds, matching its stated cache allowance.
- The same-origin /api/rates response is CDN-cached for 60 seconds with stale-while-revalidate.
- Visitors never call external providers directly.

## Reliability and display rules
- Invalid, zero, missing, or unknown-unit Syrian rates are rejected.
- The API returns source and source timestamp for Syrian rates.
- Global rates are daily reference rates, not live dealer prices.
- If all sources for a currency group fail, that group is returned unavailable; no price is fabricated.
- Liraty says its prices are indicative and without warranty; display its attribution near Syrian prices.

No API keys or paid services are required.