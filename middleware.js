'use strict';

const { BASE_URL } = require('./lib/constants');
const { version } = require('./package.json');

// Sends the API key in the x-api-key header (never in the URL) and tags the
// request so Zapier traffic can be counted in the API's access logs.
const addApiHeaders = (request, z, bundle) => {
  if (!request.url || !request.url.startsWith(BASE_URL)) return request;

  request.headers = request.headers || {};
  const apiKey = String((bundle.authData && bundle.authData.api_key) || '').trim();
  if (apiKey) request.headers['x-api-key'] = apiKey;
  request.headers['X-CPA-Client'] = `zapier/${version}`;
  request.headers.Accept = 'application/json';
  return request;
};

module.exports = {
  befores: [addApiHeaders],
  afters: [],
};
