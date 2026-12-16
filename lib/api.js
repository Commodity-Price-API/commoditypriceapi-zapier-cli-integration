"use strict";

const { BASE_URL, DASHBOARD_URL, PRICING_URL } = require("./constants");

const cleanParams = (params = {}) =>
  Object.fromEntries(
    Object.entries(params).filter(
      ([, value]) => value !== undefined && value !== null && value !== "",
    ),
  );

const readBody = (response) => {
  try {
    if (response.data && typeof response.data === "object")
      return response.data;
  } catch (err) {
    // Body is not JSON; fall through.
  }
  try {
    return JSON.parse(response.content);
  } catch (err) {
    return {};
  }
};

const listText = (value) => {
  if (!Array.isArray(value)) return value ? String(value) : "";
  return value
    .map(
      (item) =>
        (typeof item === "string"
          ? item
          : item && (item.symbol || item.name)) || "",
    )
    .filter(Boolean)
    .join(", ");
};

/**
 * Turns the API's `unresolved` map into one readable sentence, e.g.
 * "GOLDD: Symbol not found. Did you mean: XAU. PL: returned as XPT."
 */
const describeUnresolved = (unresolved) => {
  if (!unresolved || typeof unresolved !== "object") return "";
  return Object.entries(unresolved)
    .map(([symbol, note]) => {
      const parts = [];
      if (note && note.message)
        parts.push(note.message.replace(/\.?\s*$/, "."));
      if (note && note.resolvedTo)
        parts.push(`Returned as ${note.resolvedTo}.`);
      if (note && note.expiredOn) parts.push(`Expired on ${note.expiredOn}.`);
      const suggestions = note && listText(note.suggestions);
      if (suggestions) parts.push(`Did you mean: ${suggestions}?`);
      return `${symbol}: ${parts.join(" ") || "Not returned."}`;
    })
    .join(" ");
};

/**
 * GET a CommodityPriceAPI v3 endpoint and return the parsed body.
 * The API key and client headers are added by the beforeRequest middleware.
 *
 * Options:
 *   emptyOnNoData: return null instead of throwing on 404 DATA_NOT_FOUND
 *   (searches use this so "nothing found" is not an error).
 */
const apiGet = async (z, path, params = {}, { emptyOnNoData = false } = {}) => {
  const response = await z.request({
    url: `${BASE_URL}${path}`,
    method: "GET",
    params: cleanParams(params),
    skipThrowForStatus: true,
  });

  const { status } = response;
  const body = readBody(response);
  if (status < 400) return body;

  const apiMessage = (body.message || "").trim();
  const errorType = body.error || "";
  const unresolvedText = describeUnresolved(body.unresolved);
  const withNotes = (text) => [text, unresolvedText].filter(Boolean).join(" ");

  if (
    status === 401 ||
    errorType === "USER_NOT_FOUND" ||
    errorType === "UNAUTHORIZED"
  ) {
    throw new z.errors.ExpiredAuthError(
      `CommodityPriceAPI did not accept your API key. Copy it again from ${DASHBOARD_URL} and reconnect your account.`,
    );
  }

  if (status === 404 && errorType === "DATA_NOT_FOUND" && emptyOnNoData) {
    return null;
  }

  if (status === 402) {
    throw new z.errors.Error(
      withNotes(
        `${apiMessage || "Your plan does not cover this request."} Check your trial, plan and symbol limit at ${PRICING_URL}.`,
      ),
      errorType || "PAYMENT_REQUIRED",
      status,
    );
  }

  if (status === 403) {
    throw new z.errors.Error(
      `${apiMessage || "You have used this month's API requests."} See your usage at ${DASHBOARD_URL}.`,
      errorType || "LIMIT_REACHED",
      status,
    );
  }

  if (status === 429) {
    throw new z.errors.ThrottledError(
      apiMessage || "Too many requests. Trying again in a minute.",
      60,
    );
  }

  throw new z.errors.Error(
    withNotes(
      apiMessage || `CommodityPriceAPI returned an error (HTTP ${status}).`,
    ),
    errorType || "API_ERROR",
    status,
  );
};

module.exports = { apiGet, describeUnresolved, cleanParams };
