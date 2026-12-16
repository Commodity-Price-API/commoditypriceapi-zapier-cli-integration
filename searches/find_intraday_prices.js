"use strict";

const { apiGet } = require("../lib/api");
const { formatIntraday } = require("../lib/format");
const {
  intradaySymbolChoices,
  dateField,
  normalizeSymbol,
  requireSymbols,
} = require("../lib/inputs");
const { INTRADAY_INTERVALS, SYMBOLS_URL } = require("../lib/constants");
const { toApiDate } = require("../lib/time");

const perform = async (z, bundle) => {
  const symbol = requireSymbols(z, normalizeSymbol(bundle.inputData.symbol));
  const startTime =
    String(bundle.inputData.start_time || "").trim() || undefined;
  // The API names this parameter `symbols` even though it takes exactly one.
  const data = await apiGet(
    z,
    "/rates/intraday",
    {
      symbols: symbol,
      interval: bundle.inputData.interval,
      date: toApiDate(bundle.inputData.date),
      startTime,
    },
    { emptyOnNoData: true },
  );
  return data ? [formatIntraday(data)] : [];
};

module.exports = {
  key: "find_intraday_prices",
  noun: "Price",
  display: {
    label: "Find Intraday Prices",
    description:
      "Finds prices of one commodity through a single UTC day at a chosen interval (Advanced plan and above).",
  },
  operation: {
    perform,
    inputFields: [
      {
        key: "symbol",
        label: "Commodity",
        required: true,
        choices: { perform: intradaySymbolChoices },
        helpText: `Only commodities updated at least every 10 minutes have intraday prices. [See all symbols](${SYMBOLS_URL}).`,
      },
      {
        key: "interval",
        label: "Interval",
        required: true,
        default: "1h",
        choices: INTRADAY_INTERVALS,
        helpText:
          "Time between prices. Commodities updated every 10 minutes accept 10m, 30m and longer.",
      },
      dateField("date", "Date", "A UTC day, today or earlier."),
      {
        key: "start_time",
        label: "Start time (UTC)",
        required: false,
        helpText:
          'Optional, as HH:mm, for example 14:00. Each result holds up to 100 prices; to get the rest of the day, use the "Next start time" from the previous result.',
      },
    ],
    sample: {
      symbol: "XAU",
      date: "2026-12-16",
      interval: "1h",
      start_time: "00:00",
      next_start_time: null,
      count: 2,
      currency: "USD",
      unit: "T.oz",
      first_price: 4198.4,
      last_price: 4203.2,
      prices: [
        { time: "2026-12-16T00:00:00Z", price: 4198.4 },
        { time: "2026-12-16T01:00:00Z", price: 4203.2 },
      ],
      notes: "",
    },
    outputFields: [
      { key: "symbol", label: "Symbol" },
      { key: "date", label: "Date (UTC)" },
      { key: "interval", label: "Interval" },
      { key: "start_time", label: "Start time (UTC)" },
      { key: "next_start_time", label: "Next start time (UTC)" },
      { key: "count", label: "Number of prices", type: "integer" },
      { key: "currency", label: "Currency" },
      { key: "unit", label: "Unit (price is per this unit)" },
      { key: "first_price", label: "First price", type: "number" },
      { key: "last_price", label: "Last price", type: "number" },
      { key: "notes", label: "Notes" },
    ],
  },
};
