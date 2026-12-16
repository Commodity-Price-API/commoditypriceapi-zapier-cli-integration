'use strict';

const nock = require('nock');
const zapier = require('zapier-platform-core');

const App = require('../index');

const API_HOST = 'https://api.commoditypriceapi.com';
const API_KEY = 'test-key-123';

const appTester = zapier.createAppTester(App);

// Never let a test reach the real API. Jest loads a fresh nock per test file
// while Node's http module is shared, so switch nock off again after each file.
if (!nock.isActive()) nock.activate();
nock.disableNetConnect();
afterAll(() => {
  nock.cleanAll();
  nock.enableNetConnect();
  nock.restore();
});

const api = () =>
  nock(API_HOST).matchHeader('x-api-key', API_KEY).matchHeader('x-cpa-client', /^zapier\//);

const bundle = (inputData = {}, meta = {}) => ({
  authData: { api_key: API_KEY },
  inputData,
  meta: { isLoadingSample: false, isPopulatingDedupe: false, timezone: 'UTC', ...meta },
});

// Errors thrown by z.errors.Error carry a JSON message.
const errorText = (err) => {
  try {
    return JSON.parse(err.message).message;
  } catch (e) {
    return err.message;
  }
};

module.exports = { App, appTester, api, bundle, errorText, API_KEY, nock };
