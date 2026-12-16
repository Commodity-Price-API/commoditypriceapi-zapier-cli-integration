'use strict';

const authentication = require('./authentication');
const { befores, afters } = require('./middleware');

const newDailyPrices = require('./triggers/new_daily_prices');
const newPriceAlert = require('./triggers/new_price_alert');

const findLatestPrices = require('./searches/find_latest_prices');
const findLivePrice = require('./searches/find_live_price');
const findHistoricalPrices = require('./searches/find_historical_prices');
const findPriceHistory = require('./searches/find_price_history');
const findPriceChange = require('./searches/find_price_change');
const findIntradayPrices = require('./searches/find_intraday_prices');

const byKey = (...items) => Object.fromEntries(items.map((item) => [item.key, item]));

module.exports = {
  version: require('./package.json').version,
  platformVersion: require('zapier-platform-core').version,

  // Inputs are normalised in lib/inputs.js, so skip Zapier's automatic cleaning.
  flags: { cleanInputData: false },

  authentication,
  beforeRequest: [...befores],
  afterResponse: [...afters],

  triggers: byKey(newDailyPrices, newPriceAlert),

  searches: byKey(
    findLatestPrices,
    findLivePrice,
    findHistoricalPrices,
    findPriceHistory,
    findPriceChange,
    findIntradayPrices,
  ),

  creates: {},
  resources: {},
};
