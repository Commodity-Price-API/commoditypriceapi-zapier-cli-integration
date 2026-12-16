"use strict";

/*
 * Best-effort use of Zapier's z.cache so polling triggers don't spend one API
 * request per poll. Every call is wrapped: if the cache is unavailable or
 * fails, the trigger still works and simply calls the API.
 */

const SCOPE = ["auth"]; // one cache space per connected CommodityPriceAPI account

const keyPrefix = (z, bundle) => {
  const apiKey = String(
    (bundle.authData && bundle.authData.api_key) || "",
  ).trim();
  return `cpa:${z.hash("sha256", apiKey).slice(0, 16)}`;
};

const cacheGet = async (z, key) => {
  try {
    if (!z.cache) return null;
    return (await z.cache.get(key, SCOPE)) || null;
  } catch (err) {
    return null;
  }
};

const cacheSet = async (z, key, value, ttlSeconds) => {
  try {
    if (!z.cache) return false;
    return await z.cache.set(
      key,
      value,
      Math.max(60, Math.round(ttlSeconds)),
      SCOPE,
    );
  } catch (err) {
    return false;
  }
};

module.exports = { keyPrefix, cacheGet, cacheSet };
