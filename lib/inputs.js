"use strict";

const { apiGet } = require("./api");
const { keyPrefix, cacheGet, cacheSet } = require("./cache");
const { SYMBOLS_URL, INTRADAY_UPDATE_INTERVALS } = require("./constants");

/* ---------- normalisers ---------- */

const splitSymbols = (value) => {
  const raw = Array.isArray(value) ? value : [value];
  const out = [];
  raw
    .filter((item) => item !== undefined && item !== null)
    .forEach((item) =>
      String(item)
        .split(",")
        .map((s) => s.trim().toUpperCase())
        .filter(Boolean)
        .forEach((s) => {
          if (!out.includes(s)) out.push(s);
        }),
    );
  return out;
};

/** ["xau", "XAG, wtioil-spot"] -> "XAU,XAG,WTIOIL-SPOT" */
const normalizeSymbols = (value) => splitSymbols(value).join(",");

/** First symbol only, uppercased. */
const normalizeSymbol = (value) => splitSymbols(value)[0] || "";

const normalizeQuote = (value) => {
  const text = String(value === undefined || value === null ? "" : value)
    .trim()
    .toUpperCase();
  return text || undefined;
};

const parseBoolean = (value, fallback) => {
  if (value === undefined || value === null || value === "") return fallback;
  if (typeof value === "boolean") return value;
  return ["true", "yes", "1", "on"].includes(
    String(value).trim().toLowerCase(),
  );
};

const requireSymbols = (z, symbols) => {
  if (!symbols) {
    throw new z.errors.Error(
      "Choose at least one commodity.",
      "INVALID_INPUT",
      400,
    );
  }
  return symbols;
};

/* ---------- symbol dropdown ---------- */

const loadSymbols = async (z, bundle) => {
  const cacheKey = `${keyPrefix(z, bundle)}:symbols`;
  const cached = await cacheGet(z, cacheKey);
  if (Array.isArray(cached)) return cached;

  const data = await apiGet(z, "/symbols");
  const list = (data.symbols || [])
    .filter((s) => s && s.symbol && (!s.status || s.status === "active"))
    .map((s) => ({
      symbol: s.symbol,
      name: s.name || s.symbol,
      updateInterval: s.updateInterval || null,
    }));
  await cacheSet(z, cacheKey, list, 24 * 3600);
  return list;
};

const toChoices = (list) => ({
  results: list
    .slice()
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((s) => ({ id: s.symbol, label: `${s.name} (${s.symbol})` })),
  paging_token: null,
});

const symbolChoices = async (z, bundle) =>
  toChoices(await loadSymbols(z, bundle));

const intradaySymbolChoices = async (z, bundle) =>
  toChoices(
    (await loadSymbols(z, bundle)).filter((s) =>
      INTRADAY_UPDATE_INTERVALS.includes(s.updateInterval),
    ),
  );

/* ---------- shared input fields ---------- */

const symbolsField = {
  key: "symbols",
  label: "Commodities",
  required: true,
  list: true,
  choices: { perform: symbolChoices },
  helpText: `One or more commodities. Basic plans allow up to 5 per request, Standard 10 and Advanced 20. [See all symbols](${SYMBOLS_URL}).`,
};

const symbolField = {
  key: "symbol",
  label: "Commodity",
  required: true,
  choices: { perform: symbolChoices },
  helpText: `[See all symbols](${SYMBOLS_URL}).`,
};

const quoteField = {
  key: "quote",
  label: "Currency",
  required: false,
  helpText:
    "Three-letter currency code, such as EUR, GBP or INR. Leave blank for each commodity's own currency (usually USD). Converting needs the Standard plan or higher; on Basic this is ignored.",
};

const dateField = (key, label, helpText) => ({
  key,
  label,
  type: "datetime",
  required: true,
  helpText,
});

module.exports = {
  normalizeSymbols,
  normalizeSymbol,
  normalizeQuote,
  parseBoolean,
  requireSymbols,
  symbolChoices,
  intradaySymbolChoices,
  symbolsField,
  symbolField,
  quoteField,
  dateField,
};
