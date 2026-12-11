# Currency data integration

## Free providers

- Global currencies: Frankfurter (https://api.frankfurter.dev/v2/rates) with USD as base. It supplies daily reference rates, not live dealer quotes.
- Syrian pound: Liraty (https://liraty.com/api/v1/latest?city=damascus). The API is free for websites and requires visible attribution linking to Liraty. Market and official rates are separate. Values are in new Syrian pounds when unit is new; old pounds when unit is old.
- Syrian city defaults to Damascus. Set SYRIA_CITY in Vercel to another supported city if required.

## Caching
- Frankfurter upstream data is cached for 24 hours.
- Liraty upstream response is cached for 60 seconds, matching the provider's stated cache allowance.
- The same-origin /api/rates response is CDN-cached for 60 seconds with stale-while-revalidate.
- Visitors never call external providers directly.

## Reliability and display rules
- Invalid, zero, missing, or unknown-unit rates are rejected.
- The API returns source and source timestamp for Syrian rates.
- If a provider fails, its rate is null; the UI must not invent a value or label a reference rate as live.
- Global rates are daily reference rates and can be stale on weekends and holidays.
- Liraty states that its prices are indicative and without warranty; display its attribution near Syrian prices.

No API keys are needed. Do not configure paid services or commit secrets.