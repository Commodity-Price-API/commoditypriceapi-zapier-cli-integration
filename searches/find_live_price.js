"use strict";

const { apiGet } = require("../lib/api");
const { formatLive } = require("../lib/format");
const {
  quoteField,
  normalizeSymbol,
  normalizeQuote,
  requireSymbols,
} = require("../lib/inputs");
const { LIVE_SYMBOLS } = require("../lib/constants");

const perform = async (z, bundle) => {
  const symbol = requireSymbols(z, normalizeSymbol(bundle.inputData.symbol));
  const include =
    bundle.inputData.include && bundle.inputData.include !== "none"
      ? bundle.inputData.include
      : undefined;
  const data = await apiGet(z, `/rates/latest/${encodeURIComponent(symbol)}`, {
    quote: normalizeQuote(bundle.inputData.quote),
    include,
  });
  return [formatLive(data, symbol)];
};

module.exports = {
  key: "find_live_price",
  noun: "Price",
  display: {
    label: "Find Live Price With Bid and Ask",
    description:
      "Finds the live price, bid and ask of gold, silver, platinum, palladium, oil or copper.",
  },
  operation: {
    perform,
    inputFields: [
      {
        key: "symbol",
        label: "Commodity",
        required: true,
        choices: LIVE_SYMBOLS,
      },
      quoteField,
      {
        key: "include",
        label: "Also return the price per",
        required: false,
        choices: [
          { value: "gram", label: "Gram (precious metals)", sample: "gram" },
          { value: "tola", label: "Tola (precious metals)", sample: "tola" },
          {
            value: "carat",
            label: "Gram for each carat, 24k to 8k (gold only)",
            sample: "carat",
          },
        ],
        helpText:
          "Optional. Works for gold, silver, platinum and palladium; leave blank for oil and copper.",
      },
    ],
    sample: {
      symbol: "XAU",
      price: 4210.55,
      bid: 4210.31,
      ask: 4210.79,
      currency: "USD",
      unit: "T.oz",
      updated_at: "2026-12-16T14:00:03.000Z",
      notes: "",
    },
    outputFields: [
      { key: "symbol", label: "Symbol" },
      { key: "price", label: "Price (mid)", type: "number" },
      { key: "bid", label: "Bid", type: "number" },
      { key: "ask", label: "Ask", type: "number" },
      { key: "currency", label: "Currency" },
      { key: "unit", label: "Unit (price is per this unit)" },
      { key: "updated_at", label: "Price updated at", type: "datetime" },
      { key: "price_per_gram", label: "Price per gram", type: "number" },
      { key: "price_per_tola", label: "Price per tola", type: "number" },
      { key: "notes", label: "Notes" },
    ],
  },
};
