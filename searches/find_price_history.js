"use strict";

const { apiGet } = require("../lib/api");
const { formatTimeSeries } = require("../lib/format");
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
    "/rates/time-series",
    {
      symbols,
      startDate: toApiDate(bundle.inputData.start_date),
      endDate: toApiDate(bundle.inputData.end_date),
    },
    { emptyOnNoData: true },
  );
  return data ? [formatTimeSeries(data)] : [];
};

module.exports = {
  key: "find_price_history",
  noun: "Price",
  display: {
    label: "Find Price History",
    description:
      "Finds daily open, high, low and close prices between two dates (Standard plan and above).",
  },
  operation: {
    perform,
    inputFields: [
      symbolsField,
      dateField("start_date", "Start date"),
      dateField("end_date", "End date", "Up to 365 days after the start date."),
    ],
    sample: {
      start_date: "2026-12-01",
      end_date: "2026-12-02",
      row_count: 2,
      first_close: { XAU: 4201.9 },
      last_close: { XAU: 4223.1 },
      prices: [
        {
          date: "2026-12-01",
          symbol: "XAU",
          open: 4180.2,
          high: 4215.7,
          low: 4172.4,
          close: 4201.9,
        },
        {
          date: "2026-12-02",
          symbol: "XAU",
          open: 4201.9,
          high: 4231.0,
          low: 4195.5,
          close: 4223.1,
        },
      ],
      notes: "",
    },
    outputFields: [
      { key: "start_date", label: "Start date" },
      { key: "end_date", label: "End date" },
      { key: "row_count", label: "Number of rows", type: "integer" },
      { key: "notes", label: "Notes on symbols not returned" },
    ],
  },
};
