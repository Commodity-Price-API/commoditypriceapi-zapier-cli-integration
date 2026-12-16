"use strict";

const { apiGet } = require("../lib/api");
const { formatLatest } = require("../lib/format");
const {
  symbolsField,
  quoteField,
  normalizeSymbols,
  normalizeQuote,
  requireSymbols,
} = require("../lib/inputs");

const perform = async (z, bundle) => {
  const symbols = requireSymbols(z, normalizeSymbols(bundle.inputData.symbols));
  const data = await apiGet(z, "/rates/latest", {
    symbols,
    quote: normalizeQuote(bundle.inputData.quote),
  });
  return [formatLatest(data)];
};

module.exports = {
  key: "find_latest_prices",
  noun: "Price",
  display: {
    label: "Find Latest Prices",
    description: "Finds the latest prices of one or more commodities.",
  },
  operation: {
    perform,
    inputFields: [symbolsField, quoteField],
    sample: {
      updated_at: "2026-12-16T14:00:03.000Z",
      rates: { XAU: 4210.55, "WTIOIL-SPOT": 68.42 },
      currencies: { XAU: "USD", "WTIOIL-SPOT": "USD" },
      units: { XAU: "T.oz", "WTIOIL-SPOT": "Bbl" },
      summary: "XAU: 4,210.55 USD per T.oz\nWTIOIL-SPOT: 68.42 USD per Bbl",
      prices: [
        { symbol: "XAU", price: 4210.55, currency: "USD", unit: "T.oz" },
        { symbol: "WTIOIL-SPOT", price: 68.42, currency: "USD", unit: "Bbl" },
      ],
      notes: "",
    },
    outputFields: [
      { key: "updated_at", label: "Prices updated at", type: "datetime" },
      { key: "summary", label: "Summary (one line per commodity)" },
      { key: "notes", label: "Notes on symbols not returned" },
    ],
  },
};
