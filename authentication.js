'use strict';

const { apiGet } = require('./lib/api');
const { DASHBOARD_URL } = require('./lib/constants');

// /v3/usage is a cheap call that only succeeds with a valid, active key.
const test = async (z) => apiGet(z, '/usage');

// Shows the plan name next to the connection, e.g. "CommodityPriceAPI (Standard)".
const connectionLabel = (z, bundle) => {
  const plan = bundle.inputData && bundle.inputData.plan;
  if (!plan) return '';
  const text = String(plan);
  return text.charAt(0).toUpperCase() + text.slice(1);
};

module.exports = {
  type: 'custom',
  fields: [
    {
      key: 'api_key',
      label: 'API key',
      required: true,
      type: 'password',
      helpText: `Copy your API key from your [CommodityPriceAPI dashboard](${DASHBOARD_URL}). No account yet? [Start a free trial](https://commoditypriceapi.com/auth/signup).`,
    },
  ],
  test,
  connectionLabel,
};
