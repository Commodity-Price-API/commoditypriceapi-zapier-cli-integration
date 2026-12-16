"use strict";

/*
 * Reshapes API responses into flat, Zapier-friendly objects:
 * - ISO 8601 dates instead of Unix timestamps
 * - per-symbol maps (so users can map "Rates XAU") plus line items
 * - a plain-text `notes` field for unresolved symbols (always present)
 */

const { describeUnresolved } = require("./api");
const { toIso } = require("./time");

const val = (v) => (v === undefined ? null : v);

const metaOf = (data, symbol) =>
  (data && data.metadata && data.metadata[symbol]) || {};

const formatNumber = (n) =>
  typeof n === "number"
    ? n.toLocaleString("en-US", { maximumFractionDigits: 4 })
    : String(val(n));

const priceText = ({ price, currency, unit }) =>
  [formatNumber(price), currency, unit ? `per ${unit}` : ""]
    .filter(Boolean)
    .join(" ");

const formatLatest = (data) => {
  const rates = data.rates || {};
  const prices = Object.keys(rates).map((symbol) => {
    const meta = metaOf(data, symbol);
    return {
      symbol,
      price: val(rates[symbol]),
      currency: meta.quote || null,
      unit: meta.unit || null,
    };
  });
  return {
    updated_at: toIso(data.timestamp),
    rates,
    currencies: Object.fromEntries(prices.map((p) => [p.symbol, p.currency])),
    units: Object.fromEntries(prices.map((p) => [p.symbol, p.unit])),
    summary: prices.map((p) => `${p.symbol}: ${priceText(p)}`).join("\n"),
    prices,
    notes: describeUnresolved(data.unresolved),
  };
};

const formatLive = (data, requestedSymbol) => {
  const rates = data.rates || {};
  const symbol = rates[requestedSymbol]
    ? requestedSymbol
    : Object.keys(rates)[0] || requestedSymbol;
  const r = rates[symbol] || {};
  const meta = metaOf(data, symbol);
  const out = {
    symbol,
    price: val(r.rate),
    bid: val(r.bid),
    ask: val(r.ask),
    currency: meta.quote || null,
    unit: meta.unit || null,
    updated_at: toIso(data.timestamp),
    notes: describeUnresolved(data.unresolved),
  };
  if (r.gram !== undefined) out.price_per_gram = r.gram;
  if (r.tola !== undefined) out.price_per_tola = r.tola;
  if (r.carats && typeof r.carats === "object") {
    out.price_per_gram_by_carat = Object.fromEntries(
      Object.entries(r.carats).map(([k, v]) => [
        k.replace(/_per_gram$/, ""),
        v,
      ]),
    );
  }
  return out;
};

const ohlc = (r = {}) => ({
  open: val(r.open),
  high: val(r.high),
  low: val(r.low),
  close: val(r.close),
});

const formatHistorical = (data) => {
  const rates = data.rates || {};
  const prices = Object.entries(rates).map(([symbol, r]) => ({
    symbol,
    date: (r && r.date) || data.date || null,
    ...ohlc(r),
  }));
  return {
    date: data.date || null,
    rates: Object.fromEntries(
      prices.map(({ symbol, ...rest }) => [symbol, rest]),
    ),
    prices,
    notes: describeUnresolved(data.unresolved),
  };
};

const formatTimeSeries = (data) => {
  const byDate = data.rates || {};
  const prices = [];
  Object.keys(byDate)
    .sort()
    .forEach((date) => {
      Object.entries(byDate[date] || {}).forEach(([symbol, r]) =>
        prices.push({ date, symbol, ...ohlc(r) }),
      );
    });
  const firstClose = {};
  const lastClose = {};
  prices.forEach((p) => {
    if (!(p.symbol in firstClose)) firstClose[p.symbol] = p.close;
    lastClose[p.symbol] = p.close;
  });
  return {
    start_date: data.startDate || null,
    end_date: data.endDate || null,
    row_count: prices.length,
    first_close: firstClose,
    last_close: lastClose,
    prices,
    notes: describeUnresolved(data.unresolved),
  };
};

const formatFluctuation = (data) => {
  const changes = Object.entries(data.rates || {}).map(([symbol, r = {}]) => ({
    symbol,
    start_price: val(r.startRate),
    end_price: val(r.endRate),
    change: val(r.change),
    change_percent: val(r.changePercent),
  }));
  return {
    start_date: data.startDate || null,
    end_date: data.endDate || null,
    rates: Object.fromEntries(
      changes.map(({ symbol, ...rest }) => [symbol, rest]),
    ),
    changes,
    notes: describeUnresolved(data.unresolved),
  };
};

const formatIntraday = (data) => {
  const points = Object.entries(data.rates || {}).map(([time, price]) => ({
    time,
    price: val(price),
  }));
  const meta = metaOf(data, data.symbol);
  return {
    symbol: data.symbol || null,
    date: data.date || null,
    interval: data.interval || null,
    start_time: data.startTime || null,
    next_start_time: val(data.nextStartTime),
    count: typeof data.count === "number" ? data.count : points.length,
    currency: meta.quote || null,
    unit: meta.unit || null,
    first_price: points.length ? points[0].price : null,
    last_price: points.length ? points[points.length - 1].price : null,
    prices: points,
    notes: describeUnresolved(data.unresolved),
  };
};

module.exports = {
  formatNumber,
  priceText,
  formatLatest,
  formatLive,
  formatHistorical,
  formatTimeSeries,
  formatFluctuation,
  formatIntraday,
};
