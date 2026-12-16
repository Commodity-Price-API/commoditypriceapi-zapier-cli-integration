"use strict";

const BASE_URL = "https://api.commoditypriceapi.com/v3";

const DASHBOARD_URL = "https://commoditypriceapi.com/dashboard";
const PRICING_URL = "https://commoditypriceapi.com/pricing";
const SYMBOLS_URL = "https://commoditypriceapi.com/symbols";

// The ten symbols served by /rates/latest/{symbol} (refreshed every second, with bid and ask).
const LIVE_SYMBOLS = [
  { value: "XAU", label: "Gold (XAU)", sample: "XAU" },
  { value: "XAG", label: "Silver (XAG)", sample: "XAG" },
  { value: "XPT", label: "Platinum (XPT)", sample: "XPT" },
  { value: "XPD", label: "Palladium (XPD)", sample: "XPD" },
  {
    value: "WTIOIL-SPOT",
    label: "WTI crude oil, spot (WTIOIL-SPOT)",
    sample: "WTIOIL-SPOT",
  },
  {
    value: "WTIOIL-FUT",
    label: "WTI crude oil, front-month futures (WTIOIL-FUT)",
    sample: "WTIOIL-FUT",
  },
  {
    value: "BRENTOIL-SPOT",
    label: "Brent crude oil, spot (BRENTOIL-SPOT)",
    sample: "BRENTOIL-SPOT",
  },
  {
    value: "BRENTOIL-FUT",
    label: "Brent crude oil, front-month futures (BRENTOIL-FUT)",
    sample: "BRENTOIL-FUT",
  },
  { value: "XCU-SPOT", label: "Copper, spot (XCU-SPOT)", sample: "XCU-SPOT" },
  {
    value: "XCU-FUT",
    label: "Copper, front-month futures (XCU-FUT)",
    sample: "XCU-FUT",
  },
];

const INTRADAY_INTERVALS = [
  "1m",
  "5m",
  "10m",
  "15m",
  "30m",
  "45m",
  "1h",
  "2h",
  "4h",
  "8h",
  "12h",
  "1d",
];

// Symbols with intraday data are the ones updated at least every 10 minutes.
const INTRADAY_UPDATE_INTERVALS = [
  "PER_SECOND",
  "PER_MINUTE",
  "PER_10_MINUTES",
];

module.exports = {
  BASE_URL,
  DASHBOARD_URL,
  PRICING_URL,
  SYMBOLS_URL,
  LIVE_SYMBOLS,
  INTRADAY_INTERVALS,
  INTRADAY_UPDATE_INTERVALS,
};
