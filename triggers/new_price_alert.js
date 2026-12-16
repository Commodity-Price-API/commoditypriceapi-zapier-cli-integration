"use strict";

const { apiGet, describeUnresolved } = require("../lib/api");
const { keyPrefix, cacheGet, cacheSet } = require("../lib/cache");
const { formatNumber, priceText } = require("../lib/format");
const {
  symbolField,
  quoteField,
  normalizeSymbol,
  normalizeQuote,
  requireSymbols,
} = require("../lib/inputs");
const { clock, localParts, toIso } = require("../lib/time");

const CHECK_EVERY = {
  15: "Every 15 minutes (about 2,900 API requests a month)",
  60: "Every hour (about 720 API requests a month)",
  240: "Every 4 hours (about 180 API requests a month)",
};

/*
 * Checks the price at most once per chosen interval, no matter how often
 * Zapier polls: it only calls the API in the first 15 minutes of each interval
 * (UTC) and caches that price for the rest of it. Fires at most once a day per
 * alert while the price stays past the level (the id holds the local date).
 */
const perform = async (z, bundle) => {
  if (bundle.meta && bundle.meta.isPopulatingDedupe) return [];

  const symbol = requireSymbols(z, normalizeSymbol(bundle.inputData.symbol));
  const quote = normalizeQuote(bundle.inputData.quote);
  const condition =
    String(bundle.inputData.condition || "above").toLowerCase() === "below"
      ? "below"
      : "above";
  const level = Number(
    String(
      bundle.inputData.level === undefined ? "" : bundle.inputData.level,
    ).replace(/,/g, ""),
  );
  if (!Number.isFinite(level) || String(bundle.inputData.level).trim() === "") {
    throw new z.errors.Error(
      "Price level must be a number, such as 2500 or 75.5.",
      "INVALID_INPUT",
      400,
    );
  }
  const every = [15, 60, 240].includes(Number(bundle.inputData.check_every))
    ? Number(bundle.inputData.check_every)
    : 60;
  const isSample = Boolean(bundle.meta && bundle.meta.isLoadingSample);

  const nowDate = clock.now();
  const minutesUtc = nowDate.getUTCHours() * 60 + nowDate.getUTCMinutes();
  if (!isSample && minutesUtc % every >= 15) return [];

  const windowKey = `${nowDate.toISOString().slice(0, 10)}:${every}:${Math.floor(minutesUtc / every)}`;
  const cacheKey = `${keyPrefix(z, bundle)}:alert:${symbol}:${quote || "default"}:${windowKey}`;
  let reading = isSample ? null : await cacheGet(z, cacheKey);

  if (!reading) {
    const data = await apiGet(z, "/rates/latest", { symbols: symbol, quote });
    const rates = data.rates || {};
    const returned =
      rates[symbol] !== undefined ? symbol : Object.keys(rates)[0];
    const meta = (data.metadata && data.metadata[returned]) || {};
    if (!returned || typeof rates[returned] !== "number") {
      throw new z.errors.Error(
        `No price was returned for ${symbol}. ${describeUnresolved(data.unresolved)}`.trim(),
        "NO_PRICE",
        404,
      );
    }
    reading = {
      symbol: returned,
      price: rates[returned],
      currency: meta.quote || null,
      unit: meta.unit || null,
      updated_at: toIso(data.timestamp),
    };
    if (!isSample) await cacheSet(z, cacheKey, reading, every * 60);
  }

  const crossed =
    condition === "above" ? reading.price >= level : reading.price <= level;
  if (!crossed && !isSample) return [];

  const today = localParts(nowDate, bundle.meta && bundle.meta.timezone).date;
  const message = crossed
    ? `${reading.symbol} is ${priceText(reading)}, ${condition} your level of ${formatNumber(level)}.`
    : `${reading.symbol} is ${priceText(reading)}, not yet ${condition} your level of ${formatNumber(level)}.`;

  return [
    {
      id: `${symbol}|${condition}|${level}|${quote || "default"}|${today}`,
      ...reading,
      condition,
      level,
      crossed,
      checked_at: nowDate.toISOString(),
      message,
    },
  ];
};

module.exports = {
  key: "new_price_alert",
  noun: "Alert",
  display: {
    label: "New Price Alert",
    description:
      "Triggers when a commodity price goes above or below a level you set (at most once a day per alert).",
  },
  operation: {
    type: "polling",
    perform,
    inputFields: [
      symbolField,
      {
        key: "condition",
        label: "Alert when the price is",
        required: true,
        default: "above",
        choices: { above: "Above the level", below: "Below the level" },
      },
      {
        key: "level",
        label: "Price level",
        type: "number",
        required: true,
        helpText:
          "In the currency below, or the commodity’s own currency (usually USD). Example: 2500.",
      },
      quoteField,
      {
        key: "check_every",
        label: "Check the price",
        required: true,
        default: "60",
        choices: CHECK_EVERY,
        helpText: "Each check uses one API request from your monthly quota.",
      },
    ],
    sample: {
      id: "XAU|above|4200|default|2026-12-16",
      symbol: "XAU",
      price: 4210.55,
      currency: "USD",
      unit: "T.oz",
      updated_at: "2026-12-16T14:00:03.000Z",
      condition: "above",
      level: 4200,
      crossed: true,
      checked_at: "2026-12-16T14:02:11.000Z",
      message: "XAU is 4,210.55 USD per T.oz, above your level of 4,200.",
    },
    outputFields: [
      { key: "symbol", label: "Symbol" },
      { key: "price", label: "Price", type: "number" },
      { key: "currency", label: "Currency" },
      { key: "unit", label: "Unit (price is per this unit)" },
      { key: "updated_at", label: "Price updated at", type: "datetime" },
      { key: "condition", label: "Condition (above or below)" },
      { key: "level", label: "Your price level", type: "number" },
      { key: "crossed", label: "Level crossed", type: "boolean" },
      { key: "checked_at", label: "Checked at", type: "datetime" },
      { key: "message", label: "Alert message" },
    ],
  },
};
