"use strict";

// Wrapped so tests can control the current time with jest.spyOn(clock, 'now').
const clock = {
  now: () => new Date(),
};

const isValidTimeZone = (timeZone) => {
  if (!timeZone || typeof timeZone !== "string") return false;
  try {
    new Intl.DateTimeFormat("en-US", { timeZone });
    return true;
  } catch (err) {
    return false;
  }
};

/**
 * Date, hour and weekday of `date` in the user's Zapier time zone (UTC if unknown).
 */
const localParts = (date, timeZone) => {
  const zone = isValidTimeZone(timeZone) ? timeZone : "UTC";
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", {
      timeZone: zone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      weekday: "short",
      hourCycle: "h23",
    })
      .formatToParts(date)
      .map((part) => [part.type, part.value]),
  );
  return {
    timeZone: zone,
    date: `${parts.year}-${parts.month}-${parts.day}`,
    hour: Number(parts.hour),
    minute: Number(parts.minute),
    weekday: parts.weekday,
    isWeekend: parts.weekday === "Sat" || parts.weekday === "Sun",
  };
};

/** Unix seconds -> ISO 8601 in UTC, or null. */
const toIso = (unixSeconds) => {
  const n = Number(unixSeconds);
  if (!Number.isFinite(n) || n <= 0) return null;
  return new Date(n * 1000).toISOString();
};

/**
 * Accepts what Zapier passes for a date field ("2026-12-01", "2026-12-01T00:00:00-05:00",
 * or a natural-language value Zapier already converted to ISO) and returns YYYY-MM-DD.
 */
const toApiDate = (value) => {
  if (value === undefined || value === null || value === "") return undefined;
  const text = String(value).trim();
  const match = text.match(/^(\d{4}-\d{2}-\d{2})/);
  if (match) return match[1];
  const parsed = new Date(text);
  if (Number.isNaN(parsed.getTime())) return text; // let the API explain what is wrong
  return parsed.toISOString().slice(0, 10);
};

module.exports = { clock, localParts, toIso, toApiDate, isValidTimeZone };
