# CommodityPriceAPI for Zapier

Our own app inside Zapier. Users connect it once with their API key and build any automation they like with our prices. Building it, sharing it and listing it are free; each user pays for their own Zapier plan (the free plan works for two-step Zaps).

## What users get

| Type | Name | Endpoint | Plan |
| --- | --- | --- | --- |
| Trigger | New Daily Prices | `/v3/rates/latest` | All |
| Trigger | New Price Alert (above or below a level) | `/v3/rates/latest` | All |
| Search | Find Latest Prices | `/v3/rates/latest` | All |
| Search | Find Live Price With Bid and Ask | `/v3/rates/latest/{symbol}` | All |
| Search | Find Historical Prices | `/v3/rates/historical` | All |
| Search | Find Price History | `/v3/rates/time-series` | Standard+ |
| Search | Find Price Change | `/v3/rates/fluctuation` | Standard+ |
| Search | Find Intraday Prices | `/v3/rates/intraday` | Advanced+ |

The connection is tested with `/v3/usage`. Commodity dropdowns load from `/v3/symbols`.

The triggers are the important part for Zapier Free users. A free Zap is one trigger plus one action, so "New Daily Prices → Google Sheets row" or "New Price Alert → Gmail" works without a paid Zapier plan.

## Keeping API usage low

Zapier checks triggers every 1 to 15 minutes, and each check could cost the user one API request. To avoid that:

- **New Daily Prices** only calls the API during the hour the user picks, and caches that day's prices. That's about one request a day (at most four on Zapier Free if the cache is unavailable).
- **New Price Alert** only calls the API in the first 15 minutes of the chosen interval (15 min, 1 hour or 4 hours) and caches the price for the rest of it. That's one request per interval.

The cache is Zapier's `z.cache`. If it's ever unavailable, the code just calls the API, so nothing breaks.

Every request sends the key in the `x-api-key` header (never in the URL) and `X-CPA-Client: zapier/<version>`. Zapier also sends `User-Agent: Zapier`, so Zapier traffic can be counted in the nginx logs.

## Run it locally

```bash
npm install
npm test          # 32 tests, all API calls mocked
npm run validate  # Zapier's schema, style and publishing checks
```

Try each step against the live API without uploading anything:

```bash
npx zapier-platform invoke auth start      # asks for an API key, saves it to .env (git-ignored)
npx zapier-platform invoke auth test
npx zapier-platform invoke search find_latest_prices -i '{"symbols":["XAU","XAG"]}'
npx zapier-platform invoke search find_live_price -i '{"symbol":"XAU","include":"gram"}'
npx zapier-platform invoke trigger new_daily_prices -i '{"symbols":["XAU"],"hour":"9"}' --isLoadingSample
npx zapier-platform invoke trigger new_price_alert -i '{"symbol":"XAU","condition":"above","level":"1000","check_every":"60"}' --isLoadingSample
```

## Put it on Zapier

1. Create a free Zapier account with a work email, then log the CLI in: `npx zapier-platform login`
2. Register the app once: `npx zapier-platform register "CommodityPriceAPI"`. This writes `.zapierapprc`; commit it.
3. Upload: `npx zapier-platform push`
4. Get the invite link for beta users: `npx zapier-platform users:links`

After an upload, the app is private and works for anyone with the invite link. To list it in Zapier's app directory, add the logo, description and category in the [Developer Platform](https://developer.zapier.com), then submit it for review. Zapier's review needs:

- a non-expiring test account on our API for `integration-testing@zapier.com`, with paid features enabled
- each trigger and search used in a live Zap with at least one successful run

Suggested app description: "CommodityPriceAPI is a market data API for live and historical prices of gold, silver, oil, metals, energy and agricultural commodities."

To release a change, bump `version` in `package.json`, run `npx zapier-platform push`, then `npx zapier-platform promote <version>`.

## Layout

```
index.js            app definition
authentication.js   API key auth, tested with /v3/usage
middleware.js       adds x-api-key and X-CPA-Client headers
lib/api.js          GET helper and error messages
lib/inputs.js       shared fields, symbol dropdowns, input clean-up
lib/format.js       turns API responses into Zapier-friendly fields
lib/time.js         time zone helpers
lib/cache.js        safe wrapper around z.cache
triggers/           New Daily Prices, New Price Alert
searches/           six Find actions
test/               Jest + nock tests
```
