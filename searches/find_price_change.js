"use strict";

const { apiGet } = require("../lib/api");
const { formatFluctuation } = require("../lib/format");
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
    "/rates/fluctuation",
    {
      symbols,
      startDate: toApiDate(bundle.inputData.start_date),
      endDate: toApiDate(bundle.inputData.end_date),
    },
    { emptyOnNoData: true },
  );
  return data ? [formatFluctuation(data)] : [];
};

module.exports = {
  key: "find_price_change",
  noun: "Change",
  display: {
    label: "Find Price Change",
    description:
      "Finds how much commodity prices changed between two dates, in value and percent (Standard plan and above).",
  },
  operation: {
    perform,
    inputFields: [
      symbolsField,
      dateField("start_date", "Start date"),
      dateField("end_date", "End date"),
    ],
    sample: {
      start_date: "2026-11-16",
      end_date: "2026-12-16",
      rates: {
        XAU: {
          start_price: 4105.3,
          end_price: 4210.55,
          change: 105.25,
          change_percent: 2.56,
        },
      },
      changes: [
        {
          symbol: "XAU",
          start_price: 4105.3,
          end_price: 4210.55,
          change: 105.25,
          change_percent: 2.56,
        },
      ],
      notes: "",
    },
    outputFields: [
      { key: "start_date", label: "Start date" },
      { key: "end_date", label: "End date" },
      { key: "notes", label: "Notes on symbols not returned" },
    ],
  },
};
