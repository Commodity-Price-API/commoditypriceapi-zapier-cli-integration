"use strict";

const { apiGet } = require("../lib/api");
const { keyPrefix, cacheGet, cacheSet } = require("../lib/cache");
const { formatLatest } = require("../lib/format");
const {
  symbolsField,
  quoteField,
  normalizeSymbols,
  normalizeQuote,
  parseBoolean,
  requireSymbols,
} = require("../lib/inputs");
const { clock, localParts } = require("../lib/time");

const HOURS = Object.fromEntries(
  Array.from({ length: 24 }, (_, h) => [
    String(h),
    `${String(h).padStart(2, "0")}:00`,
  ]),
);

/*
 * Fires once a day. Zapier polls every 1-15 minutes, so to keep API usage low
 * this only calls the API inside the chosen hour (in the user's Zapier time
 * zone), and caches the day's result so later polls in that hour reuse it.
 * The item id is the local date, so Zapier's dedupe lets it through once.
 */
const perform = async (z, bundle) => {
  // When a Zap is switched on, Zapier's first poll only records ids as "seen".
  // Returning nothing means today's prices can still arrive on the next poll.
  if (bundle.meta && bundle.meta.isPopulatingDedupe) return [];

  const symbols = requireSymbols(z, normalizeSymbols(bundle.inputData.symbols));
  const quote = normalizeQuote(bundle.inputData.quote);
  const hourValue = Number.parseInt(bundle.inputData.hour, 10);
  const hour =
    Number.isInteger(hourValue) && hourValue >= 0 && hourValue <= 23
      ? hourValue
      : 9;
  const weekdaysOnly = parseBoolean(bundle.inputData.weekdays_only, true);
  const isSample = Boolean(bundle.meta && bundle.meta.isLoadingSample);

  const now = localParts(clock.now(), bundle.meta && bundle.meta.timezone);
  if (!isSample) {
    if (weekdaysOnly && now.isWeekend) return [];
    if (now.hour !== hour) return [];
  }

  const id = `${now.date}|${symbols}|${quote || "default"}`;
  const cacheKey = `${keyPrefix(z, bundle)}:daily:${id}`;
  if (!isSample) {
    const cached = await cacheGet(z, cacheKey);
    if (cached) return [cached];
  }

  const data = await apiGet(z, "/rates/latest", { symbols, quote });
  const item = {
    id,
    date: now.date,
    time_zone: now.timeZone,
    ...formatLatest(data),
  };
  if (!isSample) await cacheSet(z, cacheKey, item, 2 * 3600);
  return [item];
};

module.exports = {
  key: "new_daily_prices",
  noun: "Price",
  display: {
    label: "New Daily Prices",
    description:
      "Triggers when your chosen time of day arrives, with the latest prices of the commodities you pick (once a day).",
  },
  operation: {
    type: "polling",
    perform,
    inputFields: [
      symbolsField,
      quoteField,
      {
        key: "hour",
        label: "Time of day",
        required: true,
        default: "9",
        choices: HOURS,
        helpText:
          "Hour in your Zapier time zone. The prices arrive during that hour.",
      },
      {
        key: "weekdays_only",
        label: "Weekdays only",
        type: "boolean",
        required: false,
        default: "true",
        helpText:
          "Skip Saturdays and Sundays, when most commodity markets are closed.",
      },
    ],
    sample: {
      id: "2026-12-16|XAU,XAG,BRENTOIL-SPOT|default",
      date: "2026-12-16",
      time_zone: "America/New_York",
      updated_at: "2026-12-16T14:00:03.000Z",
      rates: { XAU: 4210.55, XAG: 52.13, "BRENTOIL-SPOT": 71.84 },
      currencies: { XAU: "USD", XAG: "USD", "BRENTOIL-SPOT": "USD" },
      units: { XAU: "T.oz", XAG: "T.oz", "BRENTOIL-SPOT": "Bbl" },
      summary:
        "XAU: 4,210.55 USD per T.oz\nXAG: 52.13 USD per T.oz\nBRENTOIL-SPOT: 71.84 USD per Bbl",
      prices: [
        { symbol: "XAU", price: 4210.55, currency: "USD", unit: "T.oz" },
        { symbol: "XAG", price: 52.13, currency: "USD", unit: "T.oz" },
        { symbol: "BRENTOIL-SPOT", price: 71.84, currency: "USD", unit: "Bbl" },
      ],
      notes: "",
    },
    outputFields: [
      { key: "date", label: "Date (your time zone)" },
      { key: "time_zone", label: "Time zone" },
      { key: "updated_at", label: "Prices updated at", type: "datetime" },
      { key: "summary", label: "Summary (one line per commodity)" },
      { key: "notes", label: "Notes on symbols not returned" },
    ],
  },
};
