"use strict";

const { apiGet } = require("../lib/api");
const { formatHistorical } = require("../lib/format");
const {
  symbolsField,
  dateField,
  normalizeSymbols,
  requireSymbols,
} = require("../lib/inputs");
const { toApiDate } = require("../lib/time");

const perform = async (z, bundle) => {
  const symbols = requireSymbols(z, normalizeSymbols(bundle.inputData.symbols));
  const data = await apiGet(
    z,
    "/rates/historical",
    { symbols, date: toApiDate(bundle.inputData.date) },
    { emptyOnNoData: true },
  );
  return data ? [formatHistorical(data)] : [];
};

module.exports = {
  key: "find_historical_prices",
  noun: "Price",
  display: {
    label: "Find Historical Prices",
    description:
      "Finds the open, high, low and close prices of commodities on a past date.",
  },
  operation: {
    perform,
    inputFields: [
      symbolsField,
      dateField(
        "date",
        "Date",
        "A past date, back to 1990-01-01 for most commodities. If that day has no price, the nearest earlier price is returned.",
      ),
    ],
    sample: {
      date: "2026-12-01",
      rates: {
        XAU: {
          date: "2026-12-01",
          open: 4180.2,
          high: 4215.7,
          low: 4172.4,
          close: 4201.9,
        },
      },
      prices: [
        {
          symbol: "XAU",
          date: "2026-12-01",
          open: 4180.2,
          high: 4215.7,
          low: 4172.4,
          close: 4201.9,
        },
      ],
      notes: "",
    },
    outputFields: [
      { key: "date", label: "Requested date" },
      { key: "notes", label: "Notes on symbols not returned" },
    ],
  },
};
